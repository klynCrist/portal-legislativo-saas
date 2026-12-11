# syntax=docker/dockerfile:1.7
# Imagem de produção da vitrine. Contexto do build: a raiz do monorepo.
#   docker build -f apps/site/Dockerfile -t portal-site .

FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# Só os manifestos: o `npm ci` fica em cache enquanto as dependências não mudarem.
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/painel/package.json apps/painel/
COPY apps/site/package.json apps/site/
COPY packages/arquivos/package.json packages/arquivos/
COPY packages/auth/package.json packages/auth/
COPY packages/blocos/package.json packages/blocos/
COPY packages/db/package.json packages/db/
COPY packages/ui/package.json packages/ui/
# Sem scripts: o postinstall (prisma generate) precisa do schema, que só chega no builder.
RUN npm ci --ignore-scripts

FROM base AS builder
# Tudo o que o npm ci instalou, inclusive o node_modules de cada workspace: o lock deixa
# o better-auth em packages/auth/node_modules, e só a pasta da raiz não basta.
COPY --from=deps /repo ./
COPY . .
RUN npm run db:generate && npm run build -w @portal/site

FROM base AS runner
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs \
  && mkdir -p /dados/arquivos && chown nextjs:nodejs /dados/arquivos
# Arquivos enviados pelo painel: monte aqui o mesmo volume, de preferência só leitura (:ro).
ENV ARQUIVOS_DIR=/dados/arquivos
WORKDIR /app
# O standalone espelha o monorepo (outputFileTracingRoot = raiz).
COPY --from=builder --chown=nextjs:nodejs /repo/apps/site/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/site/.next/static ./apps/site/.next/static
USER nextjs
EXPOSE 3001
CMD ["node", "apps/site/server.js"]
