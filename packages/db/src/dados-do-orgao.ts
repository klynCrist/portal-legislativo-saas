/**
 * Dados do órgão que o próprio órgão mantém pelo painel: contatos, atendimento, redes
 * oficiais, texto da página "Sobre" e encarregado de dados (LGPD). Identidade e tema
 * (nome oficial, CNPJ, brasão, cores) ficam com o Super Admin: o papel do painel só
 * tem permissão de alterar estas colunas (migration `cadastros_vereadores_mesa_comissoes`).
 */
import { type AutorDaAlteracao, diferencas, registrarAuditoria, textoRicoLimpo } from './auditoria';
import { Prisma } from './generated/prisma/client';
import type { Resultado } from './gravacao';
import { comOrgao } from './orgao';

/** Redes que a vitrine mostra, nesta ordem. */
export const REDES_OFICIAIS = ['facebook', 'instagram', 'youtube', 'x'] as const;
export type RedeOficial = (typeof REDES_OFICIAIS)[number];
export type RedesDoOrgao = Partial<Record<RedeOficial, string>>;

export interface DadosDeContatoDoOrgao {
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  horarioAtendimento: string | null;
  /** Ex.: "Terças-feiras, às 9h". */
  sessoesOrdinarias: string | null;
  /** Página "Sobre"; parágrafos separados por linha em branco. */
  textoSobre: string | null;
  /** Só as preenchidas (endereços https); sem nenhuma, `null`. */
  redes: RedesDoOrgao | null;
  encarregadoNome: string | null;
  encarregadoEmail: string | null;
}

const CAMPOS_DE_CONTATO = {
  email: true,
  telefone: true,
  endereco: true,
  horarioAtendimento: true,
  sessoesOrdinarias: true,
  textoSobre: true,
  redes: true,
  encarregadoNome: true,
  encarregadoEmail: true,
} as const;

/** Nome de cada campo na frase do histórico. */
const NOME_DO_CAMPO: Record<keyof DadosDeContatoDoOrgao, string> = {
  email: 'e-mail',
  telefone: 'telefone',
  endereco: 'endereço',
  horarioAtendimento: 'horário de atendimento',
  sessoesOrdinarias: 'sessões ordinárias',
  textoSobre: 'texto da página Sobre',
  redes: 'redes oficiais',
  encarregadoNome: 'encarregado de dados',
  encarregadoEmail: 'e-mail do encarregado',
};

/**
 * As redes guardadas, só as conhecidas e na ordem fixa. O `jsonb` do Postgres devolve
 * as chaves noutra ordem: sem isto, salvar sem mudar nada pareceria uma alteração.
 */
export function redesEmOrdem(valor: unknown): RedesDoOrgao | null {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null;
  const registro = valor as Record<string, unknown>;
  const redes: RedesDoOrgao = {};
  for (const rede of REDES_OFICIAIS) {
    const endereco = registro[rede];
    if (typeof endereco === 'string' && endereco) redes[rede] = endereco;
  }
  return Object.keys(redes).length > 0 ? redes : null;
}

/** O que o formulário do painel mostra: os dados editáveis e a identidade, só para conferência. */
export async function obterDadosDoOrgao(orgaoId: string) {
  const config = await comOrgao(orgaoId, (tx) =>
    tx.orgaoConfig.findUnique({
      where: { orgaoId },
      select: { nomeOficial: true, cnpj: true, municipio: true, uf: true, ...CAMPOS_DE_CONTATO },
    }),
  );
  return config ? { ...config, redes: redesEmOrdem(config.redes) } : null;
}

export async function atualizarDadosDoOrgao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  entrada: DadosDeContatoDoOrgao,
): Promise<Resultado<'nao-encontrado'>> {
  // O "Sobre" é texto rico: grava o HTML limpo (o painel já manda limpo; o banco garante).
  const dados = { ...entrada, textoSobre: textoRicoLimpo(entrada.textoSobre) };
  return comOrgao(orgaoId, async (tx): Promise<Resultado<'nao-encontrado'>> => {
    const atual = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: CAMPOS_DE_CONTATO });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    const redes = redesEmOrdem(dados.redes);
    const mudancas = diferencas(
      { ...atual, redes: redesEmOrdem(atual.redes), textoSobre: textoRicoLimpo(atual.textoSobre) },
      { ...dados, redes },
    );
    if (!mudancas) return { ok: true, id: orgaoId };

    // Coluna JSON vazia é o NULL do banco (`DbNull`), não o valor JSON `null`.
    await tx.orgaoConfig.update({ where: { orgaoId }, data: { ...dados, redes: redes ?? Prisma.DbNull } });
    const campos = Object.keys(mudancas.depois).map((campo) => NOME_DO_CAMPO[campo as keyof DadosDeContatoDoOrgao] ?? campo);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'orgao_config.alterado',
      entidade: 'orgao_config',
      entidadeId: orgaoId,
      resumo: `Alterou os dados do órgão: ${campos.join(', ')}`,
      ...mudancas,
    });
    return { ok: true, id: orgaoId };
  });
}
