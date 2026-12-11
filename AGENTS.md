<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Monorepo

- `apps/painel` (`app.<plataforma>`): duas áreas no mesmo app.
  - **Painel do Órgão:** construtor, CRUDs, Ouvidoria e e-SIC. O órgão ativo vem
    da **sessão** (Better Auth Organizations).
  - **Super Admin** (`/super-admin`): só `SUPER_ADMIN`. Conferir o papel em toda
    página e Server Action, não só no proxy.
- `apps/site`: vitrine pública (`{slug}.<vitrines>` e domínios dos órgãos).
  **Sem login nem sessão.** O órgão vem do **host** da requisição (`proxy.ts`
  reescreve para `/[host]/...`); `/admin` e `/login` redirecionam (307) para o
  painel.
- `<plataforma>` e `<vitrines>` são marcadores: nenhum domínio foi registrado
  ainda. Nunca fixe domínio no código; use variáveis de ambiente (ex.: `PAINEL_URL`).
- `packages/ui`: componentes e funções puras compartilhadas (acessibilidade, tema,
  fuso, slugs). `@portal/ui/texto-rico` (com o htmlparser2) só no servidor;
  `@portal/ui/texto-do-editor` não tem dependências (navegador e scripts). Fora do Next
  (seed, scripts com tsx), não importe valores do índice de `@portal/ui`: ele traz
  componentes React, e o tsx não compila esse JSX.
- `packages/arquivos`: armazenamento dos arquivos enviados (interface + disco), tipos
  aceitos e endereços. `@portal/arquivos/imagens` (com o `sharp`) só no painel. O build de
  produção não leva sozinho as bibliotecas nativas do `sharp`: o `outputFileTracingIncludes`
  do painel inclui `node_modules/@img/**`.
- `packages/blocos`: blocos de cada template (tipo, propriedades conferidas por zod,
  padrões) e as páginas padrão, no formato de dados do Puck. Sem React: o desenho fica
  no template da vitrine.
- **Pacote novo em `packages/`:** acrescente o `COPY packages/<nome>/package.json` nos
  dois Dockerfiles (`apps/*/Dockerfile`), senão o `npm ci` da imagem quebra no CI.
- **Ambiente de teste na VM** (`deploy/vm/`, passo a passo no `LEIA-ME.md`): compose com
  banco, painel, vitrine e túnel da Cloudflare; as imagens são montadas na VM. `npm run
  vm:pacote` gera o pacote com o código de agora, um dump do banco local, os arquivos
  enviados e o `.env` (dados pessoais e senhas: nunca no Git). Pasta local com dados entra
  no `.gitignore` e no `.dockerignore`: o build das imagens copia a raiz inteira.
- A documentação do Next fica em `node_modules/next/dist/docs/` na raiz (o npm
  workspaces instala as dependências na raiz).
- Plano e decisões: `docs/saas-multi-tenant.md`.

## Autenticação e acesso (`packages/auth`, `apps/painel/lib/sessao.ts`)

- **Toda página e toda Server Action do painel chama a checagem**: `exigirSessao`,
  `exigirOrgaoAtivo` (confere o vínculo no banco) ou `exigirSuperAdmin` (404 para
  quem não é). Layout não basta: ele não roda de novo a cada navegação. Páginas
  do Super Admin usam `generateMetadata` com a mesma checagem, senão o título
  vaza no 404.
- **Verificação em duas etapas obrigatória** para super admin e para quem é
  admin/owner em qualquer órgão: `exigirOrgaoAtivo` e `exigirSuperAdmin` mandam
  para `/conta/seguranca?obrigatorio=1` quem ainda não ativou. Só a área `/conta`
  usa `exigirSessao` puro (é onde o 2FA é ativado).
- **Login e cadastro no navegador, com `authClient`** (`@portal/auth/cliente`): só
  as rotas `/api/auth` têm limite de tentativas. `auth.api.*` no servidor fica
  para o resto (sair, trocar de órgão).
