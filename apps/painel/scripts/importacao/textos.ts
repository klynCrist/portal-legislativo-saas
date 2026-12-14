/**
 * Funções puras do importador do Portal Modelo do Interlegis (Plone) e do SAPL: nomes,
 * datas, títulos de leis, tipos de matéria e a separação entre notícia e aviso de
 * licitação. Sem rede nem banco (testes em textos.test.ts).
 */
import type { CategoriaTransparencia } from '@portal/db';
import { textoSemMarcacao } from '@portal/ui/texto-do-editor';
import { limparTextoRico } from '@portal/ui/texto-rico';

export function espacos(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim();
}

export function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '');
}

/** Trecho de HTML (título, descrição) em texto puro, com as entidades (&eacute;...) resolvidas. */
export function textoPuro(html: string): string {
  return espacos(textoSemMarcacao(limparTextoRico(`<p>${html}</p>`)));
}

const CONECTIVOS = new Set(['a', 'as', 'o', 'os', 'de', 'da', 'das', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos']);

function maiusculaInicial(palavra: string): string {
  return palavra
    .split('-')
    .map((parte) => parte.charAt(0).toLocaleUpperCase('pt-BR') + parte.slice(1))
    .join('-');
}

/** Texto em minúsculas com a inicial de cada palavra em maiúscula, menos os conectivos. */
function emNomeProprio(minusculas: string): string {
  return minusculas
    .split(' ')
    .map((palavra, indice) => (indice > 0 && CONECTIVOS.has(palavra) ? palavra : maiusculaInicial(palavra)))
    .join(' ');
}

/**
 * "NEYA DE PROFESSOR FRANCIONEI" vira "Neya de Professor Francionei": texto todo em
 * maiúsculas cansa a leitura, e há leitor de tela que soletra palavra em caixa alta.
 * Texto que já tem minúsculas fica como veio.
 */
export function nomeProprio(texto: string): string {
  const limpo = espacos(texto);
  return /\p{Ll}/u.test(limpo) ? limpo : emNomeProprio(limpo.toLocaleLowerCase('pt-BR'));
}

/** Plural para singular de uma palavra em minúsculas (só para nomes de tipo de documento). */
function singular(palavra: string): string {
  if (palavra === 'leis') return 'lei';
  if (palavra.endsWith('ões') || palavra.endsWith('ães')) return `${palavra.slice(0, -3)}ão`;
  if (palavra.endsWith('ns')) return `${palavra.slice(0, -2)}m`;
  if (palavra.endsWith('ais')) return `${palavra.slice(0, -3)}al`;
  if (/[rz]es$/.test(palavra)) return palavra.slice(0, -2);
  if (palavra.length > 3 && palavra.endsWith('s') && !palavra.endsWith('ss')) return palavra.slice(0, -1);
  return palavra;
}

/** "INDICAÇÕES" → "Indicação"; "REQUERIMENTOS COMUNS" → "Requerimento Comum". */
export function tipoNoSingular(descricao: string): string {
  return emNomeProprio(espacos(descricao).toLocaleLowerCase('pt-BR').split(' ').map(singular).join(' '));
}

/**
 * Notícia do Portal Modelo que é, na verdade, aviso de licitação, dispensa ou contratação.
 * Com \b: "solicita" não é licitação, nem "indispensável" é dispensa.
 */
const LICITACAO =
  /\blicita|\bdispensa|\bpregao|\binexigib|\btomada de preco|\bconcorrencia|\bregistro de preco|\bchamamento publico|\bcontratacoes da camara/;

export function ehAvisoDeLicitacao(titulo: string): boolean {
  return LICITACAO.test(semAcentos(titulo).toLowerCase());
}

/** As notícias e eventos de exemplo que vêm com o Portal Modelo ("Divirta-se!"). */
export function ehConteudoDeExemplo(id: string, descricao: string): boolean {
  return (
    /^(primeira|segunda|terceira|quarta|quinta)-noticia$/.test(id) ||
    /exemplo de not[ií]cia|conte[uú]do de exemplo|pode ser removido/i.test(descricao)
  );
}

/** "30/11/2026 12h00" (como o Plone escreve) → "2026-11-30T12:00", no horário local do site. */
export function dataHoraDoPlone(texto: string): string | null {
  const partes = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2})h(\d{2})/.exec(texto);
  return partes ? `${partes[3]}-${partes[2]}-${partes[1]}T${partes[4]}:${partes[5]}` : null;
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "AAAA-MM-DD" se a data existe no calendário. */
export function dataCivilValida(ano: number, mes: number, dia: number): string | null {
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return data.toISOString().slice(0, 10);
}

export interface TituloDeNorma {
  /** Nome do tipo no portal (ex.: "Lei Municipal", "Lei Complementar"). */
  tipo: string;
  numero: number;
  ano: number;
  /** AAAA-MM-DD */
  data: string;
}

const TIPOS_DE_NORMA: [RegExp, string][] = [
  [/^lei complementar$/, 'Lei Complementar'],
  [/^lei( ordinaria| mun\w*)?$/, 'Lei Municipal'],
  [/^resolucao$/, 'Resolução'],
  [/^decreto legislativo$/, 'Decreto Legislativo'],
  [/^emenda a lei organica$/, 'Emenda à Lei Orgânica'],
];

/** Quantas letras trocar, pôr ou tirar para uma palavra virar a outra (Levenshtein). */
function distancia(a: string, b: string): number {
  let anterior = Array.from({ length: b.length + 1 }, (_, indice) => indice);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min((anterior[j] ?? 0) + 1, (atual[j - 1] ?? 0) + 1, (anterior[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    anterior = atual;
  }
  return anterior[b.length] ?? 0;
}

/** Mês por extenso (1 a 12), aceitando erro de digitação pequeno ("ouotubro"); 0 se não reconhecer. */
function mesPorExtenso(palavra: string): number {
  const exato = MESES.indexOf(palavra);
  if (exato >= 0) return exato + 1;
  const proximos = MESES.map((mes, indice) => ({ indice, distancia: distancia(palavra, mes) })).filter((mes) => mes.distancia <= 2);
  return proximos.length === 1 ? (proximos[0]?.indice ?? -1) + 1 : 0;
}

/**
 * Título de arquivo de lei no Portal Modelo ("Lei Municipal nº 2.410 de 22 de janeiro de
 * 2026..pdf") → tipo, número, ano e data. Aceita os deslizes de digitação comuns ("Muncipal",
 * "de" faltando, mês com uma letra trocada). Autógrafo, data sem dia e o que não for norma: `null`.
 */
export function lerTituloDeNorma(titulo: string): TituloDeNorma | null {
  const texto = semAcentos(espacos(titulo)).toLowerCase();
  // Entre o número e o dia vai espaço ou vírgula: sem isso, "2.183 de março" viraria lei 218 do dia 3.
  const partes =
    /^(lei complementar|lei ordinaria|lei mun\w*|lei|resolucao|decreto legislativo|emenda a lei organica)\s+(?:mun\w*\s+)?n\s*[o°º.]*\s*(\d[\d.]*)(?:\s*,\s*|\s+)(?:de\s+)?(\d{1,2})\s*[o°º]?\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})/.exec(
      texto,
    );
  if (!partes) return null;
  const tipo = TIPOS_DE_NORMA.find(([padrao]) => padrao.test(partes[1] ?? ''))?.[1];
  const mes = mesPorExtenso(partes[4] ?? '');
  const ano = Number(partes[5]);
  const data = tipo && mes > 0 ? dataCivilValida(ano, mes, Number(partes[3])) : null;
  const numero = Number((partes[2] ?? '').replace(/\./g, ''));
  if (!tipo || !data || !Number.isInteger(numero) || numero <= 0) return null;
  return { tipo, numero, ano, data };
}

/** Mês pelo nome inteiro ou abreviado ("maio", "Mai", "set."), sem acento; 0 se não reconhecer. */
export function mesPorNome(palavra: string): number {
  const texto = semAcentos(palavra).toLowerCase().replace(/\.$/, '');
  if (texto.length >= 3) {
    const abreviado = MESES.findIndex((mes) => mes.startsWith(texto) || (texto.length === 3 && mes.slice(0, 3) === texto));
    if (abreviado >= 0) return abreviado + 1;
  }
  return mesPorExtenso(texto);
}

/**
 * Data (e hora, se houver) escrita como o Joomla escreve: "Terça, 25 Agosto 2026 09:02",
 * "Ter, 26 Maio 2026, 08:14" ou "Setembro 28, 2026" → "AAAA-MM-DDTHH:MM" ou "AAAA-MM-DD".
 */
export function dataHoraPorExtenso(texto: string): string | null {
  const limpo = espacos(texto);
  const diaPrimeiro = /(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,}\.?)\s+(\d{4})(?:\s*,?\s*(\d{1,2}):(\d{2}))?/.exec(limpo);
  const mesPrimeiro = /([A-Za-zÀ-ÿ]{3,})\s+(\d{1,2}),\s*(\d{4})/.exec(limpo);
  const [dia, mes, ano, hora, minuto] = diaPrimeiro
    ? [Number(diaPrimeiro[1]), mesPorNome(diaPrimeiro[2] ?? ''), Number(diaPrimeiro[3]), diaPrimeiro[4], diaPrimeiro[5]]
    : mesPrimeiro
      ? [Number(mesPrimeiro[2]), mesPorNome(mesPrimeiro[1] ?? ''), Number(mesPrimeiro[3]), undefined, undefined]
      : [0, 0, 0, undefined, undefined];
  const data = mes > 0 ? dataCivilValida(ano, mes, dia) : null;
  if (!data) return null;
  return hora && minuto ? `${data}T${hora.padStart(2, '0')}:${minuto}` : data;
}

