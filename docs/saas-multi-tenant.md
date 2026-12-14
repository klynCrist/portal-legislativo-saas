# Plano: SaaS de portais para Câmaras Municipais

> Status: **Fases 0 a 6 implementadas** (Fase 6: 6a, página inicial montada por blocos,
> copiada na implantação; 6b, construtor no painel, com a prévia na própria vitrine,
> rascunho, publicação e versões; 6c, blocos de vídeo, mapa e destaques com imagem; 6d,
> identidade e tema no Super Admin, lista dos blocos acessível no construtor e axe no CI;
> 6e, texto rico nas notícias, no bloco Texto, no "Sobre" e nas biografias. Fase 4: papel só de leitura para a vitrine,
> auditoria e notícias no painel; mídia; agenda, documentos e transparência com PDF;
> vereadores, Mesa Diretora, comissões e dados do órgão. Fase 5: Ouvidoria e e-SIC
> nativos, com recurso e relatório público; avisos por e-mail, alerta de prazos e
> módulos por contrato; solicitações do titular da LGPD).
> Código em
> github.com/klynCrist/portal-legislativo-saas, com CI verde. Documento vivo:
> atualize "Decisões" e "Perguntas em aberto" conforme forem fechadas.

## 1. Visão

Plataforma SaaS multi-tenant que hospeda o portal oficial de vários órgãos a
partir de uma base de código e um banco de dados, com separação lógica por
órgão (tenant). O público inicial é **exclusivamente a Câmara Municipal**; a
arquitetura serve prefeituras depois, sem mudança estrutural.

O sistema é único e tem **três camadas**:

| Camada | Quem acessa | Onde | Para quê |
|---|---|---|---|
| **Super Admin** | Equipe da WWS (`SUPER_ADMIN`) | `app.<plataforma>/super-admin` | Implantar órgãos, contratos, módulos, domínios, auditoria global e suporte |
| **Painel do Órgão** | Servidores da Câmara | `app.<plataforma>` | Construtor, conteúdo, Ouvidoria e e-SIC, transparência |
| **Vitrine Pública** | Cidadãos, sem login | `{slug}.<vitrines>` ou domínio próprio (`.leg.br`, `.gov.br`) | Consultar conteúdo e abrir protocolos |

> **Domínios:** `<plataforma>` e `<vitrines>` são marcadores. Nenhum domínio foi
> registrado ainda; os nomes saem junto com o nome comercial (§14). A única
> exigência é que sejam **dois domínios registráveis diferentes** (§3.3).

**Proposta de valor:** portal pronto, em conformidade (eMAG, LAI, Lei 13.460,
LGPD), operado pela WWS. A Câmara edita conteúdo, não código nem o layout de base.

## 2. Decisões

| Tema | Decisão |
|---|---|
| Público inicial | Apenas Câmaras Municipais |
| Camadas e apps | Super Admin e Painel do Órgão no mesmo app (`apps/painel`); Vitrine Pública em outro (`apps/site`) |
| Autenticação | Better Auth, só no painel: Organizations (órgão = organização) e papel global `SUPER_ADMIN` |
| Domínios | Dois domínios registráveis diferentes, ainda a registrar: um para o painel, outro para os endereços padrão das vitrines |
| Vitrine | Sem login nem sessão. Endereço padrão `{slug}.<vitrines>`. `/admin` e `/login` redirecionam (307) para o painel |
| Templates | Template Base versionado (ex.: Template Câmara v1). Na implantação, o órgão recebe uma **cópia das páginas iniciais**; cabeçalho, rodapé e barra de acessibilidade ficam no **código** do template, iguais para todos os órgãos (§7) |
| Construtor visual | Puck, restrito ao miolo das páginas, com blocos pré-aprovados |
| Módulos por contrato | Ligados pelo Super Admin. Ex.: e-SIC nativo ou link externo para o Fala.BR |
| Contrato suspenso | Tudo continua funcionando (painel, vitrine, Ouvidoria e e-SIC) por **30 dias corridos**, com avisos formais ao órgão no dia da suspensão e a cada 10 dias, todos registrados. No dia 30, o painel é bloqueado e a vitrine mostra uma página de indisponibilidade com os contatos oficiais do órgão. A regra vai escrita no contrato (§3.1) |
| Transparência (MVP) | Links para os portais externos (contábil, folha) e upload dos arquivos obrigatórios |
| Repositório | `portal-legislativo-saas`: monorepo novo (npm workspaces) |
| Origem do código | O portal de Várzea Grande é **referência**: componentes e padrões são portados e reescritos (§11) |
| Banco | PostgreSQL compartilhado, isolamento por órgão + RLS |
| Hospedagem | VPS própria (Docker Compose) |
| Migração de conteúdo | Manual, feita pela equipe WWS |

## 3. Arquitetura

```mermaid
flowchart LR
  equipe[Equipe WWS] --> superadmin
  servidor[Servidor da Câmara] --> orgao
  cidadao[Cidadão] --> site
  subgraph painel["apps/painel"]
    superadmin["Super Admin (/super-admin)"]
    orgao["Painel do Órgão"]
  end
  site["apps/site (vitrines)"] -- "/admin e /login: 307" --> orgao
  painel --> db[(PostgreSQL)]
  site --> db
  painel -- "publicou: limpar cache do órgão" --> site
```

### 3.1 Super Admin (`/super-admin`)

- **Implantação de órgão:** cria a organização (nome, CNPJ, slug), escolhe o
  Template Base e a versão, liga os módulos do contrato, cadastra domínios e
  convida o primeiro admin da Câmara.
- **Contratos:** status (`IMPLANTACAO`, `ATIVO`, `SUSPENSO`, `BLOQUEADO`,
  `ENCERRADO`), vigência, módulos contratados e os contatos do contrato (gestor e
  fiscal indicados pela Câmara). Órgão público paga por contrato e nota fiscal,
  então não há gateway de pagamento.
- **Suspensão** (regra que vai no contrato):
  - **Dias 0 a 30:** tudo continua funcionando (painel, vitrine, Ouvidoria e
    e-SIC). Nada aparece para o cidadão.
  - **Avisos formais nos dias 0, 10, 20 e 30** (o último confirma o bloqueio):
    e-mail para o gestor e o fiscal do contrato e para os admins do órgão, e uma
    faixa no painel com o botão "Estou ciente".
  - **Respaldo:** cada aviso fica registrado com data e hora, destinatários,
    conteúdo e situação da entrega do e-mail; cada "Estou ciente", com usuário e
    horário. Esses registros não podem ser editados nem apagados e entram no
    `exportar-orgao`.
  - **Dia 30:** status `BLOQUEADO`. O painel é bloqueado e a vitrine mostra uma
    página neutra de indisponibilidade com os contatos oficiais do órgão
    (telefone, e-mail, endereço). Protocolos de Ouvidoria e e-SIC ainda abertos
    seguem no export, porque a Câmara continua responsável por respondê-los.
  - O Super Admin pode prorrogar o prazo numa negociação; a prorrogação também
    fica registrada e gera aviso.
  - Reativar o contrato devolve tudo na hora: nem a suspensão nem o bloqueio
    apagam dados.
  - No encerramento, os dados são entregues (`exportar-orgao`) e eliminados no
    prazo do contrato.
  - **Base legal (revisar com advogado):** nos contratos da Lei 14.133, a empresa
    só pode suspender a execução por falta de pagamento quando o atraso passa de
    2 meses da nota fiscal (art. 137, §2º, IV, e §3º, II). A contagem dos 30
    dias deve começar depois disso.
