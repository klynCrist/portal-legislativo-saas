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
  as rotas `/api/auth` têm limite de tentativas (regras em `rateLimit.customRules`,
  por IP do `cf-connecting-ip`, ligado só em produção). `auth.api.*` no servidor fica
  para o resto (sair, trocar de órgão).
- **Rotas dos plugins fechadas** (`ROTAS_FECHADAS`, em `disabledPaths`): convite, vínculo,
  papel e todo o plugin `admin` não respondem pelo navegador; o Super Admin grava direto no
  banco. Rota nova que o navegador precise chamar: confira que não está na lista, e rota de
  plugin que ninguém usa entra nela. O teste `autenticacao.integration` confere.
- **`await headers()` antes de `obterAuth()`**: é o `headers()` que torna a página
  dinâmica; sem isso, o build tenta pré-renderizar e exige banco e segredo.
- **Cadastro só por convite** (hook em `databaseHooks.user.create`). Convites do
  Super Admin são gravados com `criarConvite`; o aceite passa pelo Better Auth.
- **Contas e vínculos no banco** (migration `permissoes_das_contas`): o `portal_app` só lê
  órgão e convite (muda só a situação do convite), não apaga conta, não muda o papel global
  (permissão por coluna; um gatilho barra conta nova com papel que não seja "user") e só cria
  vínculo de convite aceito, no mesmo órgão e com o mesmo papel (política
  `painel_vincula_por_convite`); não muda papel nem tira vínculo. Papel global, vínculo
  direto e troca de papel vão pelo `portal_plataforma` (como `criarSuperAdmin` e
  `criarMembro`). O teste `cobertura-rls` trava essas permissões.
- **Registro de acessos** (`registro_de_acesso`, P12): login (e recusado), senha certa sem o
  código, 2FA (recusado, ativado, desativado, códigos de recuperação), cadastro e convite
  (aceito também vai ao histórico do órgão) são gravados pelo plugin `registroDeAcessos`
  (`packages/auth/src/acessos.ts`). É plugin, depois do `twoFactor`, porque o `hooks.after` da
  configuração roda antes dos plugins e não vê a resposta do 2FA. O painel só insere (SQL
  explícito, sem RETURNING); só a plataforma lê, na tela `/super-admin/acessos`. Rota nova do
  Better Auth que mexa em conta entra em `CAMINHOS_REGISTRADOS` e no teste
  `acessos.integration`. O IP vem do `ipDaRequisicao` (`@portal/ui/requisicao`): o `getIP` do
  Better Auth corta o IPv6 no /64. Falha ao registrar não impede o login (vai para o log).
- O proxy do painel importa só `@portal/auth/cookies`, nunca o pacote inteiro.
- **Histórico (auditoria) do órgão:** só responsável e administradores
  (`podeVerHistorico`), com a checagem também no `generateMetadata`.
- **Páginas (inicial e próprias):** toda a equipe cria página própria e edita o rascunho
  (`podeEditarPagina`); só responsável e administradores publicam, mudam o endereço, tiram
  do ar e excluem (`podePublicarPagina`), conferido também em cada action.
- **Menu do portal** (`/menu`, Fase 8b): só responsável e administradores (`podeEditarMenu`),
  na página, no `generateMetadata` e nas actions: salvar muda o cabeçalho da vitrine na hora.
- **Ouvidoria, e-SIC e LGPD no painel:** só responsável e administradores
  (`podeAtenderOuvidoria`, `podeAtenderEsic`, `podeAtenderLgpd`), na página, no
  `generateMetadata` e em toda action (manifestação, pedido e solicitação têm dados
  pessoais).