- **`await headers()` antes de `obterAuth()`**: é o `headers()` que torna a página
  dinâmica; sem isso, o build tenta pré-renderizar e exige banco e segredo.
- **Cadastro só por convite** (hook em `databaseHooks.user.create`). Convites do
  Super Admin são gravados com `criarConvite`; o aceite passa pelo Better Auth.
- O proxy do painel importa só `@portal/auth/cookies`, nunca o pacote inteiro.
- **Histórico (auditoria) do órgão:** só responsável e administradores
  (`podeVerHistorico`), com a checagem também no `generateMetadata`.
- **Construtor da página inicial:** toda a equipe edita o rascunho (`podeEditarPagina`);
  só responsável e administradores publicam (`podePublicarPagina`), conferido também na
  action `publicar`.
- **Ouvidoria, e-SIC e LGPD no painel:** só responsável e administradores
  (`podeAtenderOuvidoria`, `podeAtenderEsic`, `podeAtenderLgpd`), na página, no
  `generateMetadata` e em toda action (manifestação, pedido e solicitação têm dados
  pessoais).
- **Dados do órgão** (contatos, redes, texto "Sobre", encarregado): também só
  responsável e administradores (`podeEditarDadosDoOrgao`), na página, no
  `generateMetadata` e na action. No banco, o `portal_app` só tem UPDATE nessas
  colunas de `orgao_config`: coluna nova editável pelo painel precisa de
  `GRANT UPDATE (coluna)`. Identidade e tema ficam com o Super Admin.
- **Identidade e tema** (Super Admin, `alterarIdentidade`): o brasão enviado
  (`brasao_arquivo_id`) vale mais que o `brasaoUrl` cadastrado antes, e
  `atualizarIdentidadeDoOrgao` confere que é imagem do mesmo órgão e registra no
  histórico. O endereço do brasão sai sempre da vitrine, também no painel
  (`enderecoDoBrasaoNoPainel`). As razões de contraste da tela vêm de `resumoDoTema`, com as
  mesmas funções da vitrine (`temaAcessivel`, `primariaForte`).
- **Contas de teste do painel:** `npm run auth:membro` (membro da Câmara de Teste, sem
  2FA) e `npm run auth:admin` (administradora, para as telas de responsável e
  administradores; o primeiro login pede o 2FA, e rodar de novo desliga o 2FA dela).
  Dados no `packages/auth/.env.example`. Não rodam em produção. Antes de pedir validação
  de tela de admin, deixe essa conta pronta.
- **Envio dos avisos** roda no processo do painel (`instrumentation.ts`, com
  `ENVIAR_AVISOS=sim`), com o papel do painel e o RLS de cada órgão. No desenvolvimento,
  sem `SMTP_URL`, os e-mails viram `.eml` em `.emails/` (`EMAILS_DIR`).

## Telas do painel (`apps/painel`)

- **Formulário (`'use client'`) não importa valor de `@portal/db`**, só `import type`:
  o Prisma iria para o navegador. Opções vindas do banco ou do domínio (seções da
  transparência, tipos) chegam por props da página.
- **Filtros das listas** (`<form action="/rota">` e "Limpar" com `<Link>`): cada campo
  leva `key` com o valor da URL, como na vitrine.
- **Valores depois de erro:** a Server Action devolve `valores` (inclusive o arquivo já
  enviado, em campos ocultos) e o formulário usa `estado.valores` antes dos dados
  salvos. `<select>` e grupo de opções levam `key` com o valor, senão não voltam ao
  certo depois de salvar.
- **Áreas de texto:** leia os campos sempre por `valoresDoFormulario`, que troca o CRLF
  enviado pelo navegador por LF; sem isso, salvar sem mudar nada vira alteração no
  histórico.
- **Texto rico** (notícia, "Sobre", biografia, bloco Texto): no formulário,
  `EditorDeTextoRico` (Tiptap, na mesma versão que o Puck traz) com `name`; no construtor,
  com `valor` e `aoMudar`. Na Server Action, `campoDeTextoRico` (`lib/texto-rico.ts`) grava
  o HTML limpo e conta o limite e o "vazio" no texto sem formatação. O texto de antes do
  editor (parágrafos simples) abre já em parágrafos.
