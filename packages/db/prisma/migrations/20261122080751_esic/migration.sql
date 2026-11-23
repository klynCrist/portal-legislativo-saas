-- CreateEnum
CREATE TYPE "SituacaoDoPedido" AS ENUM ('RECEBIDO', 'EM_ANALISE', 'RESPONDIDO');

-- CreateEnum
CREATE TYPE "DecisaoDoPedido" AS ENUM ('CONCEDIDO', 'PARCIALMENTE_CONCEDIDO', 'NEGADO', 'INEXISTENTE', 'SEM_COMPETENCIA', 'NAO_E_PEDIDO', 'REPETIDO');

-- CreateEnum
CREATE TYPE "DecisaoDoRecurso" AS ENUM ('PROVIDO', 'PARCIALMENTE_PROVIDO', 'NAO_PROVIDO');

-- CreateTable
CREATE TABLE "pedido_informacao" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "situacao" "SituacaoDoPedido" NOT NULL DEFAULT 'RECEBIDO',
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "pedido" TEXT NOT NULL,
    "chave_hash" TEXT NOT NULL,
    "ip" TEXT,
    "recebido_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazo" DATE NOT NULL,
    "prorrogado_em" TIMESTAMP(3),
    "justificativa_prorrogacao" TEXT,
    "responsavel_id" TEXT,
    "responsavel_nome" TEXT,
    "decisao" "DecisaoDoPedido",
    "resposta" TEXT,
    "arquivo_id" TEXT,
    "respondido_em" TIMESTAMP(3),
    "limite_do_recurso" DATE,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedido_informacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurso_informacao" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "pedido_id" TEXT NOT NULL,
    "razoes" TEXT NOT NULL,
    "recebido_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazo" DATE NOT NULL,
    "decisao" "DecisaoDoRecurso",
    "resposta" TEXT,
    "arquivo_id" TEXT,
    "respondido_em" TIMESTAMP(3),
    "responsavel_id" TEXT,
    "responsavel_nome" TEXT,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurso_informacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pedido_informacao_chave_hash_key" ON "pedido_informacao"("chave_hash");

-- CreateIndex
CREATE INDEX "pedido_informacao_orgao_id_situacao_prazo_idx" ON "pedido_informacao"("orgao_id", "situacao", "prazo");

-- CreateIndex
CREATE INDEX "pedido_informacao_orgao_id_recebido_em_idx" ON "pedido_informacao"("orgao_id", "recebido_em");

-- CreateIndex
CREATE INDEX "pedido_informacao_arquivo_id_idx" ON "pedido_informacao"("arquivo_id");

-- CreateIndex
CREATE UNIQUE INDEX "pedido_informacao_orgao_id_ano_numero_key" ON "pedido_informacao"("orgao_id", "ano", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "recurso_informacao_pedido_id_key" ON "recurso_informacao"("pedido_id");

-- CreateIndex
CREATE INDEX "recurso_informacao_orgao_id_respondido_em_prazo_idx" ON "recurso_informacao"("orgao_id", "respondido_em", "prazo");

-- CreateIndex
CREATE INDEX "recurso_informacao_arquivo_id_idx" ON "recurso_informacao"("arquivo_id");

-- AddForeignKey
ALTER TABLE "pedido_informacao" ADD CONSTRAINT "pedido_informacao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_informacao" ADD CONSTRAINT "pedido_informacao_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurso_informacao" ADD CONSTRAINT "recurso_informacao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurso_informacao" ADD CONSTRAINT "recurso_informacao_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedido_informacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurso_informacao" ADD CONSTRAINT "recurso_informacao_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- e-SIC (Fase 5b), com o desenho da Ouvidoria (migration `ouvidoria`).
ALTER TABLE "pedido_informacao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pedido_informacao" FORCE ROW LEVEL SECURITY;
-- Painel: os pedidos do próprio órgão.
CREATE POLICY "isolamento_por_orgao" ON "pedido_informacao" TO portal_app
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
-- Vitrine: registra no órgão do host e só enxerga o pedido cuja chave apresentou.
CREATE POLICY "vitrine_registra" ON "pedido_informacao" FOR INSERT TO portal_vitrine
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
CREATE POLICY "vitrine_consulta_com_a_chave" ON "pedido_informacao" FOR SELECT TO portal_vitrine
  USING ("orgao_id" = current_setting('app.orgao_id', true)
         AND "chave_hash" = current_setting('app.chave_consulta', true));

ALTER TABLE "recurso_informacao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recurso_informacao" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "recurso_informacao" TO portal_app
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
-- Vitrine: só recorre de pedido já respondido cuja chave o cidadão apresentou (a
-- subconsulta passa pelo RLS do pedido, que exige a chave) e só enxerga o recurso dele.
CREATE POLICY "vitrine_registra" ON "recurso_informacao" FOR INSERT TO portal_vitrine
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true)
              AND EXISTS (SELECT 1 FROM "pedido_informacao" p
                           WHERE p."id" = "pedido_id" AND p."situacao" = 'RESPONDIDO'));