- **Dados do órgão** (contatos, redes, texto "Sobre", encarregado): também só
  responsável e administradores (`podeEditarDadosDoOrgao`), na página, no
  `generateMetadata` e na action. No banco, o `portal_app` só tem UPDATE nessas
  colunas de `orgao_config`: coluna nova editável pelo painel precisa de
  `GRANT UPDATE (coluna)` (o `menu`, da Fase 8b, tem). Identidade e tema ficam com o Super Admin.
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
- **Suspensão e bloqueio do contrato** (Fase 7a): quem diz se o órgão está bloqueado é
  `acessoBloqueado` (`@portal/db`), conferido a cada requisição: `BLOQUEADO`, `ENCERRADO` ou
  `SUSPENSO` com o `bloqueioEm` vencido, sem depender da tarefa dos avisos. O painel do
  órgão (`exigirOrgaoAtivo`) manda para `/bloqueado`; na vitrine, o layout mostra só o
  `PortalIndisponivel`, o `exigirOrgao` para a página antes de buscar o conteúdo (senão o
  Next a desenhava assim mesmo e ela ia escondida nos dados da resposta), os arquivos dão
  404 e os formulários recusam (`orgaoDaRequisicao` devolve nulo). Página que pega o órgão
  sem o `exigirOrgao` confere o `bloqueado` ela mesma. Mudar o status, prorrogar e avisar passam por `aplicarMudancaDoContrato`
  (contrato, aviso, e-mail na fila e histórico numa transação); `aviso_contrato` e
  `ciencia_aviso_contrato` só aceitam inserção. O Super Admin não bloqueia à mão: o
  bloqueio vem do prazo. A faixa e o "Estou ciente" são só de responsável e administradores
  (`podeVerAvisosDoContrato`). Para ver a vitrine bloqueada, rode o seed com
  `SEED_ORGAO_BLOQUEADO=sim` (`camara-bloqueada`). Para não esperar o prazo no
  desenvolvimento: `npm run contrato:simular -- --orgao <slug> --dias N` faz de conta que a
  suspensão começou há N dias (só no banco local).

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

- **Construtor (`app/(construtor)/_construtor`):** serve a página inicial (`/pagina-inicial`)
  e as páginas próprias (`/paginas/{endereço}`, Fase 8a); as actions recebem o endereço, e a
  página própria tem configuração dela (`criarConfigDoConstrutor(..., 'propria')`: título na
  raiz e sem os `BLOCOS_SO_DA_INICIAL`, como a Abertura). Puck (`@puckeditor/core`, versão
  fixa) com `no-external.css` (o CSS padrão busca fonte num CDN) e os textos em
  `DICIONARIO_DO_CONSTRUTOR`. As substituições do Puck (`overrides`) são criadas uma vez
  só: ele refaz a prévia quando o objeto muda; o que muda vai por contexto. O rascunho
  guarda o que a pessoa montou (`paraRascunho`); a conferência é ao publicar
  (`problemasDaPagina` e `normalizarPagina`, de `@portal/blocos`). Campo novo de bloco:
  esquema e `conferir` em `BLOCOS_CAMARA_V1` e o campo em `lib/construtor/config.tsx` (o
  teste confere que batem); a página salva antes do campo abre com o padrão
  (`comPropsPadrao`, em `dadosParaOConstrutor`). Conteúdo de exemplo que não pode ir ao ar
  (os números do bloco Números) é barrado na conferência ao publicar
  (`NUMEROS_DE_EXEMPLO`). A lista "Blocos da página" é a `ListaDosBlocos`, no lugar do
  `outline` do Puck: escolher, subir e descer por botão, sem precisar arrastar. Botão que
  não pode agir na ponta da lista leva `aria-disabled` (com `disabled`, o foco se perde), e
  a posição nova é anunciada numa região `aria-live`. Propriedade de bloco em texto rico:
  liste em `textoRico` na definição do bloco (o painel limpa ao publicar,
  `limparTextosRicos`), confira com `textoSemMarcacao` e use o campo `textoRico` da
  configuração (`criarConfigDoConstrutor` recebe o editor, como recebe o campo de imagem).
- **Imagem em bloco** (destaques, capa do vídeo, fundo do banner): o bloco guarda a chave do arquivo e a
  descrição fica ao lado (obrigatória, eMAG). O campo é o `CampoDaImagem`, que chega à
  configuração por `criarConfigDoConstrutor` (assim os testes carregam a configuração sem as
  Server Actions). Ao publicar, `imagensDaPagina` + `imagensPorChave` conferem que a imagem
  existe e é do órgão. Limpeza de arquivo sem uso precisa olhar as chaves dentro de `pagina`.
- **Moldura:** o painel nunca aparece dentro de outro site (`next.config`,
  `frame-ancestors 'none'`). Na vitrine, o proxy faz o mesmo, menos em `/previa`, que
  aceita só o painel.