- **Domínios próprios:** cadastro, verificação de DNS, certificado e domínio
  canônico.
- **Auditoria global e suporte:** logs de todos os órgãos e entrada no painel de
  um órgão para suporte (impersonação), sempre registrada na auditoria
  **daquele** órgão.
- **Proteções:**
  - só o papel `SUPER_ADMIN` entra, com 2FA obrigatório;
  - toda página e Server Action confere o papel no servidor (o proxy não basta);
  - órgãos só nascem aqui: `allowUserToCreateOrganization: false` no Better Auth;
  - camada extra: Cloudflare Access na rota `/super-admin`, restrita à equipe
    (o Zero Trust já é usado no túnel de VG).

### 3.2 Painel do Órgão (`app.<plataforma>`)

- Mesmo login para todos os órgãos. A sessão carrega a organização ativa; quem
  tem acesso a mais de um órgão troca num seletor.
- **White-label:** depois do login, o topo mostra o brasão e o nome do órgão ativo.
- **Módulos:**
  - construtor visual (Puck) no miolo das páginas (§7);
  - conteúdo: notícias, agenda de eventos e sessões, vereadores e mesa diretora,
    comissões, documentos legislativos (leis, resoluções, projetos), carta de
    serviços;
  - Ouvidoria e e-SIC com prazos legais (§6);
  - transparência: links e arquivos obrigatórios (§9);
  - configurações do órgão (identidade, tema, menu), usuários e papéis,
    auditoria do órgão, LGPD.
- Cookie de sessão **host-only** no domínio do painel, `noindex` e CSP rígida.

### 3.3 Vitrine Pública (`apps/site`)

- **Não contém código de login nem do painel.** Assim é impossível expor a gestão
  num domínio de órgão por engano.
- `proxy.ts` identifica o órgão pelo **host** e reescreve para `/[host]/...`;
  `/admin` e `/login` redirecionam (307) para `app.<plataforma>/login?dominio=<host>`
  (variável `PAINEL_URL`). *(Já implementado no esqueleto.)*
- Páginas geradas e cacheadas por host, inclusive na borda (Cloudflare): sem
  sessão, nada impede o cache.
- Formulários do cidadão (Ouvidoria, e-SIC, LGPD) são Server Actions na própria
  vitrine: o órgão vem do host, nunca de campo de formulário. Mantêm os padrões
  de VG: consentimento, auditoria, rate limit e Turnstile.
- **Por que um domínio só para as vitrines:** se elas ficassem em
  `camarax.<plataforma>`, ao lado de `app.<plataforma>`, o navegador trataria
  tudo como o mesmo site, e a proteção SameSite dos cookies do painel não valeria
  contra páginas dos portais. É o motivo de existirem `myshopify.com` e
  `github.io`.

### 3.4 Pacotes

| Pacote | Conteúdo | Quando |
|---|---|---|
| `packages/ui` | Tema, acessibilidade, componentes base | Já existe |
| `packages/db` | Schema Prisma, migrations, RLS, `comOrgao`, PostgreSQL embutido para desenvolvimento e testes | Já existe |
| `packages/auth` | Configuração do Better Auth (`organization`, `admin`, `twoFactor`); só o painel importa | Já existe (login na Fase 2) |
| `packages/blocos` | Blocos do construtor: editados no painel, renderizados na vitrine | Fase 6 |

Outros pacotes surgem quando houver código de fato compartilhado.

### 3.5 Pré-visualização e publicação

- A pré-visualização acontece **dentro do painel**: o construtor já mostra a
  página como ela vai ficar, e o preview de uma notícia usa o mesmo componente
  da vitrine.
- **Construtor (Fase 6b):** a prévia é a própria vitrine numa moldura (rota
  `/previa`). O painel manda o rascunho por `postMessage` (só da origem do painel
  para a da vitrine, e de volta), e a vitrine desenha com os mesmos blocos e dados da
  página inicial, por uma Server Action que devolve JSX. A vitrine continua sem ler
  o rascunho no banco e sem sessão; só `/previa` aceita moldura, e só do painel.
- **Hoje (Fase 4):** a vitrine renderiza a cada acesso, sem cache de dados, então o
  que o painel publica aparece na hora e não há o que revalidar. O cache abaixo
  entra quando o volume pedir (pergunta 3 do §14).
- Ao publicar, o painel chama `/api/revalidar` na vitrine (requisição assinada
  com HMAC) com as tags do órgão (`t:{orgId}:noticias`). A vitrine chama
  `revalidateTag(tag, { expire: 0 })` quando a mudança precisa aparecer na hora e
  `revalidateTag(tag, 'max')` no resto. Se o HTML estiver cacheado na Cloudflare,
  purga também lá.

## 4. Isolamento multi-tenant

1. **De onde vem o órgão:**
   - Vitrine: do host (consulta em `Dominio`).
   - Painel do Órgão: da organização ativa na sessão (vínculo conferido pelo
     Better Auth).
   - Super Admin: do órgão escolhido na tela, com o papel `SUPER_ADMIN` conferido.
   - Nunca de entrada do cliente.
2. **Transação por órgão:** todo acesso a dados de órgão passa por
   `comOrgao(orgaoId, tx => ...)`, que abre uma transação e fixa `app.orgao_id`
   com `set_config(..., true)` (vale só dentro da transação, então não vaza para a
   próxima requisição na mesma conexão). Fora dela, o papel da aplicação vê as
   tabelas com órgão vazias: o erro é sempre "não achou", nunca "achou o de outro".
3. **RLS no Postgres:** em toda tabela com `orgao_id`, RLS ligado e forçado, com a
   política `orgao_id = current_setting('app.orgao_id', true)` para leitura e
   escrita. Quatro papéis no banco:
   - `portal_owner`: dono das tabelas; só roda migrations;
   - `portal_app`: Painel do Órgão; sujeito ao RLS e só com as permissões
     necessárias (ex.: só lê `contrato` e `dominio`; em `orgao_config`, só altera
     as colunas de contato, atendimento, redes, texto "Sobre" e encarregado);
   - `portal_vitrine`: vitrine; sujeito ao RLS, **só leitura** e só das tabelas que
     ela mostra (nada de contas, sessões nem auditoria). Se a vitrine, que é pública,
     for comprometida, ninguém altera o portal de nenhum órgão. Única escrita: registrar
     o que o cidadão envia (manifestação da Ouvidoria) e numerar o protocolo; e ela só
     lê a manifestação cuja chave de consulta recebeu (política de RLS por chave);
   - `portal_plataforma`: Super Admin (`obterPrismaPlataforma`); ignora o RLS, e
     toda leitura de dados de um órgão por ele deve ficar registrada.

   Exceção: `dominio` não tem RLS, porque a vitrine precisa achar o órgão pelo
   host antes de saber qual é; só o Super Admin grava nela.
4. **Testes de vazamento** no CI, contra um PostgreSQL real: dados em dois órgãos;
   o órgão A não lê, edita, apaga nem move nada para o B. Um teste de cobertura
   falha se alguma tabela com `orgao_id` ficar sem RLS.

## 5. Modelo de dados (primeira versão)

- **Órgão = `organization` do Better Auth.** O `organization.id` é o `tenantId`
  de todo o sistema. Os dados próprios ficam em tabelas ligadas a ele:
  - `OrgaoConfig`: nome oficial, CNPJ, brasão, contato, endereço, redes, textos
    institucionais, tema, menu, Template Base e versão em uso (o que em VG está
    em `Configuracao`);
  - `Contrato`: status, vigência, módulos ligados, contatos do contrato e data
    da suspensão (de onde se contam os 30 dias);
  - `AvisoContrato`: cada aviso de suspensão (data, destinatários, conteúdo,
    entrega) e o "Estou ciente" de quem leu. Só aceita inserção;
  - `Dominio`: host, canônico, verificado em.
