// Ponto de entrada só para o CLI do Better Auth (`npm run auth:schema`), que procura um export `auth`.
import { criarAuth } from './config';

export const auth = criarAuth();