- **Importar o site antigo de uma câmara:** `npm run importar:interlegis -- --orgao <slug>
  --portal https://... --sapl https://...` (Portal Modelo do Interlegis com SAPL) ou `npm run
  importar:joomla -- --orgao <slug> --portal https://...` (Joomla da GWS: K2 e Edocman). Cada
  fonte lê o site e grava pelo núcleo (`scripts/importacao/nucleo.ts`), que usa as funções do
  painel, com o autor "Importação do site anterior"; `--so` escolhe as partes e `--atualizar`
  sobrescreve (sem ele, só cria o que falta). Servidor de câmara pequena bloqueia quem pede demais:
  no Joomla, `--limite N` traz só os N mais recentes de cada lista e `--pausa` espaça as
  requisições (padrão 300 ms). PDFs ficam como link para a origem, com formato e
  tamanho; fotos passam pelo `processarArquivo`. Data de documento que a listagem não mostra é
  lida no arquivo (.docx sem dependência; PDF com o `pdfjs-dist`, se instalado ou em
  `PDFJS_DIST`); sem data, o documento fica de fora. O que não está em página estruturada
  (horário, encarregado, "Sobre", hora das sessões, descrição das imagens das notícias) vai em
  `scripts/importacao/complementos.ts`, por órgão.

## Vitrine e template (`apps/site`)

- **A casca é código do template**, em `apps/site/templates/<template>/v<n>/`, igual
  para todos os órgãos daquela versão (registro em `templates/index.ts`). As
  páginas ficam em `app/[host]/` e pegam o órgão com `exigirOrgao(params)`.
- **Cores só pelos tokens do tema** (`bg-primaria`, `text-primaria-texto`,
  `text-primaria-forte`, `border-destaque`...), nunca uma cor fixa de órgão. O
  contraste vem de `temaAcessivel` (`packages/ui`). Gradiente, textura e hover sobre a
  cor do órgão só vão na direção de `--cor-contra-primaria`/`--cor-contra-destaque` (o
  oposto da cor do texto, definido na casca): o contraste só aumenta. A cor de destaque
  fica para botões principais (`botao-destaque`) e etiquetas (`etiqueta`). Texto sobre
  cor ou foto, nunca com opacidade; sobre foto, sempre com o véu (`veu-da-foto`,
  `veu-do-banner`).
- **Tamanhos em rem**: a barra de acessibilidade aumenta a fonte até 200%.
  Elemento com fundo próprio (faixa, cartão colorido, aviso fixo) leva a classe
  `a11y-hc-fundo`, senão fica transparente no alto contraste.
- **Página inicial por blocos:** `app/[host]/page.tsx` monta a página publicada do
  órgão (tabela `pagina`) ou a padrão do template, com `PaginaDeBlocos`
  (`templates/camara/v1/blocos/`). Bloco novo: tipo e esquema em `BLOCOS_CAMARA_V1`
  (`@portal/blocos`), componente no template e o caso no `PaginaDeBlocos`. Cada bloco
  busca os próprios dados, monta os `id` dos títulos com o `id` do bloco e devolve
  `null` quando não tem o que mostrar. Os blocos depois da abertura entram ao rolar
  (`data-revelar`) e os números contam (`data-contar`), pelo `AnimacoesDaPagina`: só o que
  está abaixo da tela espera, nada disso roda com movimento reduzido nem na prévia, e sem
  JavaScript tudo já aparece. Nada de biblioteca de animação para isso.
- **Prévia do construtor (`app/[host]/previa`):** recebe o rascunho por `postMessage` (só
  da origem de `PAINEL_URL`) e desenha com `PaginaDeBlocos` (`previa`) por uma Server
  Action que devolve JSX; nada é gravado e a vitrine continua sem ler o rascunho no banco.
  Fica fora do menu, do mapa do site e da busca (`noindex`). A página referencia o
  `PaginaDeBlocos` (`void`): sem isso, em produção, os componentes `'use client'` dos blocos
  (mapa, vídeo, carrossel) não entram no manifesto dela e a prévia quebra. Na página própria,
  a mensagem leva `pagina: 'propria'` e a prévia desenha o cabeçalho com o título. A ação é
  pública (sem sessão): ela recusa mais de `MAXIMO_DE_BLOCOS` blocos, além do tamanho e do
  limite por IP, porque cada bloco consulta o banco.
