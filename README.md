# Portal Legislativo SaaS

Plataforma multi-tenant de portais institucionais para Câmaras Municipais, em
três camadas:

- **Super Admin** (`app.<plataforma>/super-admin`): a equipe WWS implanta órgãos,
  contratos, módulos e domínios.
- **Painel do Órgão** (`app.<plataforma>`): os servidores da Câmara editam o
  portal e respondem a Ouvidoria e o e-SIC.
- **Vitrine Pública** (`{slug}.<vitrines>` ou domínio próprio): o cidadão
  consulta e abre protocolos, sem login.

`<plataforma>` e `<vitrines>` são marcadores: os domínios ainda não foram
registrados.

Plano, decisões e roteiro: [`docs/saas-multi-tenant.md`](docs/saas-multi-tenant.md).

## Estrutura

```
apps/
  painel/    Painel do Órgão e Super Admin
  site/      Vitrine Pública: o órgão vem do domínio da requisição
packages/
  db/        Prisma, migrations, RLS por órgão, PostgreSQL embutido (dev e testes)
  auth/      Better Auth (organization, admin, twoFactor); só o painel usa
  blocos/    blocos dos templates e páginas padrão (construtor e vitrine)
  arquivos/  armazenamento dos arquivos enviados (fotos e PDFs)
  ui/        componentes compartilhados (acessibilidade, tema)
```

Stack: Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind CSS 4,
PostgreSQL 17 + Prisma 7, Better Auth, TypeScript estrito, Biome, Vitest,
npm workspaces.

## Rodando localmente

Pré-requisito: Node 20.9+. Não precisa de Docker nem de PostgreSQL instalado: o
banco de desenvolvimento é um PostgreSQL embutido (pacote `embedded-postgres`),
com os dados em `packages/db/.postgres`.

```bash
npm install
cp packages/db/.env.example packages/db/.env
cp packages/auth/.env.example packages/auth/.env
cp apps/painel/.env.example apps/painel/.env
cp apps/site/.env.example apps/site/.env
```

Num terminal, deixe o banco rodando (Ctrl+C desliga):

```bash
npm run db:local
```

Em outro terminal, na primeira vez: migrations, as Câmaras de teste, o super
admin de desenvolvimento e uma conta de editora da Câmara de Teste (e-mails e
senhas em `packages/auth/.env.example`):

```bash
npm run db:migrate
npm run db:seed
npm run auth:superadmin
npm run auth:membro
npm run auth:admin
```

O banco local cria ou atualiza os papéis do PostgreSQL toda vez que sobe. Depois
de atualizar o repositório, rode `npm run db:migrate` de novo.

E então:

```bash
npm run dev
```

- **Painel:** <http://localhost:3000>. Entre com o super admin, implante um órgão
  em "Implantar órgão" e copie o link do convite na página do órgão. Abra o link
  (de preferência em outra janela anônima) para criar a senha do administrador da
  Câmara: ele entra direto no painel do órgão.
- **Painel do Órgão:** entre com a conta de editora (`npm run auth:membro`) para
  cadastrar e publicar notícias (com foto), agenda, documentos legislativos,
  transparência (com PDF), vereadores (com foto), Mesa Diretora e comissões da
  Câmara de Teste; a publicação aparece na vitrine na hora. Fotos e PDFs ficam em
  `.arquivos/`, na raiz do projeto (`ARQUIVOS_DIR` nos `.env` dos dois apps).
  Responsável e administradores veem também o histórico (auditoria), os dados do
  órgão (contatos, redes, texto "Sobre" e encarregado de dados), a Ouvidoria, o e-SIC e
  a LGPD: para isso, entre com a conta de administradora (`npm run auth:admin`). O
  primeiro login pede para ativar a verificação em duas etapas; se perder o aplicativo,
  rode o comando de novo, que ele desliga o 2FA dessa conta.
- **Página inicial (construtor):** em "Página inicial", no painel do órgão, a equipe monta a
  página inicial com os blocos do template e vê a prévia na própria vitrine (a vitrine
  precisa estar rodando, com `URL_DA_VITRINE` no `.env` do painel e `PAINEL_URL` no da
  vitrine). O rascunho é salvo sozinho; publicar é com a conta de administradora
  (`npm run auth:admin`), que também vê e restaura as versões publicadas. Os blocos incluem
  vídeo do YouTube (carrega só depois do clique), mapa do Google Maps (pelo endereço, também só depois do clique) e
  destaques com imagem, enviada ali mesmo ou escolhida entre as já enviadas.
- **Ouvidoria:** na vitrine, <http://camara-teste.localhost:3001/ouvidoria> recebe a
  manifestação e mostra o protocolo e a chave de consulta (uma vez só); a consulta fica
  em `/ouvidoria/consulta`. No painel, responsável e administradores atendem em
  "Ouvidoria". O anti-robô (Turnstile) liga com `TURNSTILE_SITE_KEY` e
  `TURNSTILE_SECRET_KEY` no `.env` da vitrine.
