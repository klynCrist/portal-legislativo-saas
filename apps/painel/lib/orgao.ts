import 'server-only';
import { enderecoDoArquivo } from '@portal/arquivos';
import {
  comOrgao,
  encontrarOrgaoIdPorHost,
  type ModuloDoOrgao,
  modulosDoOrgao,
  type NomeDoModulo,
  obterPrisma,
  RESUMO_DA_IMAGEM,
  type ResumoDaImagem,
  temRegistrosNoPortal,
} from '@portal/db';
import { cache } from 'react';
import { enderecoNaVitrine } from './requisicao';

/** O que o painel mostra do órgão no topo (white-label), mais o que as telas precisam. */
export interface MarcaDoOrgao {
  id: string;
  nomeOficial: string;
  brasaoUrl: string | null;
  /** Endereço padrão da vitrine ({slug}.<vitrines>). */
  slug: string;
  /** Define o fuso das datas (agendar publicação, histórico). */
  uf: string;
}

/**
 * Endereço do brasão para o painel. O enviado pelo Super Admin é público e já está na
 * vitrine (que serve os arquivos sem sessão): o painel aponta para lá, e assim o brasão
 * aparece também onde não há sessão (convite, login) e para o Super Admin, que não é
 * membro do órgão. Sem ele, o endereço externo do conteúdo migrado.
 */
export function enderecoDoBrasaoNoPainel(
  slug: string,
  config: { brasaoUrl: string | null; brasaoArquivo: ResumoDaImagem | null },
): string | null {
  if (config.brasaoArquivo) {
    const largura = config.brasaoArquivo.variantes.includes(480) ? 480 : undefined;
    return enderecoNaVitrine(slug, enderecoDoArquivo(config.brasaoArquivo, largura)) ?? config.brasaoUrl;
  }
  return config.brasaoUrl;
}

export const obterMarcaDoOrgao = cache(async (orgaoId: string): Promise<MarcaDoOrgao | null> => {
  const [config, organizacao] = await Promise.all([
    comOrgao(orgaoId, (tx) =>
      tx.orgaoConfig.findUnique({
        where: { orgaoId },
        select: { nomeOficial: true, brasaoUrl: true, uf: true, brasaoArquivo: { select: RESUMO_DA_IMAGEM } },
      }),
    ),
    obterPrisma().organization.findUnique({ where: { id: orgaoId }, select: { slug: true } }),
  ]);
  if (!config || !organizacao) return null;
  return {
    id: orgaoId,
    nomeOficial: config.nomeOficial,
    uf: config.uf,
    slug: organizacao.slug,
    brasaoUrl: enderecoDoBrasaoNoPainel(organizacao.slug, config),
  };
});

export interface ModuloNoPainel extends ModuloDoOrgao {
  /**
   * Se a caixa aparece no painel: com o módulo no portal, sempre; em outro sistema, só
   * enquanto houver registros recebidos pelo portal (eles ainda precisam de resposta).
   */
  mostrar: boolean;
}

/** Ouvidoria e e-SIC do contrato do órgão, para o menu, o início e as caixas. */
export const obterModulosNoPainel = cache(async (orgaoId: string): Promise<Record<NomeDoModulo, ModuloNoPainel>> => {
  const modulos = await modulosDoOrgao(orgaoId);
  const noPainel = async (nome: NomeDoModulo): Promise<ModuloNoPainel> => ({
    ...modulos[nome],
    mostrar: modulos[nome].modo === 'NATIVO' || (await temRegistrosNoPortal(orgaoId, nome)),
  });
  const [ouvidoria, esic] = await Promise.all([noPainel('ouvidoria'), noPainel('esic')]);
  return { ouvidoria, esic };
});

/** Órgão de onde o servidor veio (`/login?dominio=`), só se o domínio estiver cadastrado. */
export async function marcaDoDominio(dominio: string | undefined): Promise<MarcaDoOrgao | null> {
  if (!dominio || dominio.length > 253) return null;
  const orgaoId = await encontrarOrgaoIdPorHost(
    dominio.trim().toLowerCase(),
    process.env.DOMINIO_VITRINES,
  );
  return orgaoId ? obterMarcaDoOrgao(orgaoId) : null;
}

// O rótulo do papel fica em @portal/db/rotulos: o registro do convite aceito usa o mesmo.
export { rotuloDoPapel } from '@portal/db/rotulos';

/** O histórico (auditoria) do órgão é para quem administra: responsável e administradores. */
export function podeVerHistorico(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/**
 * Contatos, atendimento, redes, texto "Sobre" e encarregado de dados (LGPD) são
 * configuração do órgão: também só para responsável e administradores.
 */
export function podeEditarDadosDoOrgao(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/**
 * Ouvidoria: manifestações têm dados pessoais e denúncias. Por enquanto, responsável e
 * administradores; o papel de ouvidor (§8 do plano) entra quando os papéis do órgão crescerem.
 */
export function podeAtenderOuvidoria(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/**
 * e-SIC: pedidos identificados (nome e e-mail) e decisão de recurso, que cabe à
 * autoridade superior (LAI, art. 15). Responsável e administradores, como a Ouvidoria.
 */
export function podeAtenderEsic(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/**
 * Solicitações do titular (LGPD): pedem dados pessoais e, às vezes, a confirmação de
 * identidade. Responsável e administradores, até existir o papel de encarregado.
 */
export function podeAtenderLgpd(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/** Construtor da página inicial: toda a equipe do órgão monta e salva o rascunho. */
export function podeEditarPagina(papel: string): boolean {
  return papel === 'owner' || papel === 'admin' || papel === 'member';
}

/**
 * Publicar a página inicial (a vitrine muda na hora) é para responsável e
 * administradores, que entram com verificação em duas etapas (decisão da Fase 6b).
 */
export function podePublicarPagina(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/**
 * Menu do portal (Fase 8b): muda o cabeçalho da vitrine na hora, como publicar uma página;
 * responsável e administradores.
 */
export function podeEditarMenu(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}

/** Faixa da suspensão do contrato e o "Estou ciente": responsável e administradores (decisão do usuário, Fase 7a). */
export function podeVerAvisosDoContrato(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}
