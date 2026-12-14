# Ambiente de teste na VM

Banco, painel, vitrine e túnel da Cloudflare numa VM com Docker. As imagens são montadas na
própria VM a partir do pacote: nada vai para registro de imagens, e o banco chega com os dados
do banco local (as câmaras importadas inclusive).

| Serviço | O que faz |
|---|---|
| `db` | Postgres 17. Na primeira partida cria os papéis (`banco/01-papeis.sh`) e restaura `dados/portal.dump`. |
| `arquivos-iniciais` | Copia `dados/arquivos` (imagens e PDFs enviados) para o volume, só se ele estiver vazio. |
| `painel` | `https://painel.<dominio>` |
| `site` | `https://<slug>.<dominio>` (ex.: `pocone.<dominio>`) |
| `cloudflared` | O túnel: a VM não abre porta nenhuma. |
| `migracoes`, `k6` | Ferramentas, só quando chamadas. |

## 1. Gerar o pacote (no Windows)

Com o banco local no ar (`npm run db:local`):

```powershell
npm run vm:pacote
```

Sai em `deploy\vm\pacote\portal-vm-AAAA-MM-DD-HHMM.tar.gz`. O script:

- confere que o banco tem as mesmas migrations do código;
- faz um dump novo e copia a pasta `.arquivos`;
- cria o `deploy\vm\.env` com senhas aleatórias e o mesmo `BETTER_AUTH_SECRET` do painel local,
  senão quem já ativou o 2FA não consegue entrar. Rodando de novo, o `.env` é mantido;
- gera o par da chave de consulta dos avisos (`AVISOS_CHAVE_PUBLICA` para a vitrine e
  `AVISOS_CHAVE_PRIVADA` para o painel), também no `.env` que já existia, se faltar.

**O pacote tem dados pessoais e senhas.** Não compartilhe nem envie para repositório.

## 2. Preparar a VM

Ubuntu Server 24.04 (ou Debian 12) 64 bits, com acesso à internet. Sugestão: 4 vCPUs, 8 GB de
RAM e 30 GB livres. O build do Next usa 2 a 3 GB de memória; com menos de 8 GB, crie uma swap:

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Docker Engine com o plugin do Compose, pelo repositório oficial (no Debian, troque `ubuntu` por
`debian` nas duas URLs):

```bash
sudo apt-get update && sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Saia e entre de novo na VM para o grupo `docker` valer.

## 3. Levar o pacote

Do Windows (o `scp` já vem no sistema), trocando usuário, IP e data:

```powershell
scp deploy\vm\pacote\portal-vm-AAAA-MM-DD-HHMM.tar.gz usuario@IP-DA-VM:~/
```

Na VM, confira o SHA-256 com o que o script mostrou e abra o pacote:

```bash
sha256sum ~/portal-vm-AAAA-MM-DD-HHMM.tar.gz
mkdir -p ~/portal && tar -xzf ~/portal-vm-AAAA-MM-DD-HHMM.tar.gz -C ~/portal
cd ~/portal/deploy/vm
```

## 4. Túnel na Cloudflare

1. No painel da Cloudflare: **Zero Trust > Networks > Tunnels > Create a tunnel > Cloudflared**.
   Dê um nome (ex.: `portal-vm`). Na tela de instalar o conector, copie o token (o texto longo
   depois de `--token`) e cole em `CLOUDFLARE_TUNNEL_TOKEN` no `deploy/vm/.env` da VM. Preencha
   também `DOMINIO`, sem `https://`.
2. Em **Public Hostname**, cadastre nesta ordem:
   - subdomínio `painel`, domínio `<dominio>`, tipo `HTTP`, URL `painel:3000`;
   - subdomínio `*`, domínio `<dominio>`, tipo `HTTP`, URL `site:3001`.

   A regra do painel precisa ficar acima da curinga, senão a curinga pega o painel também.
3. Em **DNS > Records**, confira se existe o registro `*`. Se não existir, crie um CNAME `*`
   apontando para `<ID-do-túnel>.cfargotunnel.com`, com o proxy ligado (nuvem laranja). O ID
   aparece na página do túnel.
4. O certificado gratuito cobre `<dominio>` e um nível abaixo dele (`pocone.<dominio>`), não
   dois (`pocone.camaras.<dominio>`).

## 5. Proteger o painel com o Cloudflare Access

Faça antes de subir. O banco vem do desenvolvimento e tem contas de teste com as senhas do
`.env.example` do repositório, a do super admin inclusive. Com o Access, só quem você liberar
chega a `painel.<dominio>`; as vitrines continuam abertas.

**Zero Trust > Access > Applications > Add an application > Self-hosted**: domínio
`painel.<dominio>`; política com ação **Allow**, incluindo **Emails** com o seu e-mail; login por
**One-time PIN**. O plano gratuito do Zero Trust basta.

## 6. Montar as imagens e subir

Um build de cada vez (cada um usa bastante memória):