- **Lista com um formulário por linha** (Mesa, membros de comissão): cada linha num
  `<fieldset>` com o nome na legenda e campos com `id` próprio. Para tirar ou
  excluir, `ConfirmarExclusao` (aceita `campos` ocultos e o texto do botão em
  `confirmacao`).

- **Construtor (`app/(construtor)/pagina-inicial`):** Puck (`@puckeditor/core`, versão
  fixa) com `no-external.css` (o CSS padrão busca fonte num CDN) e os textos em
  `DICIONARIO_DO_CONSTRUTOR`. As substituições do Puck (`overrides`) são criadas uma vez
  só: ele refaz a prévia quando o objeto muda; o que muda vai por contexto. O rascunho
  guarda o que a pessoa montou (`paraRascunho`); a conferência é ao publicar
  (`problemasDaPagina` e `normalizarPagina`, de `@portal/blocos`). Campo novo de bloco:
  esquema e `conferir` em `BLOCOS_CAMARA_V1` e o campo em `lib/construtor/config.tsx` (o
  teste confere que batem). A lista "Blocos da página" é a `ListaDosBlocos`, no lugar do
  `outline` do Puck: escolher, subir e descer por botão, sem precisar arrastar. Botão que
  não pode agir na ponta da lista leva `aria-disabled` (com `disabled`, o foco se perde), e
  a posição nova é anunciada numa região `aria-live`. Propriedade de bloco em texto rico:
  liste em `textoRico` na definição do bloco (o painel limpa ao publicar,
  `limparTextosRicos`), confira com `textoSemMarcacao` e use o campo `textoRico` da
  configuração (`criarConfigDoConstrutor` recebe o editor, como recebe o campo de imagem).
- **Imagem em bloco** (destaques, capa do vídeo): o bloco guarda a chave do arquivo e a
  descrição fica ao lado (obrigatória, eMAG). O campo é o `CampoDaImagem`, que chega à
  configuração por `criarConfigDoConstrutor` (assim os testes carregam a configuração sem as
  Server Actions). Ao publicar, `imagensDaPagina` + `imagensPorChave` conferem que a imagem
  existe e é do órgão. Limpeza de arquivo sem uso precisa olhar as chaves dentro de `pagina`.
- **Moldura:** o painel nunca aparece dentro de outro site (`next.config`,
  `frame-ancestors 'none'`). Na vitrine, o proxy faz o mesmo, menos em `/previa`, que
  aceita só o painel.

## Vitrine e template (`apps/site`)

- **A casca é código do template**, em `apps/site/templates/<template>/v<n>/`, igual
  para todos os órgãos daquela versão (registro em `templates/index.ts`). As
  páginas ficam em `app/[host]/` e pegam o órgão com `exigirOrgao(params)`.
- **Cores só pelos tokens do tema** (`bg-primaria`, `text-primaria-texto`,
  `text-primaria-forte`, `border-destaque`...), nunca uma cor fixa de órgão. O
  contraste vem de `temaAcessivel` (`packages/ui`).
- **Tamanhos em rem**: a barra de acessibilidade aumenta a fonte até 200%.
  Elemento com fundo próprio (faixa, cartão colorido, aviso fixo) leva a classe
  `a11y-hc-fundo`, senão fica transparente no alto contraste.
- **Página inicial por blocos:** `app/[host]/page.tsx` monta a página publicada do
  órgão (tabela `pagina`) ou a padrão do template, com `PaginaDeBlocos`
  (`templates/camara/v1/blocos/`). Bloco novo: tipo e esquema em `BLOCOS_CAMARA_V1`
  (`@portal/blocos`), componente no template e o caso no `PaginaDeBlocos`. Cada bloco
  busca os próprios dados, monta os `id` dos títulos com o `id` do bloco e devolve
  `null` quando não tem o que mostrar.
