import { randomUUID } from 'node:crypto';
import { obterPrisma, obterPrismaPlataforma } from './cliente';
import { instanteEmUtc } from './fila-de-avisos';

/** Eventos de conta que o Better Auth trata e a auditoria do órgão não vê (CHECK no banco). */
export const EVENTOS_DE_ACESSO = [
  'login',
  'login_recusado',
  'senha_aceita',
  'segundo_fator_recusado',
  'segundo_fator_ativado',
  'segundo_fator_desativado',
  'codigos_de_recuperacao_gerados',
  'cadastro',
  'convite_aceito',
  'convite_recusado',
] as const;
export type EventoDeAcesso = (typeof EVENTOS_DE_ACESSO)[number];

/** Frase de cada evento para a tela do Super Admin. */
export const ROTULO_DO_EVENTO_DE_ACESSO: Record<EventoDeAcesso, string> = {
  login: 'Entrou no painel',
  login_recusado: 'Login recusado (e-mail ou senha não conferem)',
  senha_aceita: 'Senha correta; faltou o código da verificação em duas etapas',
  segundo_fator_recusado: 'Código da verificação em duas etapas recusado',
  segundo_fator_ativado: 'Ativou a verificação em duas etapas',
  segundo_fator_desativado: 'Desativou a verificação em duas etapas',
  codigos_de_recuperacao_gerados: 'Gerou novos códigos de recuperação',
  cadastro: 'Criou a conta pelo convite',
  convite_aceito: 'Aceitou o convite e entrou na equipe',
  convite_recusado: 'Recusou o convite',
};

export interface DadosDoAcesso {
  evento: EventoDeAcesso;
  usuarioId?: string | null;
  email?: string | null;
  orgaoId?: string | null;
  ip?: string | null;
  navegador?: string | null;
}

const limitar = (texto: string | null | undefined, tamanho: number) => (texto ? texto.slice(0, tamanho) : null);

/**
 * Grava um acesso. SQL explícito, sem RETURNING: o papel do painel só insere nesta tabela,
 * não lê. Data em UTC, como o Prisma grava.
 */
export async function registrarAcesso(dados: DadosDoAcesso, agora = new Date()): Promise<void> {
  await obterPrisma().$executeRaw`
    INSERT INTO registro_de_acesso (id, criado_em, evento, usuario_id, email, orgao_id, ip, navegador)
    VALUES (${randomUUID()}, (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC'), ${dados.evento}, ${dados.usuarioId ?? null},
            ${limitar(dados.email?.trim().toLowerCase(), 254)}, ${dados.orgaoId ?? null},
            ${limitar(dados.ip, 64)}, ${limitar(dados.navegador, 300)})`;
}

export const ACESSOS_POR_PAGINA = 50;

/** Acessos mais recentes, com filtro por e-mail (parte dele). Só no Super Admin. */
export async function listarAcessos(filtros: { email?: string | null; pagina?: number }, porPagina = ACESSOS_POR_PAGINA) {
  const paginaAtual = Math.max(1, Math.floor(filtros.pagina ?? 1) || 1);
  const email = filtros.email?.trim().toLowerCase().slice(0, 254);
  const where = email ? { email: { contains: email } } : {};
  const plataforma = obterPrismaPlataforma();
  const total = await plataforma.registroDeAcesso.count({ where });
  const itens = await plataforma.registroDeAcesso.findMany({
    where,
    orderBy: { criadoEm: 'desc' },
    skip: (paginaAtual - 1) * porPagina,
    take: porPagina,
  });
  // Nome do órgão dos convites, para a tela.
  const orgaos = await plataforma.organization.findMany({
    where: { id: { in: [...new Set(itens.map((item) => item.orgaoId).filter((id) => id !== null))] } },
    select: { id: true, name: true },
  });
  const nomeDoOrgao = new Map(orgaos.map((orgao) => [orgao.id, orgao.name]));
  return {
    itens: itens.map((item) => ({ ...item, orgaoNome: item.orgaoId ? (nomeDoOrgao.get(item.orgaoId) ?? null) : null })),
    total,
    pagina: paginaAtual,
    totalDePaginas: Math.max(1, Math.ceil(total / porPagina)),
  };
}
