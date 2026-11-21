export { APIError } from 'better-auth/api';
export {
  type Auth,
  criarAuth,
  DIAS_DISPOSITIVO_CONFIAVEL,
  obterAuth,
  PAPEL_SUPER_ADMIN,
  type Sessao,
} from './config';
export { criarMembro, type DadosDoMembro } from './membros';
export { criarSuperAdmin, type DadosDoSuperAdmin } from './superadmin';