- **Prévia do construtor (`app/[host]/previa`):** recebe o rascunho por `postMessage` (só
  da origem de `PAINEL_URL`) e desenha com `PaginaDeBlocos` (`previa`) por uma Server
  Action que devolve JSX; nada é gravado e a vitrine continua sem ler o rascunho no banco.
  Fica fora do menu, do mapa do site e da busca (`noindex`). A página referencia o
  `PaginaDeBlocos` (`void`): sem isso, em produção, os componentes `'use client'` dos blocos
  (mapa, vídeo, carrossel) não entram no manifesto dela e a prévia quebra.
- **Terceiros na vitrine:** nada carrega de fora antes de o cidadão pedir. Vídeo do YouTube
  só depois do clique (`PlayerDoVideo`, moldura do `youtube-nocookie.com`); o mapa do Google
  também (`MapaDoGoogle`). Serviço novo de fora entra do mesmo jeito e na página de
  privacidade. Link para fora leva o ícone e "(site externo)".
- **Página nova entra no menu ou nas páginas institucionais** (`menu.ts`), que
  alimentam o cabeçalho, o rodapé, o mapa do site e a busca (`palavrasChave`).
- **Datas:** instante (`DateTime`) no fuso do órgão (`fusoDaUf`, `lib/agenda.ts`);
  data civil (`@db.Date`) em UTC (`dataCivil`), senão volta um dia.
- **Filtros na URL** (`next/form` com `action` em texto): cada campo leva `key` com
  o valor da URL, senão "Limpar filtros" não zera o `<select>`.
- **Formulários do cidadão** (Ouvidoria, e-SIC, LGPD): Server Action na
  vitrine com o órgão de `orgaoDaRequisicao()` (o host, nunca um campo), limite por IP
  (`lib/limite.ts`) e Turnstile (`verificarTurnstile`, desligado sem as variáveis).
  Segredo (chave de consulta) nunca na URL; só o protocolo pode ir. Leia os campos
  por `valoresDoFormulario` (`lib/formulario.ts`, CRLF vira LF) e mostre os erros com
  `MensagensDoFormulario`.
- **Módulos por contrato** (`orgao.modulos`): Ouvidoria e e-SIC podem estar em outro
  sistema. A página do formulário mostra `AtendimentoExterno` no lugar dele e a action
  recusa o envio; a consulta continua, para os protocolos já registrados.
- **Layout que aguenta fonte em 200%:** os breakpoints não acompanham a fonte da
  barra de acessibilidade. Para colunas lado a lado, prefira `flex-wrap` com
  `basis` em rem (ex.: agenda, cartão de evento) a `grid-cols` por breakpoint.
- **Teste de acessibilidade (axe, no CI):** `npm run test:acessibilidade` sobe um banco com
  o seed e a vitrine já construída (rode `npm run build -w @portal/site` antes) e confere
  com o axe (WCAG 2.2, A e AA) as páginas de `testes/acessibilidade/vitrine.spec.ts`. Página
  nova da vitrine entra nessa lista.
- **Nome acessível contém o texto que aparece** (WCAG 2.5.3): link ou botão com texto não
  leva `aria-label` que troque esse texto; o que falta ao nome vai em `sr-only` (ex.:
  botões de fonte, nome do órgão no cabeçalho).
- **Texto rico na vitrine:** sempre pelo `TextoRico` (`components/TextoRico.tsx`), que
  desenha a partir da leitura com a lista do que é permitido; nunca innerHTML. Dentro de
  uma seção que já tem h2 (biografia, bloco Texto com título), `nivel={3}`. Para saber se
  há texto antes de desenhar, `lerTextoRico` e passe os `blocos`.

## Arquivos (`packages/arquivos`)

- **Nunca `fs` direto:** grave e leia pelo `obterArmazenamento()` (pasta em
  `ARQUIVOS_DIR`, depois S3/R2). Os caminhos são gerados no servidor
  (`caminhoDoArquivo`), e o armazenamento barra `../` e caminho absoluto.
- **Todo envio passa por `processarArquivo`:** confere o tipo pelo conteúdo (nunca pelo
  nome ou pelo navegador), recodifica imagens sem metadados e gera as versões
  reduzidas. Depois, `registrarArquivo` grava a linha no banco.