- **Usuários:** `user`, `member` (vínculo e papel no órgão), `invitation` e
  sessões do Better Auth. O papel global `SUPER_ADMIN` fica no próprio `user`
  (plugin `admin`).
- **Páginas do construtor:** `Pagina` (órgão, slug, título, JSON do Puck,
  rascunho ou publicada, versões).
- **Conteúdo:** notícias (versões, categorias, imagens, comentários), vereadores,
  mesa diretora, comissões, eventos e sessões, documentos legislativos (tipo,
  número, ano, ementa, data, situação, PDF), carta de serviços e mídia.
- **Atendimento:** manifestações de Ouvidoria, pedidos e-SIC e recursos, com
  **protocolo numerado por órgão e ano**. Em VG o protocolo é o `id` global, que
  revelaria o volume dos outros órgãos.
- **Transparência:** links por categoria e arquivos (categoria, competência, PDF).
- **LGPD:** catálogos legais globais (`Finalidade`, `BaseLegal`, `CategoriaDado`);
  ROPA, consentimentos e solicitações de titular por órgão.
- **Regras:** `orgao_id` também nas tabelas filhas (política de RLS simples),
  unicidades compostas (`@@unique([orgaoId, slug])`), índices começando por
  `orgao_id` e migrations versionadas com `prisma migrate` desde o início.

## 6. Ouvidoria e e-SIC

- Caixa única no painel, com triagem, responsável, histórico e resposta. Tudo
  fica no mesmo banco: o protocolo aparece no painel assim que o cidadão envia, e
  o responsável recebe aviso por e-mail. Atualização instantânea na tela (sem
  recarregar) é opcional.
- **Prazos legais contados pelo sistema**, com alertas:
  - e-SIC (LAI, art. 11): 20 dias, prorrogáveis por mais 10 com justificativa.
    Recurso (art. 15): o cidadão tem 10 dias para recorrer, e a autoridade
    superior responde em 5.
  - Ouvidoria (Lei 13.460, art. 16): 30 dias, prorrogáveis uma vez por igual
    período.
- **Por contrato:** e-SIC e Ouvidoria nativos, ou link externo para o Fala.BR (ou
  outro sistema que a Câmara já use).
- O e-SIC é módulo novo; a Ouvidoria vem de VG, incluindo a consulta protegida
  por chave.
- *Feito na 5a (Ouvidoria):*
  - Tipos da Lei 13.460 (reclamação, denúncia, sugestão, elogio, solicitação);
    pedido de informação vai para o e-SIC. Manifestação identificada (nome e e-mail)
    ou sem identificação.
  - Protocolo `OUV-{ano}-{número}` numerado por órgão e ano (tabela
    `contador_de_protocolo`, com o ano no fuso do órgão) e chave de consulta de 192
    bits, mostrada uma vez só; no banco fica o SHA-256. A consulta pede os dois e não
    diz qual errou.
  - Na vitrine, o papel `portal_vitrine` só insere (colunas do cidadão, por SQL
    explícito e sem `RETURNING`) e só enxerga a manifestação cuja chave apresentou: o
    hash vai em `app.chave_consulta` na transação, e a política de RLS esconde o resto.
    Não lista, não altera, não apaga e não lê o IP nem quem atende.
  - No painel, `portal_app` lê as do órgão e só altera as colunas do atendimento
    (situação, prazo, responsável, resposta): o texto do cidadão não muda, e nada é
    apagado. Atender é de responsável e administradores (`podeAtenderOuvidoria`)
    até existir o papel de ouvidor.
  - Atendimento: iniciar a análise (vira responsável), prorrogar uma vez por mais 30
    dias com justificativa (o cidadão lê na consulta), responder ou arquivar com
    motivo. A mudança só vale se a manifestação ainda estiver em aberto (duas pessoas
    não respondem a mesma). Cada passo vai para o histórico sem dados pessoais.
  - Caixa com filtros de situação, prazo (vencidas e as que vencem em até 5 dias),
    tipo e protocolo ou assunto; em aberto, o que vence antes aparece antes. Resumo no
    início do painel.
  - Limite de 3 envios e 30 consultas por hora por IP e órgão, na memória da vitrine
    (um container; com mais de um, vai para armazenamento compartilhado). Turnstile
    com `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` na vitrine; sem elas, desligado.
  - Ainda não: limpeza do IP depois de 6 meses (limpeza periódica, Fase 7). Os avisos
    por e-mail entraram na 5c.
- *Feito na 5b (e-SIC):*
  - Pedido identificado (LAI, art. 10): nome e e-mail obrigatórios, telefone opcional,
    e nunca o motivo (§ 3º). Protocolo `SIC-{ano}-{número}` e chave de consulta como na
    Ouvidoria (`atendimento.ts` tem o que os dois usam).
  - Resposta com uma das decisões da lei (concedido, em parte, negado, informação
    inexistente, fora da competência, não é pedido de informação, repetido), texto e PDF
    opcional. Prorrogação uma vez, por mais 10 dias, com justificativa que o cidadão lê.
  - Recurso (art. 15) pela consulta, até 10 dias depois da resposta, um por pedido; a
    autoridade superior decide em 5 (aceito, aceito em parte, negado), com PDF opcional. A
    política de RLS só aceita o recurso de pedido já respondido, e o pedido só aparece
    para quem tem a chave. Segunda instância depende do regulamento de cada município e
    fica para quando um órgão pedir.
  - Mesmo desenho de papéis da Ouvidoria: a vitrine insere só as colunas do cidadão e
    não lê de volta nome, e-mail, telefone nem IP; o painel só altera as colunas do
    atendimento. Atender é de responsável e administradores (`podeAtenderEsic`).
  - Relatório público por ano (art. 30, III) na vitrine: a função
    `estatisticas_do_esic(orgao, fuso)` roda como dono das tabelas e devolve só
    contagens. "No prazo" e tempo médio contam o dia no fuso do órgão (a resposta das
    23h em Cuiabá já é o dia seguinte em UTC).
  - Caixa com filtros (em aberto, com recurso a decidir, respondidos, todos; prazo
    vencido ou vencendo; protocolo, pedido ou nome) e resumo no início do painel. Limite
    de 3 pedidos, 30 consultas e 5 recursos por hora por IP e órgão, e Turnstile.
