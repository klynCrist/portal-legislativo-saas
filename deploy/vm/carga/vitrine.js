/**
 * Teste de carga das vitrines (k6): cidadãos navegando pelos portais das câmaras.
 * Cada usuário virtual abre a página inicial de uma câmara e mais 2 a 4 seções, com pausas
 * de leitura, seguindo links reais (notícias, vereadores, documentos, transparência).
 *
 * Na VM, pela rede do compose (deploy/vm/LEIA-ME.md):
 *   docker compose run --rm --user "$(id -u):$(id -g)" -e PERFIL=media k6
 *
 * Variáveis:
 *   DOMINIO  domínio das vitrines (o mesmo do .env).
 *   ALVO     "direto" (padrão): direto no container da vitrine, sem a Cloudflare;
 *            "publico": pelos endereços públicos, passando pela Cloudflare e pelo túnel.
 *   PERFIL   fumaca (padrão), media, pico ou estresse.
 *   USUARIOS número livre de usuários, em rampa de 10 min (vale mais que PERFIL).
 *   CAMARAS  slugs separados por vírgula (padrão: as três câmaras importadas).
 */
import { check, sleep } from 'k6';
import { parseHTML } from 'k6/html';
import http from 'k6/http';

const DOMINIO = (__ENV.DOMINIO || '').trim();
const ALVO = __ENV.ALVO || 'direto';
const PERFIL = __ENV.PERFIL || 'fumaca';
const CAMARAS = (__ENV.CAMARAS || 'pocone,barao-de-melgaco,torixoreu').split(',').map((slug) => slug.trim());
const VITRINE_DIRETA = __ENV.VITRINE_DIRETA || 'http://site:3001';

const PERFIS = {
  // Confere que tudo responde antes de um teste de verdade.
  fumaca: [{ duration: '1m', target: 2 }],
  media: [
    { duration: '2m', target: 30 },
    { duration: '5m', target: 30 },
    { duration: '1m', target: 0 },
  ],
  pico: [
    { duration: '2m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '1m', target: 0 },
  ],
  estresse: [
    { duration: '2m', target: 100 },
    { duration: '3m', target: 200 },
    { duration: '3m', target: 300 },
    { duration: '2m', target: 0 },
  ],
};

/**
 * Número livre de usuários (USUARIOS=500): sobe até a metade em 2 min, até o total em mais
 * 2 min, fica 5 min no total e desce em 1 min. A subida em degraus mostra no relatório em
 * que ponto o tempo de resposta começa a crescer.
 */
const USUARIOS = Number(__ENV.USUARIOS || 0);
function rampa(total) {
  return [
    { duration: '2m', target: Math.round(total / 2) },
    { duration: '2m', target: total },
    { duration: '5m', target: total },
    { duration: '1m', target: 0 },
  ];
}

if (!DOMINIO) throw new Error('Defina DOMINIO (o mesmo do .env).');
if (!PERFIS[PERFIL]) throw new Error(`PERFIL desconhecido: ${PERFIL}. Use ${Object.keys(PERFIS).join(', ')}.`);
if (__ENV.USUARIOS && !(USUARIOS > 0)) throw new Error('USUARIOS deve ser um número maior que zero.');
if (ALVO !== 'direto' && ALVO !== 'publico') throw new Error('ALVO deve ser "direto" ou "publico".');

export const options = {
  scenarios: {
    cidadaos: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: USUARIOS > 0 ? rampa(USUARIOS) : PERFIS[PERFIL],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2000'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const ERRO_DENTRO_DA_PAGINA = /data-dgst|\\?"digest\\?"/;

const TERMOS_DE_BUSCA = ['sessão', 'lei', 'contrato', 'vereador', 'orçamento', 'licitação', 'decreto'];

function escolher(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

/** Pausa de leitura entre uma página e outra. */
function ler() {
  sleep(1 + Math.random() * 3);
}

/**
 * Direto: a URL é a do container e o Host diz a câmara (a vitrine acha o órgão pelo host);
 * redirecionamentos não são seguidos, senão a requisição sairia para a internet.
 */
function visitante(camara) {
  const host = `${camara}.${DOMINIO}`;
  if (ALVO === 'direto') {
    return { camara, base: VITRINE_DIRETA, params: { headers: { Host: host }, redirects: 0 } };
  }
  return { camara, base: `https://${host}`, params: {} };
}

function abrir(quem, caminho, nome) {
  const resposta = http.get(`${quem.base}${caminho}`, {
    ...quem.params,
    tags: { name: nome, camara: quem.camara },
  });
  check(resposta, {
    [`${nome} responde`]: (r) => r.status >= 200 && r.status < 400,
    // O Next manda a página aos poucos: um bloco que falha depois do começo chega com 200,
    // marcado com o "digest" do erro (no HTML ou nos dados da página).
    [`${nome} sem erro dentro`]: (r) => !ERRO_DENTRO_DA_PAGINA.test(r.body || ''),
  });
  return resposta;
}

/** Links da página que casam com o padrão (caminhos relativos da própria vitrine). */
function links(resposta, padrao) {
  if (resposta.status !== 200 || !resposta.body) return [];
  return parseHTML(resposta.body)
    .find('a[href]')
    .toArray()
    .map((link) => link.attr('href'))
    .filter((href) => href && padrao.test(href));
}

function seguir(quem, resposta, padrao, nome) {
  const encontrados = links(resposta, padrao);
  if (!encontrados.length) return;
  ler();
  abrir(quem, escolher(encontrados), nome);
}

const SECOES = [
  (quem) => seguir(quem, abrir(quem, '/noticias', 'noticias'), /^\/noticias\/[^/?#]+$/, 'noticias/[slug]'),
  (quem) => seguir(quem, abrir(quem, '/vereadores', 'vereadores'), /^\/vereadores\/[^/?#]+$/, 'vereadores/[slug]'),
  (quem) =>
    seguir(
      quem,
      abrir(quem, '/documentos', 'documentos'),
      /^\/documentos\/[^/?#]+\/\d{4}\/[^/?#]+$/,
      'documentos/[tipo]/[ano]/[numero]',
    ),
  (quem) =>
    seguir(quem, abrir(quem, '/transparencia', 'transparencia'), /^\/transparencia\/[^/?#]+$/, 'transparencia/[secao]'),
  (quem) => abrir(quem, '/agenda', 'agenda'),
  (quem) => abrir(quem, `/busca?q=${encodeURIComponent(escolher(TERMOS_DE_BUSCA))}`, 'busca'),
  (quem) => abrir(quem, escolher(['/sobre', '/mesa-diretora', '/comissoes']), 'institucional'),
];

export default function () {
  const quem = visitante(escolher(CAMARAS));
  abrir(quem, '/', 'inicio');
  const quantas = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < quantas; i++) {
    ler();
    escolher(SECOES)(quem);
  }
}