- **Tabela que aponta para `arquivo`:** confira na gravação, dentro de `comOrgao`, que o
  arquivo é do mesmo órgão e do tipo certo (ex.: `conferirReferencias` em
  `noticias.ts`). Imagem exige descrição (eMAG), menos a foto de pessoa com o nome ao
  lado (vereador): decorativa, com `alt=""`.
- **Endereços:** na vitrine, `/arquivos/{chave}/{nome}` (`enderecoDoArquivo`, com
  `ImagemDoArquivo` para o `srcset`); no painel, `/api/arquivos/{chave}`, com sessão.
- **PDF (documentos, transparência):** no formulário, `CampoDoPdf`; na Server Action,
  `pdfDoFormulario` (envia, mantém ou remove, e devolve o PDF se o resto tiver erro).
  Na vitrine, `linkDoArquivo`: o PDF enviado vale mais que o link externo do conteúdo
  migrado, e o link mostra formato e tamanho (eMAG). A referência ao `arquivo` é
  `onDelete: NoAction`: arquivo em uso não é apagado.

## Banco de dados (`packages/db`)

- **Dados de órgão só dentro de `comOrgao(orgaoId, tx => ...)`.** A transação fixa
  `app.orgao_id` e o RLS do Postgres esconde as linhas dos outros órgãos; fora
  dela, as tabelas com órgão aparecem vazias para o papel da aplicação.
- **Transação é uma conexão só:** o `cliente.ts` (`PrismaPgEmSequencia`) põe em fila as
  consultas de cada transação (o Prisma busca as relações de um `include` em paralelo, e o
  pg 9 recusa consulta simultânea na mesma conexão). Dentro de `comOrgao`, `Promise.all`
  não ganha tempo: escreva as consultas em sequência.
- **Papéis:** `portal_app` (painel), `portal_vitrine` (vitrine, só leitura),
  `portal_plataforma` (Super Admin, ignora o RLS) e `portal_owner` (migrations).
  Papel novo vai em `criarPapeis` (`papeis.ts`), que roda antes das migrations.
- **Tabela nova com `orgao_id`:** na migration, conceder ao `portal_app` só o
  necessário, `ENABLE` e `FORCE ROW LEVEL SECURITY` e criar a política
  `isolamento_por_orgao` (modelo em `prisma/migrations/*_rls_e_permissoes`). O
  teste `cobertura-rls` falha se faltar. Se a vitrine mostra a tabela, `GRANT
  SELECT` também ao `portal_vitrine` (nunca escrita) e acrescente a consulta ao
  teste `vitrine.integration`.
- **Gravação do painel:** funções em `packages/db/src` (ex.: `noticias.ts`,
  `agenda-do-painel.ts`) que, numa só `comOrgao`, conferem as referências, gravam e
  chamam `registrarAuditoria` (sem registro, sem alteração; `mudancaDePublicacao`
  dá a ação e o verbo de publicar e tirar do ar). Na exclusão, o registro inteiro vai
  em `antes`. A Server Action só confere a sessão, valida o formulário e passa
  `autorDaRequisicao(sessao)`.
- **Referência entre tabelas de órgão** (ex.: membro de comissão → vereador): a
  chave estrangeira não garante que é do mesmo órgão. Na action, busque o registro
  referenciado dentro de `comOrgao`: se for de outro órgão, o RLS esconde e a
  busca volta vazia.
- **Consultas da vitrine ficam em `packages/db/src`** (`conteudo.ts`,
  `documentos.ts`, `busca.ts`) e só devolvem o que é público (notícia `PUBLICADA`
  com data no passado; agenda, documentos e transparência com `publicado`).
- **Busca sem acentos:** SQL próprio dentro de `comOrgao`, com `contemOsTermos`
  (função `normalizar_busca` do Postgres) e os termos de `termosDeBusca`; texto do
  usuário só como parâmetro. Comparar datas em UTC (`now() AT TIME ZONE 'UTC'`),
  que é como o Prisma grava. Coluna de texto rico entra sem as marcações (ex.:
  `CONTEUDO_SEM_MARCACAO` da notícia), senão a busca acha "strong" e "href".
