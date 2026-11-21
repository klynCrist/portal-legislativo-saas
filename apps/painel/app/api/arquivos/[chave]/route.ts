import {
  arquivoNaoEncontrado,
  caminhoDaVariante,
  nomeDaVariante,
  obterArmazenamento,
  respostaDoArquivo,
} from '@portal/arquivos';
import { obterArquivo } from '@portal/db';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/**
 * Prévia, no painel, dos arquivos do órgão ativo (inclusive de rascunhos). Exige a
 * sessão e o vínculo; arquivo de outro órgão some pelo RLS. `?largura=480` serve a
 * versão reduzida, quando existe.
 */
export async function GET(requisicao: Request, { params }: { params: Promise<{ chave: string }> }) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const arquivo = await obterArquivo(orgaoId, (await params).chave);
  if (!arquivo) return arquivoNaoEncontrado();

  const largura = Number(new URL(requisicao.url).searchParams.get('largura'));
  const variante = arquivo.variantes.includes(largura) ? largura : null;
  const aberto = await obterArmazenamento().abrir(variante ? caminhoDaVariante(arquivo.caminho, variante) : arquivo.caminho);
  if (!aberto) return arquivoNaoEncontrado();

  return respostaDoArquivo(
    aberto,
    variante ? { tipo: 'image/webp', nome: nomeDaVariante(arquivo.nome) } : { tipo: arquivo.tipo, nome: arquivo.nome },
    'privado',
  );
}
