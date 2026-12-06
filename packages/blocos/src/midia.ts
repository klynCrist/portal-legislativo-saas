/**
 * Vídeo, mapa e imagem nos blocos (Fase 6c), sem rede nem banco: o que o construtor
 * aceita e os endereços que a vitrine monta. Vídeo só do YouTube, carregado depois do
 * clique (youtube-nocookie); mapa do Google, também só depois do clique.
 */

/** Chave de um arquivo enviado pelo painel (16 bytes em base64url: 22 caracteres). */
export function ehChaveDeArquivo(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[A-Za-z0-9_-]{22}$/.test(valor);
}

const HOSTS_DO_YOUTUBE = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/**
 * O código do vídeo (11 caracteres) num endereço do YouTube: "watch?v=", "youtu.be/",
 * "/live/", "/shorts/" ou "/embed/". Qualquer outro endereço: `null`.
 */
export function idDoYoutube(endereco: string): string | null {
  let url: URL;
  try {
    url = new URL(endereco.trim());
  } catch {
    return null;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!HOSTS_DO_YOUTUBE.has(host)) return null;

  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (url.pathname === '/watch') {
    id = url.searchParams.get('v');
  } else {
    const [, tipo, codigo] = url.pathname.split('/');
    if (tipo === 'live' || tipo === 'shorts' || tipo === 'embed') id = codigo ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** A moldura do vídeo (sem cookies até tocar) e o link para assistir no YouTube. */
export function enderecosDoVideo(id: string): { moldura: string; assistir: string } {
  return {
    moldura: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    assistir: `https://www.youtube.com/watch?v=${id}`,
  };
}

export interface Coordenadas {
  latitude: number;
  longitude: number;
}

/**
 * Coordenadas como os aplicativos de mapa copiam: "-15.6467, -56.1326" (ponto nas
 * casas decimais, latitude primeiro). Também aceita espaço entre os números, e vírgula
 * decimal quando o separador é ponto e vírgula ("-15,6467; -56,1326").
 */
export function lerCoordenadas(texto: string): Coordenadas | null {
  const limpo = texto.trim().replace(/[−–]/g, '-');
  const partes = limpo.includes(';')
    ? limpo.split(';').map((parte) => parte.trim().replace(',', '.'))
    : limpo.split(/[\s,]+/).filter(Boolean);
  if (partes.length !== 2 || partes.some((parte) => !/^-?\d{1,3}(\.\d+)?$/.test(parte))) return null;
  const [latitude, longitude] = partes.map(Number) as [number, number];
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/** Dentro do Brasil, com folga: pega latitude e longitude trocadas, o erro mais comum. */
export function dentroDoBrasil({ latitude, longitude }: Coordenadas): boolean {
  return latitude >= -34.5 && latitude <= 6 && longitude >= -74.5 && longitude <= -28.5;
}

/**
 * O que o mapa procura: as coordenadas, se houver (marcam o ponto exato), ou o endereço.
 * Nenhum dos dois: `null` (a vitrine não mostra o mapa).
 */
export function buscaDoMapa(coordenadas: string, endereco: string): string | null {
  const lidas = lerCoordenadas(coordenadas);
  if (lidas) return `${lidas.latitude},${lidas.longitude}`;
  const texto = endereco.trim();
  return texto || null;
}

/**
 * O mapa do Google para a busca (endereço ou coordenadas): a moldura, que a vitrine só
 * carrega depois do clique, o link para abrir no Google Maps e o "Como chegar". Com a
 * chave da Maps Embed API, a moldura usa a API oficial; sem ela, o formato de incorporação
 * que dispensa chave.
 */
export function enderecosDoMapa(busca: string, chave?: string | null): { moldura: string; abrir: string; rota: string } {
  const q = encodeURIComponent(busca);
  return {
    moldura: chave
      ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(chave)}&q=${q}&zoom=17&language=pt-BR`
      : `https://maps.google.com/maps?q=${q}&z=17&hl=pt-BR&output=embed`,
    abrir: `https://www.google.com/maps/search/?api=1&query=${q}`,
    rota: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  };
}
