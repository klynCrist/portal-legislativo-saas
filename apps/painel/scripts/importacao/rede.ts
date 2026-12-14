/**
 * Acesso aos sites de origem do importador: só leitura, com novas tentativas, poucas
 * requisições em paralelo (para não pesar no servidor da Câmara) e cada página buscada uma
 * vez só por execução.
 */
const AGENTE = 'Mozilla/5.0 (compatible; importador-de-conteudo-legislativo/1.0)';
const TENTATIVAS = 3;
const TEMPO_LIMITE_MS = 60_000;
/** Maior arquivo baixado (fotos e imagens das notícias; o painel aceita imagens até 10 MB). */
const MAIOR_DOWNLOAD = 25 * 1024 * 1024;

async function esperar(ms: number): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver, ms));
}

let intervaloMinimo = 0;
let proximaVez = 0;

/**
 * Intervalo mínimo (ms) entre o começo de duas requisições, somando todas as que correm em
 * paralelo: servidor de câmara pequena bloqueia quem pede demais em pouco tempo.
 */
export function definirIntervaloEntreRequisicoes(ms: number): void {
  intervaloMinimo = Math.max(0, ms);
}

async function aguardarAVez(): Promise<void> {
  if (!intervaloMinimo) return;
  const agora = Date.now();
  const minhaVez = Math.max(agora, proximaVez);
  proximaVez = minhaVez + intervaloMinimo;
  if (minhaVez > agora) await esperar(minhaVez - agora);
}

/** GET ou HEAD com novas tentativas (erro de rede, 429 e 5xx). Segue redirecionamentos. */
export async function requisitar(url: string, metodo: 'GET' | 'HEAD' = 'GET'): Promise<Response> {
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    await aguardarAVez();
    try {
      const resposta = await fetch(url, {
        method: metodo,
        headers: { 'User-Agent': AGENTE },
        redirect: 'follow',
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
      if (resposta.status === 429 || resposta.status >= 500) throw new Error(`HTTP ${resposta.status}`);
      return resposta;
    } catch (erro) {
      ultimoErro = erro;
      if (tentativa < TENTATIVAS) await esperar(1500 * tentativa);
    }
  }
  throw new Error(`falha ao buscar ${url}: ${ultimoErro instanceof Error ? ultimoErro.message : String(ultimoErro)}`);
}

export interface PaginaBaixada {
  html: string;
  /** Endereço depois dos redirecionamentos (um "Link" do Plone leva a outro site). */
  urlFinal: string;
}

const paginas = new Map<string, Promise<PaginaBaixada>>();

/** HTML de uma página, buscado uma vez só por execução. */
export function buscarPagina(url: string): Promise<PaginaBaixada> {
  let pagina = paginas.get(url);
  if (!pagina) {
    pagina = (async () => {
      const resposta = await requisitar(url);
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
      return { html: await resposta.text(), urlFinal: resposta.url };
    })();
    paginas.set(url, pagina);
  }
  return pagina;
}

export async function buscarJson<T>(url: string): Promise<T> {
  const resposta = await requisitar(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
  return (await resposta.json()) as T;
}

export async function baixar(url: string): Promise<Buffer> {
  const resposta = await requisitar(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
  if (Number(resposta.headers.get('content-length') ?? 0) > MAIOR_DOWNLOAD) throw new Error(`arquivo grande demais: ${url}`);
  const dados = Buffer.from(await resposta.arrayBuffer());
  if (dados.length > MAIOR_DOWNLOAD) throw new Error(`arquivo grande demais: ${url}`);
  return dados;
}

export interface CabecalhoDoArquivo {
  /** HTTP 404 ou 410: o link está quebrado na origem. */
  quebrado: boolean;
  bytes: number | null;
  /** Tipo informado pelo servidor (ex.: "application/pdf"). */
  tipo: string | null;
  /** Nome do arquivo no Content-Disposition (o endereço de download nem sempre tem extensão). */
  nomeDoArquivo: string | null;
}

/** Nome do arquivo no cabeçalho Content-Disposition (`filename*=UTF-8''...` ou `filename="..."`). */
export function nomeNoCabecalho(disposicao: string | null): string | null {
  if (!disposicao) return null;
  const codificado = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposicao)?.[1];
  if (codificado) {
    try {
      return decodeURIComponent(codificado.trim());
    } catch {
      return codificado.trim();
    }
  }
  return /filename\s*=\s*"([^"]*)"/i.exec(disposicao)?.[1] ?? /filename\s*=\s*([^;]+)/i.exec(disposicao)?.[1]?.trim() ?? null;
}

/**
 * Tamanho, tipo e nome pelo HEAD (o servidor pode não informar: ficam nulos). Sem Content-Length,
 * vale o `size=` do Content-Disposition (o Edocman, do Joomla, só manda esse).
 */
export async function cabecalhoDoArquivo(url: string): Promise<CabecalhoDoArquivo> {
  try {
    const resposta = await requisitar(url, 'HEAD');
    const disposicao = resposta.headers.get('content-disposition');
    const tamanho = Number(resposta.headers.get('content-length') || /\bsize\s*=\s*"?(\d+)/i.exec(disposicao ?? '')?.[1]);
    return {
      quebrado: resposta.status === 404 || resposta.status === 410,
      bytes: resposta.ok && Number.isInteger(tamanho) && tamanho > 0 ? tamanho : null,
      tipo: resposta.ok ? resposta.headers.get('content-type') : null,
      nomeDoArquivo: resposta.ok ? nomeNoCabecalho(disposicao) : null,
    };
  } catch {
    return { quebrado: false, bytes: null, tipo: null, nomeDoArquivo: null };
  }
}

/** Executa `tarefa` para cada item, no máximo `limite` ao mesmo tempo, devolvendo na ordem dos itens. */
export async function emParalelo<T, R>(itens: readonly T[], limite: number, tarefa: (item: T) => Promise<R>): Promise<R[]> {
  const resultados: R[] = [];
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length) {
      const indice = proximo++;
      resultados[indice] = await tarefa(itens[indice] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return resultados;
}