- **Texto rico no banco:** a gravação limpa de novo com `textoRicoLimpo` (`auditoria.ts`),
  venha de onde vier, e compara com `textoRicoLimpo(antes)`: o texto de antes do editor
  (sem marcação) salvo sem mudança não vira alteração no histórico. Nada foi convertido
  no banco; a leitura aceita os dois formatos.
- **A vitrine não ganha escrita geral.** Quando o cidadão precisa gravar (modelo:
  migration `ouvidoria`): `GRANT INSERT` só nas colunas do cidadão e INSERT por SQL
  explícito, sem `RETURNING`; leitura por política de RLS que exige a chave de
  consulta (`app.chave_consulta` na transação) e `GRANT SELECT` só nas colunas que a
  consulta mostra. No painel, `GRANT UPDATE` só nas colunas do atendimento. Protocolo,
- **Um cliente do Prisma por processo** (`cliente.ts`): o Next carrega `@portal/db` uma vez
  por camada (páginas, rotas, Server Actions), cada vez com a sua classe `PrismaClient`.
  Trocar de cliente pela classe fechava o pool das outras camadas sob carga. Pelo mesmo
  motivo, erro do Prisma se confere pelo `code` (como `violouUnicidade`), nunca por
  `instanceof`.
  chave e contador ficam em `atendimento.ts`.
- **Avisos por e-mail** (`fila-de-avisos.ts`): enfileire na mesma transação do
  atendimento, com `enfileirarAviso` (painel) ou `enfileirarNaVitrine` (SQL explícito).
  A fila não copia nome, e-mail nem texto: destinatários e texto saem do registro na hora
  do envio (`apps/painel/lib/avisos`). Aviso novo: valor em `TipoDeAviso`, texto em
  `mensagens.ts` e, se a vitrine enfileira, o tipo na política `vitrine_enfileira`.
- **Datas no SQL explícito:** o padrão das colunas (`CURRENT_TIMESTAMP`) usa o fuso da
  sessão do banco (America/Cuiaba no local); no INSERT por SQL, passe o instante em UTC
  (`instanteEmUtc`), como o Prisma grava.
- **CHECK com coluna que aceita nulo:** com a coluna nula, `coluna LIKE ...` dá NULL e o
  CHECK passa (só FALSE recusa). Exija `coluna IS NOT NULL AND ...`.
- **Números públicos de tabela protegida** (modelo: relatório do e-SIC): função SQL
  `SECURITY DEFINER` do `portal_owner`, com `SET search_path`, política `FOR SELECT TO
  portal_owner` nas tabelas, `REVOKE ... FROM PUBLIC` e `EXECUTE` só para os papéis da
  aplicação; devolve só contagens. Contar dias no fuso do órgão: passe o `fusoDaUf` e
  use `(coluna AT TIME ZONE 'UTC' AT TIME ZONE fuso)::date`, nunca `coluna::date`.
- **Páginas (`pagina`):** a vitrine lê só as colunas publicadas (o `rascunho` fica fora
  da permissão dela); o painel grava rascunho e publicação e não apaga. O rascunho é
  gravado com conferência do instante (`salvarRascunhoDaPagina`, `esperado`): quem
  salvou depois não perde o trabalho. Cada publicação grava uma `pagina_versao` (o
  painel só lê e insere). A implantação
  copia a página inicial do template (`paginaInicialDaImplantacao`).
- **`obterPrismaPlataforma()` (ignora o RLS) só em código do Super Admin.** Nunca
  em `apps/site`.
- **Tabelas do Better Auth:** regere com `npm run auth:schema` depois de mudar
  `packages/auth` e confira o diff (as relações do órgão em `Organization` são
  nossas).
- Testes que tocam o banco terminam em `.integration.test.ts` e rodam com
  `npm run test:integration` (PostgreSQL embutido e descartável).