- **Páginas próprias (Fase 8a):** o órgão cria no painel (`/paginas`) e a vitrine mostra a
  publicada na raiz (`/historia-da-camara`), pelo `[...resto]/page.tsx`, com
  `CabecalhoDaPagina` (o `h1`) e `PaginaDeBlocos` (`cabecalho`). Entram na busca
  (`buscarPaginasProprias`, pelo `texto_busca`) e no mapa do site. Pasta nova em `app/[host]`
  entra em `ENDERECOS_RESERVADOS` (`@portal/db/rotulos`), senão a página própria com o mesmo
  nome nunca aparece: o teste `enderecos-reservados` confere.
- **Terceiros na vitrine:** nada carrega de fora antes de o cidadão pedir. Vídeo do YouTube
  só depois do clique (`PlayerDoVideo`, moldura do `youtube-nocookie.com`); o mapa do Google
  também (`MapaDoGoogle`). Serviço novo de fora entra do mesmo jeito e na página de
  privacidade. Link para fora leva o ícone e "(site externo)".
- **Página nova do template entra em `menu.ts`** (`MENU_PRINCIPAL` ou `PAGINAS_INSTITUCIONAIS`),
  que alimenta o rodapé, o mapa do site e a busca (`palavrasChave`), **e em `paginasProntas`**
  (`@portal/db/menu`), para o painel oferecer no menu do portal (o teste `paginas-prontas`
  confere que cada página oferecida existe em `app/[host]`). Página dentro de outra (ex.: as
  seções da transparência) vai em `subpaginas`: entra no mapa do site e na busca, não no rodapé.
- **Menu do portal (Fase 8b):** o cabeçalho mostra o menu que o órgão montou no painel
  (`orgao_config.menu`) ou, vazio, o `menuPadrao` do template. As regras ficam em
  `@portal/db/menu`, sem o cliente do banco (o editor no navegador também usa): tipos, páginas
  prontas, menu padrão, `problemasDoMenu` (o painel e a gravação conferem igual) e
  `montarMenu`. O layout monta o menu (`menuDaVitrine`, uma consulta por requisição) e passa à
  casca; página própria entra pelo id (mudar o endereço não quebra o menu) e só aparece no
  ar. O grupo segue o padrão "disclosure" (botão com `aria-expanded` e `aria-controls`, nada de
  `role="menu"`): Esc fecha e devolve o foco ao botão, clicar fora ou o foco sair do grupo
  fecha. O mapa do site segue o menu e lista o que ficou fora dele.
- **Transparência:** `/transparencia` é só o índice (um cartão por seção com item publicado,
  com o total e a data mais recente); os itens ficam na página de cada seção,
  `/transparencia/{slug}` (o `slug` está em `SECOES_DA_TRANSPARENCIA`; não mude, há links
  para ele), paginada e com filtro por ano e palavra quando passa de uma página. Ordem: a do
  painel (`ordem`) e depois os mais recentes, pelo ano da data ou, sem data, do último ano
  escrito na referência ou no título (`ANO_DO_ITEM`, `packages/db/src/transparencia.ts`),
  porque o conteúdo migrado quase nunca tem data. A busca usa a mesma ordem.
- **Datas:** instante (`DateTime`) no fuso do órgão (`fusoDaUf`, `lib/agenda.ts`);
  data civil (`@db.Date`) em UTC (`dataCivil`), senão volta um dia.
- **Filtros na URL** (`next/form` com `action` em texto): cada campo leva `key` com
  o valor da URL, senão "Limpar filtros" não zera o `<select>`.
- **Formulários do cidadão** (Ouvidoria, e-SIC, LGPD): Server Action na
  vitrine com o órgão de `orgaoDaRequisicao()` (o host, nunca um campo), limite por IP
  (`consumirUso`, de `lib/limite.ts`, chamado antes do primeiro `await` da action: conferir
  agora e registrar depois deixava passar os envios simultâneos) e Turnstile
  (`verificarTurnstile`, desligado sem as variáveis).
  Segredo (chave de consulta) nunca na URL; só o protocolo pode ir. Leia os campos
  por `valoresDoFormulario` (`lib/formulario.ts`, CRLF vira LF) e mostre os erros com
  `MensagensDoFormulario`.
