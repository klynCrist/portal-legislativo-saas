/**
 * Conta de teste vinculada a um órgão, para usar o Painel do Órgão no desenvolvimento.
 * Lê MEMBRO_EMAIL, MEMBRO_NOME, MEMBRO_SENHA, MEMBRO_ORGAO (slug) e MEMBRO_PAPEL do
 * ambiente (veja .env.example). Em produção, o acesso de servidores é só por convite.
 */
import { obterPrisma } from '@portal/db';
import { criarAuth } from '../src/config';
import { criarMembro } from '../src/membros';

if (process.env.NODE_ENV === 'production') {
  console.error('Em produção, servidores entram só por convite do Super Admin.');
  process.exit(1);
}

const { MEMBRO_EMAIL, MEMBRO_NOME, MEMBRO_SENHA, MEMBRO_ORGAO = 'camara-teste', MEMBRO_PAPEL = 'member' } = process.env;
if (!MEMBRO_EMAIL || !MEMBRO_NOME || !MEMBRO_SENHA) {
  console.error('Defina MEMBRO_EMAIL, MEMBRO_NOME e MEMBRO_SENHA (veja packages/auth/.env.example).');
  process.exit(1);
}
if (MEMBRO_PAPEL !== 'member' && MEMBRO_PAPEL !== 'admin' && MEMBRO_PAPEL !== 'owner') {
  console.error('MEMBRO_PAPEL deve ser member, admin ou owner.');
  process.exit(1);
}

const orgao = await obterPrisma().organization.findUnique({ where: { slug: MEMBRO_ORGAO }, select: { id: true, name: true } });
if (!orgao) {
  console.error(`Órgão "${MEMBRO_ORGAO}" não encontrado. Rode o seed (npm run db:seed) ou use outro slug.`);
  process.exit(1);
}

await criarMembro(criarAuth(), {
  email: MEMBRO_EMAIL,
  nome: MEMBRO_NOME,
  senha: MEMBRO_SENHA,
  orgaoId: orgao.id,
  papel: MEMBRO_PAPEL,
});
console.log(`Conta pronta: ${MEMBRO_EMAIL} (${MEMBRO_PAPEL} de ${orgao.name})`);
await obterPrisma().$disconnect();
