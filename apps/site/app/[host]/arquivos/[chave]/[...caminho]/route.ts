import {
  arquivoNaoEncontrado,
  caminhoDaVariante,
  nomeDaVariante,
  obterArmazenamento,
  respostaDoArquivo,
} from '@portal/arquivos';
import { obterArquivo } from '@portal/db';
import { resolverOrgao } from '@/lib/orgao';

interface Contexto {
  params: Promise<{ host: string; chave: string; caminho: string[] }>;
}

/**
 * Arquivos do órgão na vitrine: /arquivos/{chave}/{nome} (original) ou
 * /arquivos/{chave}/{largura}/{nome}.webp (versão reduzida). A chave é aleatória e
 * o RLS só deixa achar arquivos do órgão do host; o nome no fim é só para quem lê.
 */
export async function GET(_requisicao: Request, { params }: Contexto) {
  const { host, chave, caminho } = await params;
  const orgao = await resolverOrgao(host);
  // Portal bloqueado: os arquivos também ficam indisponíveis.
  if (!orgao || orgao.bloqueado || caminho.length > 2) return arquivoNaoEncontrado();

  const arquivo = await obterArquivo(orgao.id, chave);
  if (!arquivo) return arquivoNaoEncontrado();

  const largura = caminho.length === 2 ? Number(caminho[0]) : null;
  if (largura !== null && !arquivo.variantes.includes(largura)) return arquivoNaoEncontrado();

  const aberto = await obterArmazenamento().abrir(largura ? caminhoDaVariante(arquivo.caminho, largura) : arquivo.caminho);
  if (!aberto) return arquivoNaoEncontrado();

  return respostaDoArquivo(
    aberto,
    largura ? { tipo: 'image/webp', nome: nomeDaVariante(arquivo.nome) } : { tipo: arquivo.tipo, nome: arquivo.nome },
    'publico',
  );
}