- **e-SIC:** o mesmo caminho em <http://camara-teste.localhost:3001/e-sic> (pedido de
  informação, com protocolo e chave). Em `/e-sic/consulta` o cidadão lê a resposta e
  recorre; em `/e-sic/relatorio` fica o relatório público por ano. No painel,
  responsável e administradores respondem, prorrogam e decidem o recurso em "e-SIC".
- **Solicitações sobre dados pessoais (LGPD):** na vitrine,
  <http://camara-teste.localhost:3001/privacidade/solicitacao> (também no rodapé) recebe o
  pedido do titular com protocolo e chave; a consulta fica em
  `/privacidade/solicitacao/consulta`. No painel, responsável e administradores respondem
  em "LGPD", com PDF opcional.
- **Avisos por e-mail:** com `ENVIAR_AVISOS=sim` no `.env` do painel, ele envia a fila a
  cada minuto (confirmação com a chave e avisos ao cidadão; nova manifestação, novo
  pedido e alerta de prazos a quem atende). Sem `SMTP_URL`, cada e-mail vira um arquivo
  `.eml` em `.emails/`, na raiz do projeto, para abrir no programa de e-mail.
- **Ouvidoria e e-SIC em outro sistema:** no Super Admin, na página do órgão, o cartão
  "Ouvidoria e e-SIC" troca cada módulo para um link externo (ex.: Fala.BR).
- **Identidade e tema:** no Super Admin, na página do órgão, o cartão "Identidade e tema"
  envia o brasão e troca as cores primária e de destaque, com a prévia e as razões de
  contraste ao lado.
- **Verificação em duas etapas:** é obrigatória para o super admin e para os
  administradores de órgão. No primeiro login, o painel pede para ativar: leia o
  QR code com um aplicativo autenticador (Google Authenticator, Microsoft
  Authenticator, Authy…) e guarde os códigos de recuperação.
- **Vitrines de teste:** <http://camara-teste.localhost:3001> e
  <http://camara-exemplo.localhost:3001>, cada uma com cores, textos e contatos
  próprios (do seed). Qualquer `*.localhost` aponta para a sua máquina; um slug sem
  órgão cadastrado dá 404.
- **Redirecionamento para o painel:** <http://camara-teste.localhost:3001/admin>
  abre o login com o nome da Câmara.

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Painel (porta 3000) e vitrine (porta 3001) juntos |
| `npm run dev:painel` / `npm run dev:site` | Um app só |
| `npm run build` | Build de produção dos dois apps (standalone) |
| `npm run typecheck` | `tsc --noEmit` em todos os workspaces |
| `npm run lint` | Biome (só lint) |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:integration` | Testes com PostgreSQL real e descartável (RLS, isolamento entre órgãos) |
| `npm run test:acessibilidade` | Axe (WCAG 2.2, A e AA) nas páginas da vitrine, com banco descartável e o seed. Antes: `npm run build -w @portal/site` e, na primeira vez, `npx playwright install chromium` |
| `npm run db:local` | PostgreSQL embutido de desenvolvimento (porta 54329) |
| `npm run db:migrate` | Aplica as migrations |
| `npm run db:seed` | Cria as duas Câmaras de teste (pode repetir) |
| `npm run db:generate` | Gera o Prisma Client (o `npm install` já faz) |
| `npm run auth:schema` | Regera as tabelas do Better Auth no schema do Prisma |
| `npm run auth:superadmin` | Cria ou promove um super admin (dados no `packages/auth/.env`) |
| `npm run auth:membro` | Conta de teste vinculada a um órgão do seed (só desenvolvimento) |
| `npm run auth:admin` | Administradora de teste do mesmo órgão; rodar de novo desliga o 2FA dela (só desenvolvimento) |

## Docker

Uma imagem por app, buildada a partir da raiz do monorepo:

```bash
docker build -f apps/painel/Dockerfile -t portal-painel .
docker build -f apps/site/Dockerfile -t portal-site .
```

O CI builda as duas imagens e confere que a vitrine sobe.

As duas imagens usam a pasta `/dados/arquivos` (`ARQUIVOS_DIR`) para as imagens e os
PDFs enviados pelo painel: monte nela o mesmo volume nos dois containers (na vitrine,
de preferência só leitura, `:ro`), com dono uid 1001. O painel aceita envios de até
22 MB: o proxy da frente precisa aceitar o mesmo (nginx: `client_max_body_size 22m`).

## Convenções

- **Antes de codar**, leia o `AGENTS.md`: esta versão do Next tem mudanças que
  quebram convenções antigas; os guias ficam em `node_modules/next/dist/docs/`.
- **O órgão nunca vem do cliente.** Na vitrine, vem do host; no painel, da sessão.
- **Dados de órgão só dentro de `comOrgao`.** O RLS do Postgres esconde as linhas
  de outros órgãos (detalhes no `AGENTS.md`).
- **A vitrine não tem login nem sessão.** Qualquer coisa de gestão fica no painel.
