import { adminClient, organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/**
 * Cliente do Better Auth para componentes do navegador. Login e cadastro passam
 * por /api/auth, onde vale o limite de tentativas; chamadas `auth.api.*` feitas
 * no servidor não têm esse limite.
 */
export const authClient = createAuthClient({
  plugins: [organizationClient(), adminClient(), twoFactorClient()],
});
