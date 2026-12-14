import { enderecoDoArquivo } from '@portal/arquivos';
import {
  acessoBloqueado,
  comOrgao,
  encontrarOrgaoIdPorHost,
  MODULOS_NATIVOS,
  type ModulosDoOrgao,
  modulosDoContrato,
  RESUMO_DA_IMAGEM,
  type ResumoDaImagem,
} from '@portal/db';
import { lerMenu, type MenuDoPortal } from '@portal/db/menu';
import { type TemaAcessivel, temaAcessivel } from '@portal/ui';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { type RedeSocial, redesDoOrgao } from './redes';
import { normalizarHost } from './roteamento';

/** Tudo o que a vitrine mostra do órgão: identidade, contatos e tema. */
export interface OrgaoDaVitrine {
  id: string;
  nomeOficial: string;
  cnpj: string;
  municipio: string;
  uf: string;
  brasaoUrl: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  horarioAtendimento: string | null;
  sessoesOrdinarias: string | null;
  textoSobre: string | null;
  redes: RedeSocial[];
  encarregado: { nome: string | null; email: string | null };
  template: string;
  templateVersao: number;
  tema: TemaAcessivel;
  /** Ouvidoria e e-SIC no portal ou em outro sistema (contrato). */
  modulos: ModulosDoOrgao;
  /** Contrato bloqueado ou encerrado (ou suspenso com o prazo vencido): só a página de indisponibilidade. */
  bloqueado: boolean;
  /** Menu do cabeçalho montado no painel (Fase 8b); `null` usa o padrão do template. */
  menu: MenuDoPortal | null;
}

/** O brasão aparece pequeno (cabeçalho, rodapé): a versão de 480 px, quando existe, basta. */
function enderecoDoBrasao(imagem: ResumoDaImagem): string {
  return enderecoDoArquivo(imagem, imagem.variantes.includes(480) ? 480 : undefined);
}

/** Órgão dono do host. Memorizado por requisição: layout e página consultam uma vez só. */
export const resolverOrgao = cache(async (host: string): Promise<OrgaoDaVitrine | null> => {
  const orgaoId = await encontrarOrgaoIdPorHost(host, process.env.DOMINIO_VITRINES);
  if (!orgaoId) return null;

  const [config, contrato] = await comOrgao(orgaoId, async (tx) => [
    await tx.orgaoConfig.findUnique({ where: { orgaoId }, include: { brasaoArquivo: { select: RESUMO_DA_IMAGEM } } }),
    await tx.contrato.findFirst({
      orderBy: { criadoEm: 'desc' },
      select: { status: true, bloqueioEm: true, ouvidoria: true, ouvidoriaLink: true, esic: true, esicLink: true },
    }),
  ]);
  if (!config) return null;

  return {
    id: orgaoId,
    nomeOficial: config.nomeOficial,
    cnpj: config.cnpj,
    municipio: config.municipio,
    uf: config.uf,
    // O brasão enviado pelo Super Admin vale mais que o endereço externo do conteúdo migrado.
    brasaoUrl: config.brasaoArquivo ? enderecoDoBrasao(config.brasaoArquivo) : config.brasaoUrl,
    email: config.email,
    telefone: config.telefone,
    endereco: config.endereco,
    horarioAtendimento: config.horarioAtendimento,
    sessoesOrdinarias: config.sessoesOrdinarias,
    textoSobre: config.textoSobre,
    redes: redesDoOrgao(config.redes),
    encarregado: { nome: config.encarregadoNome, email: config.encarregadoEmail },
    template: config.template,
    templateVersao: config.templateVersao,
    tema: temaAcessivel(config.corPrimaria, config.corDestaque),
    modulos: contrato ? modulosDoContrato(contrato) : MODULOS_NATIVOS,
    bloqueado: acessoBloqueado(contrato),
    menu: lerMenu(config.menu),
  };
});

/** Para as páginas de [host]: o órgão do host ou 404. */
export async function exigirOrgao(params: Promise<{ host: string }>): Promise<OrgaoDaVitrine> {
  const orgao = await resolverOrgao((await params).host);
  // Portal bloqueado também para aqui: o layout mostra a página de indisponível, e o conteúdo
  // da página nem é buscado. Sem isso, o Next desenhava a página mesmo sem o layout mostrá-la,
  // e ela ia escondida nos dados da resposta.
  if (!orgao || orgao.bloqueado) notFound();
  return orgao;
}

/**
 * Para as Server Actions (formulários do cidadão), que não recebem `params`: o órgão
 * do host da requisição, como no proxy. Nunca de um campo do formulário.
 */
export async function orgaoDaRequisicao(): Promise<OrgaoDaVitrine | null> {
  const host = normalizarHost((await headers()).get('host'));
  const orgao = host ? await resolverOrgao(host) : null;
  // Portal bloqueado: os formulários recusam como se o órgão não existisse.
  return orgao && !orgao.bloqueado ? orgao : null;
}
