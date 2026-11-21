import 'server-only';
import { caminhoDaVariante, caminhoDoArquivo, gerarChave, nomeAmigavel, obterArmazenamento } from '@portal/arquivos';
import { ArquivoRecusado, processarArquivo } from '@portal/arquivos/imagens';
import { registrarArquivo } from '@portal/db';

export type ResultadoDoEnvio = { ok: true; id: string; chave: string } | { ok: false; mensagem: string };

/**
 * Confere, prepara e guarda uma imagem enviada pelo formulário: o original (sem
 * metadados, até 2400 px) e as versões reduzidas, depois registra no banco. Os
 * arquivos vão primeiro: se o registro falhar, sobra só um arquivo sem uso, nunca
 * um registro apontando para o nada.
 */
export async function guardarImagem(orgaoId: string, usuarioId: string, enviado: File): Promise<ResultadoDoEnvio> {
  let processado: Awaited<ReturnType<typeof processarArquivo>>;
  try {
    processado = await processarArquivo(Buffer.from(await enviado.arrayBuffer()), 'imagem');
  } catch (erro) {
    if (erro instanceof ArquivoRecusado) return { ok: false, mensagem: erro.message };
    throw erro;
  }

  const chave = gerarChave();
  const caminho = caminhoDoArquivo(orgaoId, chave, processado.extensao);
  const armazenamento = obterArmazenamento();
  await armazenamento.salvar(caminho, processado.dados);
  for (const variante of processado.variantes) {
    await armazenamento.salvar(caminhoDaVariante(caminho, variante.largura), variante.dados);
  }

  const { id } = await registrarArquivo(orgaoId, usuarioId, {
    chave,
    caminho,
    nome: nomeAmigavel(enviado.name, processado.extensao),
    nomeOriginal: enviado.name.slice(0, 255),
    tipo: processado.tipo,
    bytes: processado.dados.length,
    largura: processado.largura,
    altura: processado.altura,
    variantes: processado.variantes.map((variante) => variante.largura),
  });
  return { ok: true, id, chave };
}
