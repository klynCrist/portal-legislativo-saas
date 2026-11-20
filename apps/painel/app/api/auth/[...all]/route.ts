import { obterAuth } from '@portal/auth';

// Rotas do Better Auth (/api/auth/*). A instância nasce no primeiro uso, não no build.
export function GET(request: Request) {
  return obterAuth().handler(request);
}

export function POST(request: Request) {
  return obterAuth().handler(request);
}