const UNIDADES: Record<string, number> = {
  um: 1, uma: 1, primeiro: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60,
  setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400,
  quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
};

/** "dois mil e vinte e seis" → 2026; "vinte" → 20. Palavra desconhecida: `null`. */
export function numeroPorExtenso(texto: string): number | null {
  const palavras = semAcentos(texto).toLowerCase().split(/[\s-]+/).filter((palavra) => palavra && palavra !== 'e');
  if (palavras.length === 0) return null;
  let total = 0;
  let parcial = 0;
  for (const palavra of palavras) {
    if (palavra === 'mil') {
      total += (parcial || 1) * 1000;
      parcial = 0;
    } else if (palavra in UNIDADES) {
      parcial += UNIDADES[palavra] ?? 0;
    } else {
      return null;
    }
  }
  return total + parcial;
}

export interface DataDaAta {
  /** AAAA-MM-DD */
  data: string;
  /** HH:MM, quando a ata diz ("às (09:00) horas", "às 9h", "às nove horas"). */
  hora: string | null;
}

/**
 * Data e hora de uma ata, que vêm por extenso: "Aos vinte dias do mês de fevereiro de dois mil e
 * vinte e seis, às (09:00) horas". Aceita também a data em números ("20/02/2026").
 */
export function dataDaAta(texto: string): DataDaAta | null {
  const limpo = espacos(semAcentos(texto).toLowerCase());
  let data: string | null = null;
  const porExtenso = /\baos?\s+([a-z\s]+?|\d{1,2})\s+dias?\s+do\s+mes\s+de\s+([a-z]+)\s+(?:de|do\s+ano\s+de)\s+([a-z\s]+?|\d{4})(?=[,.;]|\s+as\b|\s+reuni|\s+na\b|\s+no\b|$)/.exec(limpo);
  if (porExtenso) {
    const dia = /^\d+$/.test(porExtenso[1] ?? '') ? Number(porExtenso[1]) : numeroPorExtenso(porExtenso[1] ?? '');
    const ano = /^\d+$/.test(porExtenso[3] ?? '') ? Number(porExtenso[3]) : numeroPorExtenso(porExtenso[3] ?? '');
    const mes = mesPorExtenso(porExtenso[2] ?? '');
    if (dia && ano && mes) data = dataCivilValida(ano, mes, dia);
  }
  if (!data) {
    const numerica = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(limpo);
    if (numerica) data = dataCivilValida(Number(numerica[3]), Number(numerica[2]), Number(numerica[1]));
  }
  if (!data) return null;
  const horaEmNumeros = /\bas\s*\(?\s*(\d{1,2})\s*(?::\s*(\d{2})|h\s*(\d{2})?)/.exec(limpo);
  const horaPorExtenso = /\bas\s+([a-z]+(?:\s+e\s+[a-z]+)?)\s+horas/.exec(limpo);
  const horas = horaEmNumeros ? Number(horaEmNumeros[1]) : horaPorExtenso ? numeroPorExtenso(horaPorExtenso[1] ?? '') : null;
  const minutos = horaEmNumeros ? Number(horaEmNumeros[2] ?? horaEmNumeros[3] ?? 0) : 0;
  const hora = horas !== null && horas < 24 && minutos < 60 ? `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}` : null;
  return { data, hora };
}

/**
 * Data de uma norma no texto do arquivo ("LEI Nº 661/2022, DE 20 DE DEZEMBRO DE 2022"): a primeira
 * data logo depois do número; sem ela, a primeira do texto. Com o ano conhecido (título ou pasta),
 * só vale data a até um ano dele: o texto cita outras normas ("altera a Lei 340, de 3 de julho de
 * 2009"), e a data delas não é a desta.
 */
export function dataDaNorma(texto: string, numero: number, ano: number | null): string | null {
  const limpo = espacos(semAcentos(texto).toLowerCase());
  const datas = [...limpo.matchAll(/(\d{1,2})\s*[º°o]?\s*(?:dias?\s+do\s+mes\s+)?de\s+([a-z]+)\s+(?:de|do\s+ano\s+de)\s+(\d{4})/g)].flatMap((marca) => {
    const mes = mesPorExtenso(marca[2] ?? '');
    const data = mes ? dataCivilValida(Number(marca[3]), mes, Number(marca[1])) : null;
    if (!data || (ano !== null && Math.abs(Number(marca[3]) - ano) > 1)) return [];
    return [{ data, posicao: marca.index }];
  });
  const digitos = String(numero);
  const comPonto = digitos.length > 3 ? `${digitos.slice(0, -3)}\\.?${digitos.slice(-3)}` : digitos;
  const mencao = new RegExp(`\\bn\\s*[º°o.]*\\s*0*${comPonto}\\b`).exec(limpo);
  if (mencao) {
    const depois = datas.find((item) => item.posicao > mencao.index && item.posicao - mencao.index < 220);
    if (depois) return depois.data;
  }
  if (ano !== null) return (datas.find((item) => item.data.startsWith(String(ano))) ?? datas[0])?.data ?? null;
  return datas.find((item) => item.posicao < 2500)?.data ?? null;
}

/**
 * Ordinal do cargo concordando com ele ("1ª Secretário" → "1º Secretário", "2° Secretária" →
 * "2ª Secretária"). Cargo que serve aos dois (Vice-Presidente) fica com o ordinal escrito.
 */
export function ordinalConcordante(cargo: string): string {
  return cargo.replace(/^(\d+)\s*[ªº°]\s*(?=(\S+))/, (inteiro, numero: string, palavra: string) => {
    const final = semAcentos(palavra).toLowerCase().slice(-1);
    return final === 'a' ? `${numero}ª ` : final === 'o' ? `${numero}º ` : inteiro;
  });
}

/** Verbos com que começa a ementa de uma norma ("Dispõe sobre...", "Autoriza...", "Institui..."). */
const INICIO_DE_EMENTA = String.raw`(?:disp[õo]e|autoriza|altera|institui|regulamenta|denomina|cria|estabelece|fixa|aprova|declara|revoga|acrescenta|abre|concede|ratifica|homologa)\b`;

/**
 * Ementa escrita no começo do arquivo de uma norma: depois de "Súmula:" ou "Ementa:", entre aspas
 * ou numa frase que começa por "Dispõe sobre..." (e verbos assim). Sem ementa assim, `null`: o
 * corpo de portarias de pessoal traz dados de servidores (estado civil, endereço), que não vão
 * para a ementa.
 */
export function ementaDoTexto(texto: string): string | null {
  const inicio = espacos(texto).slice(0, 2500);
  const candidatos = [
    /(?:s[uú]mula|ementa)\s*[:\-–]\s*[“"]\s*([^”"]{10,500}?)\s*[”"]/i,
    new RegExp(`[“"]\\s*(${INICIO_DE_EMENTA}[^”"]{10,500}?)\\s*[”"]`, 'i'),
    /(?:[Ss][UuÚú][Mm][Uu][Ll][Aa]|[Ee][Mm][Ee][Nn][Tt][Aa])\s*[:\-–]\s*([^“"]{10,500}?\.)(?=\s+[A-ZÀ-Ý])/,
    new RegExp(`\\b(${INICIO_DE_EMENTA}\\s[^.;]{10,500}?\\.)(?=\\s+(?:[AO]\\s|Art\\.|Fa[çc]o\\s|$))`, 'i'),
  ];
  for (const padrao of candidatos) {
    const ementa = espacos(padrao.exec(inicio)?.[1] ?? '').replace(/[\s.]+$/, '');
    if (ementa.length >= 10) return `${ementa}.`;
  }
  return null;
}

/** "Partido da Social Democracia Brasileira - PSDB" → "PSDB"; sem sigla no fim, o texto como veio. */
export function siglaDoPartido(texto: string): string | null {
  const limpo = espacos(texto);
  if (!limpo) return null;
  const sigla = /[-–]\s*([A-Za-zÀ-ÿ0-9]{2,15})\s*$/.exec(limpo)?.[1];
  return (sigla ?? limpo).toUpperCase();
}

export interface TituloDeDocumento {
  numero: number;
  /** Ano escrito no título ("nº 005/2026"); sem ele, `null`. */
  ano: number | null;
  /** O que vem depois do número ("Fundo Municipal do Idoso"); vazio se nada. */
  assunto: string;
}

/**
 * Número, ano e assunto de um título de documento: "LEI Nº 778 - Fundo Municipal do Idoso",
 * "Portaria nº 005/2026", "ATA N 04/2026 - Sessão Ordinaria", "Ata da Sessão Ordinaria N. 01/2026".
 */
export function lerTituloDeDocumento(titulo: string): TituloDeDocumento | null {
  const limpo = espacos(titulo).normalize('NFC');
  // Sem acentos letra por letra (o mesmo comprimento), para o assunto sair do texto original.
  const comparavel = Array.from(limpo, (letra) => (letra === 'º' || letra === '°' ? 'o' : (letra.normalize('NFD')[0] ?? letra))).join('');
  const marca = /\bn\s*[o.]*\s*(\d[\d.]*)(?:\s*\/\s*(\d{2,4})|\s*-\s*((?:19|20)\d{2})\b)?/i.exec(comparavel);
  if (!marca) {
    // Sem "nº": número e ano juntos no começo ("1372-2026 AUTORIZA...", "Lei Legislativo 002-2026").
    const numeroEAno = /^(?:[A-Za-z ]{0,40}?\s)?(\d{1,5})\s*[-/]\s*((?:19|20)\d{2})\b\s*[-–—:]?\s*/.exec(comparavel);
    if (!numeroEAno) return null;
    const numero = Number(numeroEAno[1]);
    return numero > 0 ? { numero, ano: Number(numeroEAno[2]), assunto: espacos(limpo.slice(numeroEAno[0].length)) } : null;
  }
  const numero = Number((marca[1] ?? '').replace(/\./g, ''));
  if (!Number.isInteger(numero) || numero <= 0) return null;
  const anoEscrito = marca[2] || marca[3] ? Number(marca[2] ?? marca[3]) : null;
  const ano = anoEscrito === null ? null : anoEscrito < 100 ? 2000 + anoEscrito : anoEscrito;
  const assunto = espacos(limpo.slice(marca.index + marca[0].length).replace(/^\s*[-–—:]\s*/, ''));
  return { numero, ano, assunto };
}

/**
 * Número e ano de uma ata: com "nº" ("ATA Nº 07/2026") ou pelo ordinal da sessão ("Ata da 454ª
 * ordinária - 01-06-2026", sem ano: ele sai da data da sessão).
 */
export function lerTituloDeAta(titulo: string): { numero: number; ano: number | null } | null {
  const ordinal = /(\d{1,5})\s*[ªº°]\s*(?:sess[aã]o\s+)?(?:ordin|extra|solen)/i.exec(semAcentos(titulo));
  if (ordinal) return { numero: Number(ordinal[1]), ano: null };
  const comNumero = lerTituloDeDocumento(titulo);
  return comNumero ? { numero: comNumero.numero, ano: comNumero.ano } : null;
}

/** Primeira data em números ("01-06-2026", "15/05/2026") → "AAAA-MM-DD". */
export function dataNumericaNoTexto(texto: string): string | null {
  const marca = /\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/.exec(texto);
  return marca ? dataCivilValida(Number(marca[3]), Number(marca[2]), Number(marca[1])) : null;
}

/** Tipo da sessão no título de uma ata ("Sessão Ordinaria" → "Ordinária"; solene, extraordinária). */
export function tipoDeSessao(titulo: string): 'Ordinária' | 'Extraordinária' | 'Solene' | null {
  const texto = semAcentos(titulo).toLowerCase();
  if (/extra\s*ordinaria/.test(texto)) return 'Extraordinária';
  if (/solene/.test(texto)) return 'Solene';
  if (/ordinaria/.test(texto)) return 'Ordinária';
  return null;
}

/** Título de arquivo sem a extensão que o Plone repete ("Balanço Geral 2025.pdf" → "Balanço Geral 2025"). */
export function tituloSemExtensao(titulo: string): string {
  return espacos(titulo.replace(/\.+(pdf|docx?|xlsx?|odt|ods|zip|rar|jpe?g|png)$/i, '').replace(/\.+$/, ''));
}

/** Seção da página de transparência pelo endereço e pelo título da pasta do Portal Modelo. */
export function categoriaDaSecao(slug: string, titulo: string): CategoriaTransparencia {
  const texto = `${slug} ${semAcentos(titulo).toLowerCase()}`;
  // Acordo de cooperação "sem transferência financeira" não é receita.
  if (/acordo/.test(texto)) return 'OUTRAS';
  if (/licita|contrat|registro-de-preco|registro de preco/.test(texto)) return 'LICITACOES_E_CONTRATOS';
  if (/gestao-de-pessoas|recursos-humanos|recursos humanos|pessoal|concurso|seletivo|estagi|terceiriz|servidor|folha/.test(texto)) return 'PESSOAL';
  if (/diaria|receita|despesa|transferencia|repasse|duodecimo|balancete/.test(texto)) return 'RECEITAS_E_DESPESAS';
  if (/rgf|gestao-fiscal|gestao fiscal|prestacao|balanco|contas|contabil|controle-interno|controle interno|planejamento|orcament|audiencia/.test(texto)) {
    return 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS';
  }
  return 'OUTRAS';
}

/**
 * O período no título de uma pasta, para a referência dos arquivos dentro dela: "1° Quadrimestre
 * 2022" fica inteiro; "Obras 2023" e "BDI 2023" viram "2023". Sem ano, `null`.
 */
export function periodoDoTitulo(titulo: string): string | null {
  const fracao = /\b\d{1,2}\s*[º°oª]?\s*(?:quadrimestre|semestre|bimestre|trimestre)\s*(?:de\s+)?(?:19|20)\d{2}\b/i.exec(titulo);
  if (fracao) return espacos(fracao[0]);
  return /\b(?:19|20)\d{2}\b/.exec(titulo)?.[0] ?? null;
}

const FORMATOS: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.ms-excel': 'XLS',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'application/vnd.oasis.opendocument.text': 'ODT',
  'application/vnd.oasis.opendocument.spreadsheet': 'ODS',
  'application/zip': 'ZIP',
  'text/csv': 'CSV',
};

function extensaoConhecida(nome: string | null): string | null {
  const extensao = /\.([a-z0-9]{2,4})$/i.exec((nome ?? '').split(/[?#]/)[0] ?? '')?.[1]?.toUpperCase();
  return extensao && Object.values(FORMATOS).includes(extensao) ? extensao : null;
}

/**
 * Formato do arquivo para o link (eMAG): pela extensão do nome que o servidor manda no download
 * (há servidor que diz "application/msword" para .docx), pelo tipo informado ou pela extensão do
 * endereço. Página da web: `null`.
 */
export function formatoDoArquivo(tipo: string | null, url: string, nomeDoArquivo: string | null = null): string | null {
  const pelaExtensao = extensaoConhecida(nomeDoArquivo);
  if (pelaExtensao) return pelaExtensao;
  const mime = (tipo ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (FORMATOS[mime]) return FORMATOS[mime];
  if (mime.startsWith('text/html')) return null;
  return extensaoConhecida(url);
}

/** "65996624440" → "(65) 99662-4440"; o que não tiver 10 ou 11 dígitos fica como veio. */
export function telefoneFormatado(texto: string): string | null {
  const limpo = espacos(texto);
  if (!limpo) return null;
  const digitos = limpo.replace(/\D/g, '');
  if (digitos.length === 10) return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  if (digitos.length === 11) return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  return limpo;
}

export function emailValido(texto: string): string | null {
  const limpo = texto.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) ? limpo : null;
}

/** "http://" de um site do Interlegis (".leg.br", que atende em https) vira "https://"; outros sites ficam como estão. */
export function emHttps(endereco: string): string {
  return /^http:\/\/[^/?#]+\.leg\.br(?=[/?#]|$)/i.test(endereco) ? endereco.replace(/^http:/i, 'https:') : endereco;
}

/** 38 → "38ª" (sessão é feminino). */
export function ordinalFeminino(numero: number): string {
  return `${numero}ª`;
}

const MESES_POR_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2026-11-24" → "24 de novembro de 2026". */
export function dataPorExtenso(dataCivil: string): string {
  const [ano, mes, dia] = dataCivil.split('-').map(Number);
  return `${dia} de ${MESES_POR_EXTENSO[(mes ?? 1) - 1]} de ${ano}`;
}