CREATE POLICY "vitrine_consulta_com_a_chave" ON "recurso_informacao" FOR SELECT TO portal_vitrine
  USING ("orgao_id" = current_setting('app.orgao_id', true)
         AND EXISTS (SELECT 1 FROM "pedido_informacao" p WHERE p."id" = "pedido_id"));

-- Vitrine: grava só os campos do cidadão e lê só o que a consulta mostra (nem a
-- identificação, que o próprio cidadão já sabe, nem o IP, nem quem atende).
-- O contador de protocolo ela já pode usar (migration `ouvidoria`).
GRANT INSERT ("id", "orgao_id", "ano", "numero", "nome", "email", "telefone", "pedido",
              "chave_hash", "ip", "recebido_em", "prazo", "atualizado_em")
  ON "pedido_informacao" TO portal_vitrine;
GRANT SELECT ("id", "orgao_id", "chave_hash", "ano", "numero", "situacao", "pedido", "recebido_em",
              "prazo", "prorrogado_em", "justificativa_prorrogacao", "decisao", "resposta",
              "arquivo_id", "respondido_em", "limite_do_recurso")
  ON "pedido_informacao" TO portal_vitrine;
GRANT INSERT ("id", "orgao_id", "pedido_id", "razoes", "recebido_em", "prazo", "atualizado_em")
  ON "recurso_informacao" TO portal_vitrine;
GRANT SELECT ("id", "orgao_id", "pedido_id", "razoes", "recebido_em", "prazo", "decisao",
              "resposta", "arquivo_id", "respondido_em")
  ON "recurso_informacao" TO portal_vitrine;

-- Painel: lê e responde, sem mudar o que o cidadão escreveu e sem apagar.
GRANT SELECT ON "pedido_informacao", "recurso_informacao" TO portal_app;
GRANT UPDATE ("situacao", "prazo", "prorrogado_em", "justificativa_prorrogacao", "responsavel_id",
              "responsavel_nome", "decisao", "resposta", "arquivo_id", "respondido_em",
              "limite_do_recurso", "atualizado_em")
  ON "pedido_informacao" TO portal_app;
GRANT UPDATE ("decisao", "resposta", "arquivo_id", "respondido_em", "responsavel_id",
              "responsavel_nome", "atualizado_em")
  ON "recurso_informacao" TO portal_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON "pedido_informacao", "recurso_informacao" TO portal_plataforma;

-- Relatório estatístico (LAI, art. 30, III): só contagens por órgão e ano, que são
-- públicas. A visão roda como o dono das tabelas, que lê os pedidos por esta política;
-- o dono já podia tirar o RLS das próprias tabelas, então nada se abre para os papéis
-- da aplicação, que leem só a visão (nenhum dado de pedido sai dela).
CREATE POLICY "estatisticas_do_esic" ON "pedido_informacao" FOR SELECT TO portal_owner USING (true);
CREATE POLICY "estatisticas_do_esic" ON "recurso_informacao" FOR SELECT TO portal_owner USING (true);

CREATE VIEW "estatisticas_do_esic" AS
SELECT p."orgao_id",
       p."ano",
       count(*)::int AS "recebidos",
       count(*) FILTER (WHERE p."situacao" <> 'RESPONDIDO')::int AS "em_andamento",
       count(*) FILTER (WHERE p."decisao" = 'CONCEDIDO')::int AS "concedidos",
       count(*) FILTER (WHERE p."decisao" = 'PARCIALMENTE_CONCEDIDO')::int AS "parcialmente_concedidos",
       count(*) FILTER (WHERE p."decisao" = 'NEGADO')::int AS "negados",
       count(*) FILTER (WHERE p."decisao" IN ('INEXISTENTE', 'SEM_COMPETENCIA', 'NAO_E_PEDIDO', 'REPETIDO'))::int AS "outras_respostas",
       count(*) FILTER (WHERE p."respondido_em" IS NOT NULL AND p."respondido_em"::date <= p."prazo")::int AS "respondidos_no_prazo",
       round(avg(p."respondido_em"::date - p."recebido_em"::date) FILTER (WHERE p."respondido_em" IS NOT NULL))::int AS "dias_para_responder",
       count(r."id")::int AS "recursos",
       count(r."id") FILTER (WHERE r."decisao" IN ('PROVIDO', 'PARCIALMENTE_PROVIDO'))::int AS "recursos_providos"
  FROM "pedido_informacao" p
  LEFT JOIN "recurso_informacao" r ON r."pedido_id" = p."id"
 GROUP BY p."orgao_id", p."ano";

GRANT SELECT ON "estatisticas_do_esic" TO portal_vitrine, portal_app, portal_plataforma;
