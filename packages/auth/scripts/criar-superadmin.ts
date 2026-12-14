/**
 * Cria (ou promove) um super admin da equipe WWS.
 * Lê SUPERADMIN_EMAIL, SUPERADMIN_NOME e SUPERADMIN_SENHA do ambiente (veja .env.example).
 */
import { obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { criarAuth } from '../src/config';
import { criarSuperAdmin } from '../src/superadmin';

const { SUPERADMIN_EMAIL, SUPERADMIN_NOME, SUPERADMIN_SENHA } = process.env;

if (!SUPERADMIN_EMAIL || !SUPERADMIN_NOME || !SUPERADMIN_SENHA) {
  console.error('Defina SUPERADMIN_EMAIL, SUPERADMIN_NOME e SUPERADMIN_SENHA (veja packages/auth/.env.example).');
  process.exit(1);
}

await criarSuperAdmin(criarAuth(), {
  email: SUPERADMIN_EMAIL,
  nome: SUPERADMIN_NOME,
  senha: SUPERADMIN_SENHA,
});
console.log(`Super admin pronto: ${SUPERADMIN_EMAIL}`);
await obterPrisma().$disconnect();
await obterPrismaPlataforma().$disconnect();