- *Feito na 5c (avisos e módulos por contrato):*
  - Fila de avisos no banco (`aviso_email`), gravada na mesma transação do atendimento:
    se a gravação falha, o aviso some junto. A fila guarda só o tipo, a referência e, na
    confirmação de recebimento, a chave de consulta; nome, e-mail e texto saem do
    registro na hora do envio. A vitrine só enfileira o aviso do registro cuja chave fixou
    na transação (política `vitrine_enfileira`) e não lê a fila.
  - Ao cidadão que deu e-mail: confirmação com protocolo, **chave de consulta** (decisão
    do usuário: o atendimento leva semanas e a chave não se recupera), prazo e link da
    consulta; depois, aviso de prorrogação, resposta ou arquivamento, recurso recebido e
    recurso decidido. Nunca o texto da resposta: ele fica só na consulta. A chave sai da
    fila assim que o e-mail parte (e também quando o aviso é descartado).
  - A quem atende (responsável e administradores com conta ativa): nova manifestação,
    novo pedido e novo recurso, com o link do painel e sem nome, e-mail ou texto do
    cidadão; e um alerta diário, às 7h no fuso do órgão, com o que venceu e o que vence
    em até 5 dias (um por órgão e dia, mesmo com mais de um painel no ar).
  - O envio roda no processo do painel (`instrumentation.ts`, com `ENVIAR_AVISOS=sim`),
    uma rodada por minuto: reserva os avisos (`SKIP LOCKED`), tenta de novo em 1, 5, 15 e
    60 minutos e depois de 3 em 3 horas, desiste na 8ª tentativa e descarta o que não saiu
    em 3 dias. Remetente `EMAIL_REMETENTE` (só o endereço, com o nome do órgão) e
    "responder para" com o e-mail público do órgão. SMTP por `SMTP_URL`, de qualquer
    provedor; no desenvolvimento, sem SMTP, cada e-mail vira um `.eml` em `EMAILS_DIR`.
  - Módulos por contrato, no Super Admin: Ouvidoria e e-SIC no portal ou em outro sistema
    (ex.: Fala.BR), com o link https (o banco confere). No outro sistema, a vitrine mostra
    o caminho até lá no lugar do formulário e recusa o envio direto; a consulta continua
    para os protocolos já registrados, e o painel mantém a caixa enquanto houver registros
    recebidos pelo portal. A mudança vai para o histórico do órgão.
- *Feito na 5d (solicitações do titular, LGPD art. 18):*
  - Na vitrine, em `/privacidade/solicitacao` (ligada no rodapé, no mapa do site, na
    busca e na página de privacidade): o direito pedido (confirmação e acesso,
    correção, anonimização ou eliminação, portabilidade, compartilhamentos,
    consentimento, oposição), nome, e-mail, telefone opcional e a descrição. Sem CPF:
    coleta mínima, como no VG. Protocolo `LGPD-{ano}-{número}` e chave de consulta como
    na Ouvidoria e no e-SIC; consulta em `/privacidade/solicitacao/consulta`.
  - Prazo de 15 dias corridos para todos os direitos (art. 19, II), sem prorrogação: a
    lei não prevê, e o art. 18, § 5º, deixa os demais prazos para regulamento (§14).
  - No painel, a caixa "LGPD" (responsável e administradores, `podeAtenderLgpd`, até
    existir o papel de encarregado): análise e resposta com a decisão (atendida, em
    parte, negada, sem dados, a Câmara não é a controladora), texto e PDF opcional (ex.:
    a cópia dos dados). A tela lembra de confirmar a identidade antes de entregar ou
    alterar dados; a consulta orienta a peticionar à ANPD (art. 18, § 1º).
  - Mesmo desenho de papéis da Ouvidoria e do e-SIC. Avisos: confirmação com a chave e
    aviso de resposta ao titular; solicitação nova a quem atende e ao e-mail do
    encarregado (art. 41, § 2º, I). Os prazos da LGPD entram no alerta diário.
  - `npm run auth:admin` cria a administradora de teste da Câmara de Teste (só em
    desenvolvimento); rodar de novo desliga a verificação em duas etapas dela.

## 7. Templates, construtor e acessibilidade (eMAG)

- Um **Template Base** (ex.: Template Câmara v1) tem duas partes:
  - **Shell (código, compartilhado):** barra de acessibilidade, atalhos,
    cabeçalho com brasão e busca, menu, rodapé com os links obrigatórios
    (Ouvidoria, e-SIC, transparência, carta de serviços, LGPD/encarregado,
    acessibilidade, mapa do site), VLibras e aviso de cookies. **Não é copiado:**
    todos os órgãos daquele template usam o mesmo código, então uma correção de
    acessibilidade chega a todos de uma vez.
  - **Páginas iniciais (dados):** home e páginas institucionais montadas com
    blocos, mais menu e acesso rápido padrão. Na implantação, são **copiadas**
    para o órgão, que passa a editá-las no construtor.
- **Nova versão do template:** cada órgão fica na versão em que está até migrar
  (por enquanto, com ajuda da WWS); o shell de uma versão continua no código
  enquanto houver órgãos nela.
- **Construtor (Puck):** só edita as zonas de conteúdo que o template define, com
  blocos pré-aprovados. Os primeiros saem das seções da home de VG: destaques,
  acesso rápido, últimas notícias, agenda, mesa diretora, vídeos, mapa, texto
  rico e mural de licitações.
- **Tema por órgão:** o órgão escolhe a cor primária e a de destaque; a casca
  injeta variáveis CSS (`--cor-primaria`, `--cor-primaria-texto`,
  `--cor-primaria-forte`, `--cor-destaque`...) e o Tailwind 4 gera as utilities a
  partir delas. `temaAcessivel` (`packages/ui`) escolhe o texto branco ou preto
  sobre cada cor e escurece a primária para links sobre branco, sempre com
  **contraste mínimo de 4,5:1**; a tela "Identidade e tema" do Super Admin mostra as razões
  calculadas pela mesma função (6d).
- **Preferências de leitura:** fonte de 87,5% a 200% e alto contraste (preto,
  amarelo e ciano), guardados no navegador e aplicados por um script no `<head>`
  antes da primeira pintura. Atalhos do eMAG: 1 (conteúdo), 2 (menu), 4 (rodapé);
  o 3 fica reservado para a busca.
- *Feito na 6a (página inicial por blocos):*
  - `packages/blocos`: os blocos do Câmara v1 (abertura com a agenda, acesso rápido,
    últimas notícias, agenda, Mesa Diretora com o atendimento, texto), cada um com as
    propriedades conferidas por esquema e valores padrão, e a página inicial padrão,
    no formato de dados do Puck. Bloco desconhecido é ignorado; propriedade com
    defeito vira o padrão; link de bloco é página do portal ou https completo.
  - Tabela `pagina` (órgão e slug únicos): `publicado` (o que a vitrine mostra) e
    `rascunho` (só o painel lê: a vitrine não tem permissão na coluna). Na implantação,
    a página inicial do template é copiada para o órgão; quem foi implantado antes usa
    a padrão até ter a sua.
  - Na vitrine, o desenho dos blocos é código do template
    (`templates/camara/v1/blocos/`): cada bloco busca os próprios dados e some quando
    não tem o que mostrar. Sem a abertura, a página ganha um `h1` só para o leitor de
    tela. A página padrão reproduz a home anterior.
- *Feito na 6b (construtor no painel):*
  - "Página inicial" no painel abre o construtor (Puck 0.24, `@puckeditor/core`) em tela
    cheia, com a interface em português (dicionário do Puck) e sem carregar nada de fora
    (`no-external.css`). À esquerda, os blocos para incluir e a lista da página; no centro,
    a prévia; à direita, os campos do bloco escolhido, com subir, descer, duplicar e
    remover.
  - **Decisão do usuário:** toda a equipe do órgão edita o rascunho; só responsável e
    administradores (que entram com 2FA) publicam.
  - A prévia é a própria vitrine numa moldura (§3.5): mesmo cabeçalho, rodapé, cores e
    dados; o clique num bloco da prévia escolhe o bloco no construtor; larguras de
    celular, tablet e computador.
  - Rascunho salvo sozinho a cada pausa, com conferência de conflito: se outra pessoa
    salvou no meio, nada é gravado por cima e a tela pergunta o que fazer. Publicar confere
    os blocos (`problemasDaPagina`: título vazio, link inválido, texto vazio, mais de uma
    abertura) e grava a página normalizada; cada publicação vira uma versão (tabela
    `pagina_versao`), que volta como rascunho. Publicar, descartar e restaurar ficam no
    histórico; salvar o rascunho, não.
  - A vitrine e o painel deixam de aparecer dentro de outros sites (`frame-ancestors`);
    só a prévia aceita moldura, e só do painel.