```bash
docker compose build db
docker compose build painel
docker compose build site
docker compose up -d
docker compose logs -f db
```

Na primeira vez, o log do banco termina com "Banco restaurado". Depois, `docker compose ps` deve
mostrar `db` saudável e `painel`, `site` e `cloudflared` no ar.

Abra `https://painel.<dominio>` e `https://pocone.<dominio>` (também `barao-de-melgaco` e
`torixoreu`). As contas são as mesmas do banco local, com as mesmas senhas e o mesmo 2FA.

## 7. Teste de carga (k6)

O roteiro (`carga/vitrine.js`) simula cidadãos: cada um abre a página inicial de uma das três
câmaras importadas e mais 2 a 4 seções (notícias, vereadores, documentos, transparência, agenda,
busca), com pausas de 1 a 4 segundos, seguindo links reais das páginas.

| Perfil | Usuários simultâneos | Duração |
|---|---|---|
| `fumaca` | 2 | 1 min (rode sempre primeiro) |
| `media` | 30 | 8 min |
| `pico` | 100 | 8 min |
| `estresse` | até 300 | 10 min |
| `-e USUARIOS=N` | N, em rampa (metade em 2 min, N em 4 min, 5 min em N) | 10 min |

Direto na vitrine, sem a Cloudflare (mede a aplicação e o banco):

```bash
docker compose run --rm --user "$(id -u):$(id -g)" -e PERFIL=fumaca k6
docker compose run --rm --user "$(id -u):$(id -g)" -e PERFIL=media k6
docker compose run --rm --user "$(id -u):$(id -g)" -e USUARIOS=500 k6
```

Pelos endereços públicos (Cloudflare e túnel):

```bash
docker compose run --rm --user "$(id -u):$(id -g)" -e ALVO=publico -e PERFIL=fumaca k6
```

- O relatório em HTML fica em `carga/resultados/relatorio.html` e é sobrescrito a cada teste:
  renomeie para guardar. O resumo no terminal marca ✓ ou ✗ em cada critério: falhas abaixo de
  1%, 95% das páginas em menos de 2 s, verificações acima de 99%.
- Durante o teste, em outro terminal: `docker stats` (CPU e memória de cada serviço) e
  `docker compose logs -f db` (consultas acima de 500 ms).
- O k6 roda na mesma VM e disputa CPU com a aplicação: os números são um piso. Para separar,
  rode o k6 em outra máquina com `ALVO=publico`.
- Pela Cloudflare, o Bot Fight Mode e as regras de segurança podem barrar o k6 (respostas 403 ou
  503). Para o teste, crie uma regra do WAF que pule as proteções para o IP de onde o k6 sai, e
  apague depois. Teste pesado, faça direto.
- Os formulários do cidadão (Ouvidoria, e-SIC, LGPD) ficam de fora: têm limite por IP e gravariam
  dados.

## Atualizar o código

Gere um pacote novo no Windows (o `.env` e as senhas continuam os mesmos). Se só o código mudou,
`npm run vm:pacote -- --manter-dump` dispensa o banco local: leva o dump do pacote anterior. Na
VM, abra numa pasta nova (assim não sobra arquivo apagado) e leve o `.env` da anterior:

```bash
mkdir ~/portal-novo && tar -xzf ~/portal-vm-AAAA-MM-DD-HHMM.tar.gz -C ~/portal-novo
cp ~/portal/deploy/vm/.env ~/portal-novo/deploy/vm/.env
cd ~/portal-novo/deploy/vm
docker compose build painel && docker compose build site
docker compose up -d
```

O banco e os arquivos da VM continuam (os volumes são do projeto `portal`, não da pasta). Se o
código novo trouxer migration, rode `docker compose run --rm migracoes` antes do `up -d` (ainda
não testado na VM). Para recomeçar do zero com o dump do pacote novo: `docker compose down -v`
(apaga o banco, os arquivos e os e-mails da VM) e `up -d`.

## Problemas comuns

- **"defina DOMINIO no .env"** (ou outra variável): preencha o `deploy/vm/.env` da VM.
- **`db` não fica saudável:** `docker compose logs db`. Se a restauração falhou no meio, o volume
  ficou pela metade: `docker compose down -v` e suba de novo.
- **502 na Cloudflare:** o túnel está no ar, mas o serviço não. Veja `docker compose ps`, os logs
  do `painel` ou do `site` e as URLs das rotas do túnel (`painel:3000`, `site:3001`).
- **Câmara "não encontrada":** o endereço precisa ter o slug da câmara (ex.: `pocone`), e a rota
  `*` precisa existir no túnel e no DNS.
- **E-mails dos avisos:** sem SMTP, viram arquivos no volume `emails`
  (`docker compose exec painel ls /dados/emails`). Nada sai da VM. Eles levam a chave de
  consulta: a rotina diária do painel apaga os de mais de 7 dias.
- **Backup do banco da VM:** `docker compose exec db pg_dump -U postgres -Fc portal > portal-vm.dump`.
