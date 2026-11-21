import 'server-only';
import { caminhoDaVariante, caminhoDoArquivo, gerarChave, nomeAmigavel, obterArmazenamento } from '@portal/arquivos';
import { ArquivoRecusado, type OQueAceitar, processarArquivo } from '@portal/arquivos/imagens';
import { registrarArquivo } from '@portal/db';

export type ResultadoDoEnvio = { ok: true; id: string; chave: string; nome: string } | { ok: false; mensagem: string };

/**
 * Confere, prepara e guarda um arquivo enviado pelo formulário (imagem: o original
 * sem metadados, até 2400 px, e as versões reduzidas; PDF: como veio, depois de
 * conferir o conteúdo) e registra no banco. Os arquivos vão primeiro: se o registro
 * falhar, sobra só um arquivo sem uso, nunca um registro apontando para o nada.
 */
export async function guardarArquivo(
  orgaoId: string,
  usuarioId: string,
  enviado: File,
  aceitar: OQueAceitar,
): Promise<ResultadoDoEnvio> {
  let processado: Awaited<ReturnType<typeof processarArquivo>>;
  try {
    processado = await processarArquivo(Buffer.from(await enviado.arrayBuffer()), aceitar);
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

  const nome = nomeAmigavel(enviado.name, processado.extensao);
  const { id } = await registrarArquivo(orgaoId, usuarioId, {
    chave,
    caminho,
    nome,
    nomeOriginal: enviado.name.slice(0, 255),
    tipo: processado.tipo,
    bytes: processado.dados.length,
    largura: processado.largura,
    altura: processado.altura,
    variantes: processado.variantes.map((variante) => variante.largura),
  });
  return { ok: true, id, chave, nome };
}

/** PDF atual do formulário, em campos ocultos: o id é o que vale; chave e nome são só para mostrar. */
export interface PdfDoFormulario {
  arquivoId: string;
  arquivoChave: string;
  arquivoNome: string;
}

const SEM_PDF: PdfDoFormulario = { arquivoId: '', arquivoChave: '', arquivoNome: '' };

/**
 * O PDF que vale depois do envio do formulário: o novo (se veio), nenhum (se marcou
 * "remover") ou o que já estava. O banco confere, ao gravar, que o id é de um PDF do
 * órgão. Se o novo for recusado, volta a mensagem com o que estava, e o formulário
 * reaparece sem perder nada.
 */
export async function pdfDoFormulario(
  formData: FormData,
  orgaoId: string,
  usuarioId: string,
): Promise<{ pdf: PdfDoFormulario; erro?: string }> {
  let pdf: PdfDoFormulario =
    formData.get('removerArquivo') === 'on'
      ? SEM_PDF
      : {
          arquivoId: String(formData.get('arquivoId') ?? ''),
          arquivoChave: String(formData.get('arquivoChave') ?? ''),
          arquivoNome: String(formData.get('arquivoNome') ?? ''),
        };

  const enviado = formData.get('arquivo');
  if (enviado instanceof File && enviado.size > 0) {
    const envio = await guardarArquivo(orgaoId, usuarioId, enviado, 'documento');
    if (!envio.ok) return { pdf, erro: envio.mensagem };
    pdf = { arquivoId: envio.id, arquivoChave: envio.chave, arquivoNome: envio.nome };
  }
  return { pdf };
}
