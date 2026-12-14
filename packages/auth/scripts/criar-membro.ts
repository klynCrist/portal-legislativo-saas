/**
 * Conta de teste vinculada a um órgão, para usar o Painel do Órgão no desenvolvimento.
 * Lê {PREFIXO}_EMAIL, _NOME, _SENHA, _ORGAO (slug) e _PAPEL do ambiente (veja
 * .env.example). O prefixo vem do primeiro argumento: MEMBRO (padrão, `npm run
 * auth:membro`) ou ADMIN (`npm run auth:admin`). Em produção, o acesso de servidores é
 * só por convite.
 */
import { obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { criarAuth } from '../src/config';
import { criarMembro } from '../src/membros';

if (process.env.NODE_ENV === 'production') {
  console.error('Em produção, servidores entram só por convite do Super Admin.');
  process.exit(1);
}

const prefixo = (process.argv[2] ?? 'MEMBRO').toUpperCase();
if (prefixo !== 'MEMBRO' && prefixo !== 'ADMIN') {
  console.error('Use MEMBRO ou ADMIN como argumento.');
  process.exit(1);
}
const ler = (campo: string) => process.env[`${prefixo}_${campo}`];
const email = ler('EMAIL');
const nome = ler('NOME');
const senha = ler('SENHA');
const slug = ler('ORGAO') ?? 'camara-teste';
const papel = ler('PAPEL') ?? (prefixo === 'ADMIN' ? 'admin' : 'member');
if (!email || !nome || !senha) {
  console.error(`Defina ${prefixo}_EMAIL, ${prefixo}_NOME e ${prefixo}_SENHA (veja packages/auth/.env.example).`);
  process.exit(1);
}
if (papel !== 'member' && papel !== 'admin' && papel !== 'owner') {
  console.error(`${prefixo}_PAPEL deve ser member, admin ou owner.`);
  process.exit(1);
}

const orgao = await obterPrisma().organization.findUnique({ where: { slug }, select: { id: true, name: true } });
if (!orgao) {
  console.error(`Órgão "${slug}" não encontrado. Rode o seed (npm run db:seed) ou use outro slug.`);
  process.exit(1);
}

const usuarioId = await criarMembro(criarAuth(), { email, nome, senha, orgaoId: orgao.id, papel });
// Conta de teste: rodar de novo devolve a conta sem a verificação em duas etapas, para
// quem perdeu o aplicativo (ou ativou num navegador de teste) entrar de novo.
const removidos = await obterPrisma().twoFactor.deleteMany({ where: { userId: usuarioId } });
await obterPrisma().user.update({ where: { id: usuarioId }, data: { twoFactorEnabled: false } });
console.log(`Conta pronta: ${email} (${papel} de ${orgao.name})`);
if (removidos.count > 0) console.log('A verificação em duas etapas desta conta foi desligada.');
if (papel !== 'member') {
  console.log('No primeiro login, o painel pede para ativar a verificação em duas etapas (aplicativo autenticador).');
}
await obterPrisma().$disconnect();
await obterPrismaPlataforma().$disconnect();