- **Módulos por contrato** (`orgao.modulos`): Ouvidoria e e-SIC podem estar em outro
  sistema. A página do formulário mostra `AtendimentoExterno` no lugar dele e a action
  recusa o envio; a consulta continua, para os protocolos já registrados.
- **Layout que aguenta fonte em 200%:** os breakpoints não acompanham a fonte da
  barra de acessibilidade. Para colunas lado a lado, prefira `flex-wrap` com
  `basis` em rem (ex.: agenda, cartão de evento) a `grid-cols` por breakpoint. Grade
  que precisa de células de tamanhos diferentes (ex.: a grade mista das notícias) usa
  container queries (`@container` e `@xl:`, `@4xl:`...): elas são em rem e acompanham a
  fonte, ao contrário dos breakpoints da tela.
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
  (`caminhoDoArquivo`), e o armazenamento barra `../`, caminho absoluto e `:` (letra de
  unidade, igual no Windows e no Linux, onde o CI roda).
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
  dela, as tabelas com órgão aparecem vazias para o papel da aplicação. Ela também põe
  teto de tempo: 5 s a transação e 4 s cada consulta (`statement_timeout` local), para a
  consulta lenta não seguir presa a uma conexão do pool depois que o Prisma desiste. O
  papel `portal_vitrine` tem 5 s de padrão também fora dela (`criarPapeis`).
- **Transação é uma conexão só:** o `cliente.ts` (`PrismaPgEmSequencia`) põe em fila as
  consultas de cada transação (o Prisma busca as relações de um `include` em paralelo, e o
  pg 9 recusa consulta simultânea na mesma conexão). Dentro de `comOrgao`, `Promise.all`
  não ganha tempo: escreva as consultas em sequência.
- **Um cliente do Prisma por processo** (`cliente.ts`): o Next carrega `@portal/db` uma vez
  por camada (páginas, rotas, Server Actions), cada vez com a sua classe `PrismaClient`.
  Trocar de cliente pela classe fechava o pool das outras camadas sob carga. Pelo mesmo
  motivo, erro do Prisma se confere pelo `code` (como `violouUnicidade`), nunca por
  `instanceof`.
- **Papéis:** `portal_app` (painel), `portal_vitrine` (vitrine, só leitura),
  `portal_plataforma` (Super Admin, ignora o RLS) e `portal_owner` (migrations).
  Papel novo vai em `criarPapeis` (`papeis.ts`), que roda antes das migrations.
- **Tabela nova com `orgao_id`:** na migration, conceder ao `portal_app` só o
  necessário, `ENABLE` e `FORCE ROW LEVEL SECURITY` e criar a política
  `isolamento_por_orgao` (modelo em `prisma/migrations/*_rls_e_permissoes`). O
  teste `cobertura-rls` falha se faltar (e toda tabela sem RLS precisa estar na lista
  `SEM_RLS` dele, com o motivo). Se a vitrine mostra a tabela, `GRANT
  SELECT` também ao `portal_vitrine` (nunca escrita) e acrescente a consulta ao
  teste `vitrine.integration`.
- **Migration que preenche linhas** de tabela com RLS forçado: o dono das tabelas também
  não enxerga nada sem `app.orgao_id`, e o `UPDATE` passa sem erro e sem mudar nada. Tire o
  `FORCE` só durante o preenchimento e devolva na mesma migration (modelo:
  `busca_das_noticias`).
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
  `documentos.ts`, `transparencia.ts`, `busca.ts`) e só devolvem o que é público (notícia
  `PUBLICADA` com data no passado; agenda, documentos e transparência com `publicado`).
- **`@portal/db/rotulos`:** os rótulos (`SECOES_DA_TRANSPARENCIA` e afins) sem o cliente do
  banco, para módulo que um componente do navegador pode importar (ex.: o `menu.ts` do
  template). O resto vem de `@portal/db`.