- *Feito na 6c (blocos de vídeo, mapa e destaques):*
  - **Decisões do usuário:** mapa do Google Maps (na validação, o usuário trocou o
    OpenStreetMap pelo Google); destaques em cartões lado a lado, de 1 a 4, sem carrossel; vídeo
    só do YouTube, com capa opcional da biblioteca. Vídeo e mapa só carregam depois do clique:
    YouTube e Google registram quem acessa, e o aviso de cookies promete que não há
    rastreamento (a página de privacidade avisa).
  - **Vídeo:** endereço do YouTube (watch, youtu.be, live, shorts); na vitrine, a capa (ou um
    cartão com o título) e o botão "Assistir ao vídeo", que só então carrega a moldura do
    `youtube-nocookie.com`; o link "Assistir no YouTube" fica para quem prefere.
  - **Mapa:** o Google Maps procura o endereço do bloco ou, vazio, o dos dados do órgão;
    coordenadas opcionais marcam o ponto exato (a conferência pega latitude e longitude
    trocadas, que caem fora do Brasil). Na vitrine, o botão "Mostrar o mapa" carrega a moldura;
    o endereço e os links "Traçar a rota" e "Abrir no Google Maps" funcionam sem ela. Sem
    chave, a moldura usa o formato de incorporação que dispensa chave; com
    `GOOGLE_MAPS_EMBED_KEY` na vitrine, a Maps Embed API oficial.
  - **Destaques:** cada cartão com imagem, descrição da imagem (obrigatória, eMAG), título,
    texto e link opcionais. No construtor, o campo de imagem envia uma nova (mesmo
    processamento das outras telas) ou escolhe uma já enviada pelo órgão (biblioteca).
  - A imagem fica no bloco pela chave do arquivo; ao publicar, o painel confere no banco que
    cada uma existe, é imagem e é do órgão (`imagensDaPagina` e `imagensPorChave`). A
    limpeza de arquivos sem uso (Fase 7) precisa olhar também as chaves dentro das páginas.
- *Feito na 6d (garantias):*
  - **Decisões do usuário:** a tela de identidade e tema do Super Admin entra na 6d; o texto
    rico sanitizado vira uma etapa própria, a 6e.
  - **Identidade e tema (Super Admin):** brasão enviado pela tela (mesmo processamento das
    outras imagens; a vitrine usa a versão de 480 px), no lugar do endereço cadastrado antes,
    que continua valendo enquanto não houver envio; cores primária e de destaque com prévia
    ao vivo e as razões de contraste (texto sobre a primária, links na cor forte sobre o
    fundo claro e sobre o branco, texto sobre o destaque), calculadas por `temaAcessivel`, a
    mesma da vitrine. Como o texto sai preto ou branco e a primária escurece para os links,
    toda cor passa de 4,5:1; os números ficam à vista. Salvar confere que o brasão é imagem
    do próprio órgão e registra a alteração no histórico (`orgao.identidade_alterada`). O
    painel do órgão continua sem permissão nessas colunas.
  - **Construtor:** a lista "Blocos da página" virou uma lista numerada com botões de
    escolher, subir e descer em cada bloco, que funcionam no teclado e no leitor de tela, sem
    precisar arrastar (WCAG 2.2, 2.5.7). O foco acompanha o bloco que mudou de lugar, e o
    leitor de tela ouve a posição nova. Corrigido também: desfazer uma alteração (voltar ao
    que já estava salvo) deixava o aviso "Alterações ainda não salvas" no cabeçalho.
  - **Axe no CI:** `npm run test:acessibilidade` sobe um banco descartável com o seed e a
    vitrine já construída, e confere com o axe (WCAG 2.2, níveis A e AA) as páginas do
    Template Câmara v1: as 21 páginas fixas (com a de "não encontrada"), uma notícia, um
    vereador e um documento, e 5 páginas com alto contraste e fonte em 200%. O teste pediu
    uma correção: os botões de fonte e o link do nome do órgão no cabeçalho trocaram o
    `aria-label` por texto escondido, para o nome acessível conter o texto que aparece
    (WCAG 2.5.3).
  - **Banco:** o teste da vitrine mostrou o aviso do pg sobre consulta simultânea na mesma
    conexão (o pg 9 recusa). Vinha do Prisma, que busca as relações de um `include` em
    paralelo dentro da transação do órgão. Agora as consultas de cada transação vão ao
    banco uma de cada vez (`PrismaPgEmSequencia`, em `cliente.ts`), com um teste de
    integração que confere.
- *Feito na 6e (texto rico):*
  - **Decisões do usuário:** negrito, itálico, subtítulos (dois níveis), listas com
    marcador e numeradas, links e citação; nas notícias, no bloco Texto da página inicial, no
    texto "Sobre" da Câmara e na biografia dos vereadores. Tabelas e imagens no meio do
    texto ficam de fora.
  - **Editor no painel** (Tiptap 3, a mesma versão que o Puck já trazia): barra com os
    botões nomeados (uma `toolbar` com as setas entre os botões), Ctrl+B, Ctrl+I e Ctrl+K
    (link). O link aceita página do portal ("/agenda"), site, e-mail ou telefone; o que vem
    colado do Word ou de um site perde fonte, cor e o resto da formatação.
  - **Limpeza:** o servidor lê o HTML com uma lista do que é permitido
    (`@portal/ui/texto-rico`, com o htmlparser2) e grava o HTML canônico; script, estilo,
    eventos, imagens, molduras e links como `javascript:` somem. A camada do banco limpa de
    novo ao gravar, e a vitrine desenha a partir da mesma leitura, sem innerHTML. Link para
    fora do portal ganha o ícone e "(site externo)".
  - **Texto de antes:** nada foi convertido no banco. Texto sem marcação continua valendo
    (cada trecho separado por linha em branco vira um parágrafo, como antes); ao abrir no
    editor, já aparece assim, e salvar sem mudar nada não vira alteração no histórico.
  - A busca da vitrine procura no texto da notícia sem as marcações. Na biografia e no bloco
    Texto com título, os subtítulos ficam um nível abaixo do título da seção.
  - Corrigido também no construtor: descartar um rascunho criado na mesma visita não fazia a
    tela voltar à página publicada (a data de atualização da página entrou na chave que
    recomeça o construtor).
  - O bloco "mural de licitações", citado no começo desta seção, ainda não existe.
- *Redesenho dos blocos (2026-12-10, pedido do usuário: "blocos sem vida"):*
  - **Direção:** institucional com camadas. O padrão geométrico são os arcos do plenário
    (anéis finos que saem do canto, como as bancadas). Fonte de texto Public Sans; a Source
    Serif 4 fica nos títulos principais. A cor de destaque do órgão vai só nos botões
    principais e nas etiquetas.
  - **Abertura:** a faixa termina numa curva suave. O cartão dos próximos eventos pode
    flutuar sobre ela, invadindo o branco de baixo. Fundo à escolha: sólido, gradiente ou
    padrão geométrico. O gradiente e os arcos só se afastam da cor do texto, então o
    contraste do tema nunca piora.
  - **Últimas notícias:** grade mista (bento, a principal em 2×2 com a foto e o texto sobre
    um véu escuro), lista vertical ou carrossel horizontal (rolagem nativa com encaixe,
    setas opcionais, sem passar sozinho). A grade usa container queries em rem e
    acompanha a fonte de 200%.
  - **Blocos novos:** Números (1 a 6, com contagem ao aparecer; os números de exemplo não
    publicam) e Banner de campanha (foto escurecida ou a cor da Câmara, com botão).
    Destaques ganham etiqueta ("PNTP 2026").
  - **Movimento:** cartões sobem 4 px no hover; botões encolhem ao toque; blocos aparecem
    ao rolar e números contam. É CSS com um observador pequeno, sem biblioteca de animação.
    Nada disso roda com movimento reduzido, e sem JavaScript tudo já aparece.
  - **Teste:** o seed monta na Câmara de Exemplo (só em banco novo) uma página com os blocos e
    as opções que a padrão não usa, e o axe confere essa página, inclusive com alto
    contraste e fonte em 200%.
