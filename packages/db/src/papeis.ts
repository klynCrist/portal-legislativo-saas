import type { Client } from 'pg';

export interface SenhasDosPapeis {
  owner: string;
  app: string;
  plataforma: string;
  vitrine: string;
}

/**
 * Cria (ou atualiza) os papéis do banco e entrega o banco ao dono. Roda como
 * superusuário; pode ser repetido sem efeito colateral (o banco local roda a
 * cada partida, então um papel novo aparece sozinho).
 *
 * - `portal_owner`: dono das tabelas; só as migrations usam.
 * - `portal_app`: painel do órgão; sujeito ao RLS.
 * - `portal_plataforma`: Super Admin; ignora o RLS (BYPASSRLS).
 * - `portal_vitrine`: vitrine pública; sujeito ao RLS e só lê o que ela mostra.
 *   Se a vitrine for comprometida, ninguém consegue alterar o portal dos órgãos.
 */
export async function criarPapeis(
  cliente: Client,
  banco: string,
  senhas: SenhasDosPapeis,
  opcoes: { permitirCriarBanco?: boolean } = {},
): Promise<void> {
  const papeis = [
    {
      nome: 'portal_owner',
      senha: senhas.owner,
      // CREATEDB só em desenvolvimento: o `prisma migrate dev` cria um banco-sombra.
      atributos: opcoes.permitirCriarBanco ? 'CREATEDB NOBYPASSRLS' : 'NOCREATEDB NOBYPASSRLS',
    },
    { nome: 'portal_app', senha: senhas.app, atributos: 'NOCREATEDB NOBYPASSRLS' },
    { nome: 'portal_plataforma', senha: senhas.plataforma, atributos: 'NOCREATEDB BYPASSRLS' },
    { nome: 'portal_vitrine', senha: senhas.vitrine, atributos: 'NOCREATEDB NOBYPASSRLS' },
  ];

  for (const papel of papeis) {
    const existe = await cliente.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [papel.nome]);
    const verbo = existe.rowCount ? 'ALTER' : 'CREATE';
    await cliente.query(
      `${verbo} ROLE ${papel.nome} LOGIN ${papel.atributos} PASSWORD ${cliente.escapeLiteral(papel.senha)}`,
    );
  }

  // A vitrine é pública: nenhuma consulta dela segura uma conexão por mais que isto, nem
  // fora de `comOrgao` (que põe um teto menor em cada transação).
  await cliente.query(`ALTER ROLE portal_vitrine SET statement_timeout = '5s'`);

  const bancoId = cliente.escapeIdentifier(banco);
  await cliente.query(`ALTER DATABASE ${bancoId} OWNER TO portal_owner`);
  await cliente.query(`GRANT CONNECT ON DATABASE ${bancoId} TO portal_app, portal_plataforma, portal_vitrine`);
}
