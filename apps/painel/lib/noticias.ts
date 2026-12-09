import type { DadosDaNoticia, SituacaoDaNoticia } from '@portal/db';
import { gerarSlug, instanteNoFuso, SLUG_DE_CONTEUDO } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDeTextoRico } from './texto-rico';

export const CAMPOS_DA_NOTICIA = [
  'titulo',
  'slug',
  'resumo',
  'conteudo',
  'autor',
  'categoriaId',
  'status',
  'publicadaEm',
  'imagemDescricao',
  'creditoImagem',
] as const;

export const SITUACOES: readonly { valor: SituacaoDaNoticia; rotulo: string }[] = [
  { valor: 'rascunho', rotulo: 'Rascunho' },
  { valor: 'publicada', rotulo: 'Publicada' },
  { valor: 'agendada', rotulo: 'Agendada' },
  { valor: 'arquivada', rotulo: 'Arquivada' },
];

export function rotuloDaSituacao(situacao: SituacaoDaNoticia): string {
  return SITUACOES.find((s) => s.valor === situacao)?.rotulo ?? situacao;
}

const esquema = z.object({
  titulo: z.string().trim().min(5, { error: 'Escreva um título com pelo menos 5 caracteres.' }).max(200, { error: 'O título pode ter até 200 caracteres.' }),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(120, { error: 'O endereço pode ter até 120 caracteres.' })
    .refine((valor) => valor === '' || SLUG_DE_CONTEUDO.test(valor), {
      error: 'Use só letras minúsculas sem acento, números e hífen (ex.: sessao-aprova-orcamento).',
    }),
  resumo: z.string().trim().max(300, { error: 'O resumo pode ter até 300 caracteres.' }),
  conteudo: campoDeTextoRico({ maximo: 50_000, nome: 'O texto', obrigatorio: 'Escreva o texto da notícia.' }),
  autor: z.string().trim().max(120, { error: 'A assinatura pode ter até 120 caracteres.' }),
  categoriaId: z.string().trim(),
  status: z.enum(['RASCUNHO', 'PUBLICADA', 'ARQUIVADA'], { error: 'Escolha a situação.' }),
  publicadaEm: z.string().trim(),
  imagemDescricao: z.string().trim().max(300, { error: 'A descrição pode ter até 300 caracteres.' }),
  creditoImagem: z.string().trim().max(120, { error: 'O crédito pode ter até 120 caracteres.' }),
});

export type LeituraDaNoticia =
  | { ok: true; dados: DadosDaNoticia }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o formulário. O endereço vem do título quando fica em branco; a data
 * digitada é a hora local do órgão. Publicar sem data publica agora; data futura agenda.
 * `imagemArquivoId` vem da Server Action (imagem enviada agora, mantida ou removida);
 * com imagem, a descrição é obrigatória (eMAG).
 */
export function lerFormularioDeNoticia(
  formData: FormData,
  fuso: string,
  agora = new Date(),
  imagemArquivoId: string | null = null,
): LeituraDaNoticia {
  const valores = valoresDoFormulario(formData, CAMPOS_DA_NOTICIA);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };

  const campos = resultado.data;
  const slug = campos.slug || gerarSlug(campos.titulo);
  if (!slug) return { ok: false, erros: { titulo: 'O título precisa ter letras ou números.' }, valores };

  if (imagemArquivoId && !campos.imagemDescricao) {
    return { ok: false, erros: { imagemDescricao: 'Descreva a imagem para quem não enxerga: o que ou quem aparece nela.' }, valores };
  }

  let publicadaEm: Date | null = null;
  if (campos.publicadaEm) {
    publicadaEm = instanteNoFuso(campos.publicadaEm, fuso);
    if (!publicadaEm) return { ok: false, erros: { publicadaEm: 'Data e hora inválidas.' }, valores };
  } else if (campos.status === 'PUBLICADA') {
    publicadaEm = agora;
  }

  return {
    ok: true,
    dados: {
      titulo: campos.titulo,
      slug,
      resumo: campos.resumo || null,
      conteudo: campos.conteudo,
      autor: campos.autor || null,
      categoriaId: campos.categoriaId || null,
      status: campos.status,
      publicadaEm,
      imagemArquivoId,
      imagemDescricao: campos.imagemDescricao || null,
      creditoImagem: campos.creditoImagem || null,
    },
  };
}

/** Mensagem para cada erro de gravação, no campo certo. */
export const ERROS_DE_GRAVACAO = {
  'slug-em-uso': { campo: 'slug', mensagem: 'Já existe uma notícia com esse endereço. Mude o endereço ou o título.' },
  'categoria-inexistente': { campo: 'categoriaId', mensagem: 'Essa categoria não existe mais. Escolha outra.' },
  'imagem-inexistente': { campo: 'imagem', mensagem: 'A imagem não foi encontrada. Envie de novo.' },
  'descricao-da-imagem': { campo: 'imagemDescricao', mensagem: 'Descreva a imagem para quem não enxerga.' },
  'nao-encontrada': { campo: 'titulo', mensagem: 'Esta notícia não existe mais (pode ter sido excluída).' },
} as const;