- **Garantias no conteúdo:** imagem sem texto alternativo não publica (6c), contraste do
  tema à vista no Super Admin e testes automáticos (axe) do template no CI (6d), texto rico
  limpo por uma lista do que é permitido (6e).

## 8. Autenticação (Better Auth, só no painel)

- Plugin `organization`: órgão, vínculos, papéis, convites e organização ativa
  na sessão. Criação de órgão restrita ao Super Admin.
- Plugin `admin`: papel global `SUPER_ADMIN`, bloqueio de contas e impersonação
  para suporte.
- Plugin `twoFactor`: obrigatório para o Super Admin e para quem é admin em
  qualquer órgão (a exigência é da conta). Quem ainda não ativou cai em
  `/conta/seguranca` antes de usar o painel. Aplicativo autenticador (TOTP) com QR
  code e chave manual, 10 códigos de recuperação de uso único, opção de confiar
  no dispositivo por 30 dias e bloqueio temporário depois de tentativas erradas.
  Para admins, o 2FA não pode ser desativado; só gerar novos códigos.
- **Papéis no órgão:** `ADMIN`, `EDITOR` (comunicação), `LICITACOES` (publicador de
  licitações), `OUVIDOR`, `LEITOR`.
- **Limite de tentativas:** login e cadastro rodam no navegador pelo cliente do
  Better Auth, passando por `/api/auth`, onde vale o limite de tentativas (as
  chamadas `auth.api.*` feitas no servidor não têm limite).
- **Cadastro só por convite:** um hook recusa cadastro de e-mail sem convite
  pendente e válido. Na implantação, o Super Admin (que não é membro do órgão)
  grava o convite direto na tabela do Better Auth; o aceite passa pela API, que
  confere e-mail, validade e status. O link do convite aparece no Super Admin
  para ser enviado à pessoa (o envio por e-mail vem depois).
- **Órgão não se autogerencia:** criar, excluir e alterar a organização (o slug é
  o endereço da vitrine) é só com o Super Admin.
- **Super admin:** criado por `npm run auth:superadmin`, pelo adaptador interno do
  Better Auth (fora da regra do convite).
- `?dominio=` no login só muda a tela (brasão do órgão) quando o domínio está
  cadastrado.

## 9. Transparência

- **MVP:** links por categoria (portal contábil, folha, licitações) e upload dos
  arquivos obrigatórios, com categoria e competência.
  - *Feito na vitrine (3c):* `ItemTransparencia` com seções fixas do template
    (receitas e despesas, licitações e contratos, pessoal, planejamento e prestação
    de contas, outras), link externo ou arquivo (formato, tamanho, período e data) e
    uma seção fixa com as páginas da atividade legislativa.
  - *Feito no painel (4c):* cadastro por seção, com PDF enviado (tabela `arquivo`)
    ou link externo; o conteúdo migrado com link continua valendo. O banco exige um
    dos dois (CHECK `item_transparencia_link_ou_arquivo`).
  - *Uma página por seção (dezembro de 2026, depois da importação de Poconé):* com
    centenas de itens reais, os cartões da página única cresciam sem limite.
    `/transparencia` virou índice (um cartão por seção com item publicado, com o total e
    a data mais recente), e cada seção tem página própria, `/transparencia/{slug}`
    (`receitas-e-despesas`, `licitacoes-e-contratos`, `pessoal`,
    `planejamento-e-prestacao-de-contas`, `outras-informacoes`): 20 itens por página,
    filtro por ano e palavra quando passa de uma página e a lista das outras seções ao
    lado. Ordem: a do painel e depois os mais recentes, pelo ano da data ou, sem data,
    do ano escrito na referência ou no título (o conteúdo migrado quase nunca tem data).
    As seções entram no mapa do site e na busca ("licitações" leva à seção), e o "Ver
    no portal" do painel abre a seção do item.
- **Depois:** adapters de ERP (`TransparenciaProvider`) para exibir os dados
  dentro do portal, começando pelo Fiorilli SCPI, que VG já integra. Ficam como
  módulo opcional por contrato.

## 10. Infraestrutura (VPS)

- Containers: `painel`, `site`, `db` (Postgres 17) e `tools` (migrations e
  scripts). Imagens `standalone` do Next.
- **Desenvolvimento e testes sem Docker:** PostgreSQL 17 embutido
  (`embedded-postgres`), sempre em UTF-8. Os papéis do banco são criados por
  `criarPapeis` (`packages/db/src/papeis.ts`), como superusuário; em produção, com
  senhas próprias. É idempotente e precisa rodar **antes** das migrations sempre que
  surgir um papel novo (a migration da 4a já concede permissões ao `portal_vitrine`).
  O banco local roda `criarPapeis` a cada partida.
- **Arquivos enviados:** volume `/dados/arquivos` (variável `ARQUIVOS_DIR`), gravado pelo painel e montado na vitrine de preferência só leitura (`:ro`), com dono uid 1001 (usuário dos containers). Entra no backup junto com o banco. Depois do piloto, S3/R2 implementando a mesma interface (`packages/arquivos`).
- **Tamanho do envio:** o painel aceita até 22 MB por formulário (PDF de 20 MB mais os outros campos; `next.config.ts`). O proxy da frente precisa aceitar o mesmo (no nginx, `client_max_body_size 22m`), senão o envio é cortado antes de chegar ao painel.
- **Domínios** (a registrar):
  - `app.<plataforma>`: Painel do Órgão e Super Admin;
  - `*.<vitrines>`: endereços padrão das vitrines, com DNS e certificado curinga;
  - domínios próprios dos órgãos (`.leg.br`, `.gov.br`) apontando para a vitrine.
- **Entrada de tráfego (§14):**
  - *Cloudflare Tunnel + Cloudflare for SaaS:* modelo atual de VG (nenhuma porta
    aberta, CDN, proteção DDoS); domínios dos órgãos como custom hostnames, com
    certificado emitido pela Cloudflare. Verificar custo por hostname.
  - *Caddy com on-demand TLS:* certificados Let's Encrypt na hora; exige portas
    80/443 e o endpoint `ask`, que só autoriza hosts cadastrados.