- **Busca sem acentos:** SQL próprio dentro de `comOrgao`, com `contemOsTermos`
  (função `normalizar_busca` do Postgres) e os termos de `termosDeBusca`; texto do
  usuário só como parâmetro. Comparar datas em UTC (`now() AT TIME ZONE 'UTC'`),
  que é como o Prisma grava. Coluna de texto rico entra sem as marcações, senão a busca
  acha "strong" e "href", e nunca tirando o HTML na hora da busca (expressão regular linha
  a linha derrubou a vitrine sob carga): a notícia guarda o texto pronto em
  `texto_normalizado`, feito por gatilho na gravação (não grave nem leia: leitura sem
  `select` leva `omit`), com índice de trigramas (`pg_trgm`), e a busca usa
  `contemOsTermosNormalizados`. Tabela grande com texto rico que entrar na busca segue o
  mesmo modelo (migration `busca_das_noticias`). A página `/busca` tem limite por IP.
- **Texto rico no banco:** a gravação limpa de novo com `textoRicoLimpo` (`auditoria.ts`),
  venha de onde vier, e compara com `textoRicoLimpo(antes)`: o texto de antes do editor
  (sem marcação) salvo sem mudança não vira alteração no histórico. Nada foi convertido
  no banco; a leitura aceita os dois formatos.
- **A vitrine não ganha escrita geral.** Quando o cidadão precisa gravar (modelo:
  migration `ouvidoria`): `GRANT INSERT` só nas colunas do cidadão e INSERT por SQL
  explícito, sem `RETURNING`; leitura por política de RLS que exige a chave de
  consulta (`app.chave_consulta` na transação) e `GRANT SELECT` só nas colunas que a
  consulta mostra. No painel, `GRANT UPDATE` só nas colunas do atendimento. Protocolo,
  chave e contador ficam em `atendimento.ts`. A vitrine não escreve no contador: pede o
  número à função `proximo_numero_de_protocolo` (`SECURITY DEFINER`, órgão do `comOrgao`),
  que só avança. Canal novo entra na lista da função.
- **Avisos por e-mail** (`fila-de-avisos.ts`): enfileire na mesma transação do
  atendimento, com `enfileirarAviso` (painel) ou `enfileirarNaVitrine` (SQL explícito).
  A fila não copia nome, e-mail nem texto: destinatários e texto saem do registro na hora
  do envio (`apps/painel/lib/avisos`). Aviso novo: valor em `TipoDeAviso`, texto em
  `mensagens.ts` e, se a vitrine enfileira, o tipo na política `vitrine_enfileira`.
- **Chave de consulta na fila** (`segredo-dos-avisos.ts`): a vitrine cifra com
  `AVISOS_CHAVE_PUBLICA` e só o painel abre, com `AVISOS_CHAVE_PRIVADA` (par em base64 do DER;
  o de desenvolvimento está nos `.env.example`, o da VM o `vm:pacote` gera). Sem a pública, a
  vitrine não guarda a chave e a confirmação pede a da tela; o banco recusa chave sem o
  prefixo `v1:` (nunca texto puro). A privada nunca vai para a vitrine.
- **Retenção** (rotina diária do painel, `lib/avisos/retencao.ts`): o IP dos protocolos e o
  registro de acessos saem depois de 6 meses (Marco Civil, art. 15; LGPD), e os `.eml` de
  `EMAILS_DIR` depois de 7 dias. O painel só consegue apagar o que passou do prazo (gatilho
  `ip_sai_so_depois_do_prazo` e função `apagar_acessos_antigos`). Tabela nova que guarde IP
  de cidadão entra na `apagarIpsAntigos` e ganha o mesmo gatilho.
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
  da permissão dela); o painel grava rascunho e publicação. Página própria nasce fora do ar
  (`publicada`): publicar põe no ar e grava o `texto_busca` (`textoDaPagina`, sem
  marcações); o painel pode tirar do ar e excluir, mas a política RESTRICTIVE
  `inicial_nao_sai` deixa a inicial de fora do DELETE, e o gatilho `pagina_inicial_fica` não
  deixa a inicial mudar de endereço nem sair do ar. O endereço tem CHECK no banco. Até
  `MAXIMO_DE_PAGINAS_PROPRIAS` (100) páginas próprias por órgão. O rascunho é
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