- **Turnstile:** cada domínio precisa estar cadastrado no widget (verificar
  limite do plano ou automatizar via API). Hoje a vitrine lê uma chave só
  (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`); sem elas, o anti-robô fica desligado.
- **E-mail:** `noreply@` da plataforma com `Reply-To` do órgão. SMTP de qualquer
  provedor (`SMTP_URL` no painel), com SPF, DKIM e DMARC no domínio da plataforma quando
  ele existir. Os avisos saem do container do painel (`ENVIAR_AVISOS=sim`); a vitrine não
  tem credencial de SMTP.
- **Backups:** um backup do banco inteiro; o script `exportar-orgao` restaura ou
  devolve os dados de um órgão (também no fim de contrato).
- **Observabilidade:** Sentry com tag do órgão nos dois apps.

## 11. O que vem do portal de Várzea Grande

O portal de VG continua no próprio repositório, em produção. Quando o SaaS estiver
pronto, VG vira um órgão da plataforma, com migração de conteúdo como as outras
Câmaras.

| Portar (reescrevendo para multi-tenant) | Não portar |
|---|---|
| Barra e preferências de acessibilidade, VLibras, cabeçalho, menu e rodapé → shell do Template Câmara v1 | `Configuracao` de linha única |
| Seções da home → blocos do construtor | Textos, cores e brasão de VG |
| Notícias, vereadores, mesa diretora, comissões, eventos, carta de serviços | NextAuth v4 (troca pelo Better Auth) |
| Ouvidoria (consulta por chave), LGPD (ROPA, consentimentos, solicitações, anonimização), auditoria | `revalidatePath` com caminhos fixos |
| Mídia: upload, processamento, lixeira, GC, interface `MediaStorage` | Contingência estática na Vercel |
| Scripts de migração do Portal Modelo → kit de migração | Histórico do Git |
| Schemas Zod e padrão de testes de integração | |
| Fiorilli → adapter de transparência (depois do MVP) | |

**Módulos novos** (não têm tabela no banco de VG): e-SIC, documentos legislativos,
sessões, páginas do construtor, contratos e domínios.

Não confundir com `portal-legislativo-template`: é uma reescrita enxuta de
referência (10 models, dados fictícios), não a fonte do SaaS.

## 12. Implantação de uma nova Câmara (no Super Admin)

1. Criar o órgão: organização, CNPJ, slug, Template Base e versão, módulos do
   contrato. As páginas iniciais do template são copiadas e a vitrine já responde
   em `{slug}.<vitrines>`.
2. Convidar o primeiro admin da Câmara.
3. Migração manual do conteúdo com o kit de migração.
4. Revisão de conteúdo e de acessibilidade com a Câmara.
5. Domínio próprio: a Câmara aponta o DNS, a plataforma verifica, emite o
   certificado e marca o domínio canônico.
6. Contrato `ATIVO`.

## 13. Roteiro em fases

| Fase | Entrega | Pronto quando |
|---|---|---|
| 0. Repositório *(feito)* | Monorepo (`painel`, `site`, `ui`), proxy por host, redirecionamento `/admin`, CI (lint, typecheck, testes, build, imagens Docker), Dockerfiles dos dois apps | CI verde e os dois apps sobem em containers |
| 1. Banco multi-tenant *(feito)* | `packages/db`, migrations, tabelas do Better Auth, `OrgaoConfig`/`Contrato`/`Dominio`, `comOrgao`, RLS, testes de vazamento; vitrine resolve host → órgão (404 se desconhecido) | Dois órgãos de teste isolados no banco |
| 2. Acesso e Super Admin *(feito)* | Better Auth (`organization`, `admin`, `twoFactor`), login, cadastro só por convite, 2FA obrigatório para admins, seletor de órgão, white-label; Super Admin: implantar órgão, convidar admin, status do contrato. Ficam para depois: módulos por contrato (Fase 5, quando existirem), impersonação e auditoria das ações do Super Admin (Fase 4) | A WWS implanta um órgão de teste e o admin dele entra no painel |
| 3. Vitrine *(feito)* | **3a (feita):** casca do Template Câmara v1 (atalhos, barra de acessibilidade, cabeçalho, rodapé, VLibras, aviso de cookies), tema por órgão com contraste garantido, páginas início, sobre, acessibilidade, privacidade e mapa do site. **3b (feita):** notícias (lista paginada e página da notícia; rascunho e agendada não aparecem), vereadores, mesa diretora (cargos em texto livre, cada regimento tem a sua composição) e comissões, com dados de exemplo no seed. **3c (feita):** agenda (calendário do mês no fuso do órgão, eventos de vários dias, transmissão), documentos legislativos (tipos de cada Câmara, filtros por tipo, ano e número ou palavra, endereço permanente `/documentos/{tipo}/{ano}/{numero}`), transparência (links e arquivos por seção, com formato e tamanho) e busca sem acentos em todo o conteúdo público (atalho 3 do eMAG no cabeçalho). Links e arquivos do seed apontam para endereços `.test` fictícios até a mídia da Fase 4 | Duas vitrines lado a lado, cada uma com identidade própria |
| 4. Conteúdo no painel *(feito)* | **4a (feita):** papel `portal_vitrine` só de leitura, auditoria (na mesma transação da alteração, só inserção, com IP; inclui as ações do Super Admin) e tela de histórico para responsável e administradores; menu do Painel do Órgão; notícias (rascunho, publicação, agendamento, arquivo, exclusão com a notícia guardada no histórico) e categorias; `npm run auth:membro` cria uma conta de teste. **4b (feita):** pacote `@portal/arquivos` (armazenamento em disco atrás de uma interface, pronta para S3/R2; tipo conferido pelo conteúdo; SVG recusado), tabela `arquivo` com RLS (o painel só insere e lê, a vitrine só lê), imagens recodificadas com o `sharp` sem metadados (tira a localização de GPS das fotos) e com versões WebP de 480, 960 e 1600 px para o `srcset`, foto da notícia com descrição obrigatória e crédito, prévia no painel por rota com sessão e arquivos na vitrine em `/arquivos/{chave}/{nome}` (chave aleatória de 128 bits, cache imutável). Arquivo sem uso fica guardado por enquanto: a limpeza periódica entra na Fase 7. **4c (feita):** agenda (eventos com início e término no fuso do órgão, tipo com sugestões, transmissão só em https, lista de próximos e passados), documentos legislativos (número e ano únicos por tipo, ementa, data, situação e autoria; texto integral em PDF enviado ou link externo, com o formato e o tamanho do conteúdo migrado mantidos enquanto o link não muda) e seus tipos (renomear não muda o endereço permanente; tipo com documentos não é excluído), transparência (seções, referência, data, ordem; PDF ou link) e resumo de tudo na página inicial do painel. PDF de até 20 MB, conferido pelo conteúdo; arquivo em uso não pode ser apagado (chave estrangeira sem ação). Publicar e tirar do ar ficam no histórico. **4d (feita):** vereadores (foto enviada no lugar da foto do conteúdo migrado, decorativa porque o nome aparece ao lado; biografia e contato do gabinete; em exercício ou fora do mandato), Mesa Diretora (cargo em texto livre, um por vereador, só em exercício), comissões (membros com função, na ordem presidente, vice, relator e membros; renomear não muda o identificador) e dados do órgão (contatos, atendimento, redes oficiais conferidas pelo domínio de cada rede, texto "Sobre" e encarregado de dados) só para responsável e administradores. No banco, o painel só altera essas colunas de `orgao_config` (permissão por coluna): identidade e tema ficam com o Super Admin. Texto das notícias em parágrafos, como em VG (o editor de texto rico veio na 6e). Sem cache na vitrine por enquanto (§3.5) | Publicação no painel aparece na vitrine |
| 5. Ouvidoria e e-SIC *(feito)* | **5a (feita):** Ouvidoria nativa: formulário e consulta por protocolo e chave na vitrine, caixa de entrada e atendimento no painel (análise, prorrogação, resposta e arquivamento), prazos da Lei 13.460 e histórico (§6). **5b (feita):** e-SIC nativo (LAI): pedido identificado e sem motivo, 20 dias mais 10, resposta com a decisão e PDF, recurso em 10 dias decidido em 5 e relatório público por ano (§6). **5c (feita):** avisos por e-mail ao cidadão (com a chave na confirmação) e a quem atende, alerta diário de prazos e módulos por contrato (no portal ou em outro sistema, como o Fala.BR), com a fila no banco e o envio no painel (§6). **5d (feita):** solicitações do titular (LGPD, art. 18): pedido identificado com o direito do art. 18, protocolo e chave, resposta em 15 dias com a decisão e PDF, aviso ao encarregado, e `npm run auth:admin` para testar as telas de administrador (§6). | Ciclo completo: cidadão envia, servidor responde no prazo |
| 6. Construtor e templates *(feito)* | **6a (feita):** `packages/blocos` (blocos do Câmara v1 com propriedades conferidas e padrões, página inicial padrão), tabela `pagina` (publicado e rascunho; a vitrine só lê o publicado), página inicial copiada na implantação e home da vitrine montada pelos blocos (§7). **6b (feita):** construtor no painel (Puck restrito aos blocos aprovados), prévia na própria vitrine, rascunho salvo sozinho, publicação por responsável e administradores e versões (§7). **6c (feita):** blocos de vídeo (YouTube só depois do clique, capa opcional), mapa (Google Maps, também só depois do clique) e destaques com imagem (biblioteca de imagens no construtor), §7. **6d (feita):** identidade e tema no Super Admin (brasão enviado, cores com o contraste à vista), lista dos blocos acessível no construtor e axe no CI (§7). **6e (feita):** texto rico (negrito, itálico, subtítulos, listas, links e citação) nas notícias, no bloco Texto, no "Sobre" e nas biografias, limpo por uma lista do que é permitido (§7). | Uma Câmara monta a home sem tocar em código |
| 7. Domínios e operação | Domínios da plataforma e das vitrines registrados, domínio próprio com TLS, Turnstile multi-domínio, suspensão de contrato (30 dias, avisos a cada 10 dias com registro), kit de migração, `exportar-orgao`, Sentry, runbook. Dividida em 7a (suspensão), 7b (domínios próprios), 7c (`exportar-orgao` e limpezas) e 7d (Sentry, runbook e kit de migração). **7a (feita, aguardando validação):** o Super Admin suspende o contrato e a data do bloqueio fica no contrato (30 dias, prorrogável a partir de suspenso ou bloqueado; o bloqueio manual é recusado), com os contatos do gestor e do fiscal; avisos formais nos dias 0, 10, 20 e no bloqueio, com texto e destinatários guardados em `aviso_contrato` e o "Estou ciente" em `ciencia_aviso_contrato` (só inserção), e-mail pela fila em nome da Equipe WWS e faixa no painel para responsável e administradores; o bloqueio vale sozinho no prazo (`acessoBloqueado`, a cada requisição): o painel do órgão vai para `/bloqueado` e a vitrine mostra só a página de portal indisponível com os contatos oficiais (arquivos e formulários também saem do ar); reativar devolve tudo na hora. O conteúdo do portal bloqueado nem é buscado (não vai escondido nos dados da resposta). O axe confere a página de indisponível (órgão bloqueado do seed), e `npm run contrato:simular` adianta o prazo no desenvolvimento. Ambiente de teste numa VM (`deploy/vm`: Postgres, túnel da Cloudflare e k6) com o primeiro teste de carga em 2026-12-10: 500 usuários sem erro, cerca de 100 páginas por segundo com um processo da vitrine | **Câmara piloto no ar** |
| 8. Menu e páginas do órgão | Pedido do usuário em 2026-12-12: no lugar do menu fixo do template, um menu com grupos (ex.: "Sobre a Câmara" com Carta de Serviços, História da Câmara e Perguntas frequentes), e páginas que o órgão cria e preenche. **Decisões:** menu livre a partir de um padrão (grupos e itens em dois níveis, misturando páginas prontas, páginas próprias e links externos; o rodapé continua com os links obrigatórios); páginas próprias montadas com blocos no mesmo construtor da página inicial (rascunho, prévia, publicação e versões), no endereço da raiz (`/historia-da-camara`), com os nomes das páginas prontas reservados; blocos novos: Perguntas frequentes, Documento em PDF (aparece na página, com botão de baixar; ex.: Regimento Interno), Carta de serviços e Galeria de fotos. **Etapas:** 8a páginas próprias; 8b menu com grupos e dropdown acessível; 8c blocos novos. **8a feita em 2026-12-12** (sem commit, aguardando validação): tela "Páginas" no painel (no lugar de "Página inicial"), com nova página em branco e fora do ar, endereço sugerido pelo título, mudar o endereço, tirar do ar e excluir (com o conteúdo no histórico); o construtor serve as duas (título na raiz e sem a Abertura na própria); a vitrine mostra a publicada em `/{endereço}` com o cabeçalho e os blocos, e ela entra na busca (texto dos blocos, sem acentos) e no mapa do site; banco: `publicada`, `texto_busca`, CHECK do endereço, DELETE só de página própria (política `inicial_nao_sai`), gatilho que não deixa a inicial mudar de endereço nem sair do ar, até 100 páginas próprias por órgão; seed com "História da Câmara" na Câmara de Teste. Revisão de segurança (agente) sem achado crítico ou alto; dela vieram o gatilho, o teto de páginas e o limite de blocos na prévia (que já existia desde a 6b). 8a validada pelo usuário em 2026-12-12. **8b feita em 2026-12-12** (sem commit, aguardando validação): tela "Menu do portal" no painel (responsável e administradores) para montar o menu do cabeçalho com páginas prontas, páginas próprias (pelo id) e links externos, em grupos; menu padrão do template com os grupos "A Câmara" e "Atendimento"; cabeçalho da vitrine com dropdown acessível (computador e celular); mapa do site pelo menu; coluna `orgao_config.menu` (migration `20261212180000_menu_do_portal`). Revisão de segurança (agente) sem achado crítico, alto ou médio; dela vieram a recusa de dado que não vira JSON na action e o descarte, na vitrine, de item com identificador fora do formato. Fica para depois, se precisar: conferência de edição simultânea do menu (hoje vale o último a salvar; o histórico guarda os dois) | Câmara monta o próprio portal |

Depois do piloto: SAPL (sessões, pautas, matérias, votações e normas), adapters
de transparência, storage S3/R2, PNCP, Diário Oficial, prefeituras.

## 14. Perguntas em aberto

1. **Nome comercial e domínios:** o nome do produto e os dois domínios (painel e
   vitrines), registráveis e diferentes entre si.
2. **Entrada de tráfego:** Cloudflare for SaaS ou Caddy on-demand TLS?
3. **Cache:** adotar `cacheComponents` (`'use cache'` + `cacheTag`) ou o modelo
   atual com tags?
4. **Busca:** hoje é por trecho de palavra, sem acentos (`normalizar_busca` no
   Postgres): "orçament" acha "orçamentária", mas "sessão" não acha "sessões".
   Quando o volume crescer (acervo migrado), avaliar busca textual do Postgres em
   português (`tsvector` com índice), com plurais e ordem por relevância.
5. **LGPD:** contas de usuário e acesso de suporte da WWS a dados pessoais
   (manifestações, pedidos e-SIC, solicitações do titular). Provável: a Câmara como
   controladora e a WWS como operadora, com contrato (DPA). Validar com o encarregado,
   junto com o prazo das solicitações do titular (hoje 15 dias para todos os direitos,
   sem prorrogação) e se a confirmação de identidade precisa de documento.
6. **Contrato (revisão jurídica):** SLA, cláusula de suspensão (30 dias e avisos)
   alinhada à Lei 14.133, devolução e eliminação de dados no fim do contrato,
   responsabilidade pelo conteúdo publicado.
