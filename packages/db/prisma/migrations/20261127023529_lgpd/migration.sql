-- CreateEnum
CREATE TYPE "DireitoDoTitular" AS ENUM ('CONFIRMACAO_E_ACESSO', 'CORRECAO', 'ELIMINACAO', 'PORTABILIDADE', 'COMPARTILHAMENTO', 'CONSENTIMENTO', 'OPOSICAO');

-- CreateEnum
CREATE TYPE "SituacaoDaSolicitacao" AS ENUM ('RECEBIDA', 'EM_ANALISE', 'RESPONDIDA');

-- CreateEnum
CREATE TYPE "DecisaoDaSolicitacao" AS ENUM ('ATENDIDA', 'PARCIALMENTE_ATENDIDA', 'NEGADA', 'SEM_DADOS', 'NAO_E_CONTROLADORA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoDeAviso" ADD VALUE 'SOLICITACAO_RECEBIDA';
ALTER TYPE "TipoDeAviso" ADD VALUE 'SOLICITACAO_RESPONDIDA';
ALTER TYPE "TipoDeAviso" ADD VALUE 'NOVA_SOLICITACAO';

-- CreateTable
CREATE TABLE "solicitacao_titular" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "situacao" "SituacaoDaSolicitacao" NOT NULL DEFAULT 'RECEBIDA',
    "direito" "DireitoDoTitular" NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "descricao" TEXT NOT NULL,
    "chave_hash" TEXT NOT NULL,
    "ip" TEXT,
    "recebida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazo" DATE NOT NULL,
    "responsavel_id" TEXT,
    "responsavel_nome" TEXT,
    "decisao" "DecisaoDaSolicitacao",
    "resposta" TEXT,
    "arquivo_id" TEXT,
    "respondida_em" TIMESTAMP(3),
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitacao_titular_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "solicitacao_titular_chave_hash_key" ON "solicitacao_titular"("chave_hash");

-- CreateIndex
CREATE INDEX "solicitacao_titular_orgao_id_situacao_prazo_idx" ON "solicitacao_titular"("orgao_id", "situacao", "prazo");

-- CreateIndex
CREATE INDEX "solicitacao_titular_orgao_id_recebida_em_idx" ON "solicitacao_titular"("orgao_id", "recebida_em");

-- CreateIndex
CREATE INDEX "solicitacao_titular_arquivo_id_idx" ON "solicitacao_titular"("arquivo_id");

-- CreateIndex
CREATE UNIQUE INDEX "solicitacao_titular_orgao_id_ano_numero_key" ON "solicitacao_titular"("orgao_id", "ano", "numero");

-- AddForeignKey
ALTER TABLE "solicitacao_titular" ADD CONSTRAINT "solicitacao_titular_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_titular" ADD CONSTRAINT "solicitacao_titular_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Solicitações do titular (LGPD, art. 18): mesmo desenho da Ouvidoria e do e-SIC.
ALTER TABLE "solicitacao_titular" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "solicitacao_titular" FORCE ROW LEVEL SECURITY;

CREATE POLICY "isolamento_por_orgao" ON "solicitacao_titular" TO portal_app
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- Vitrine: registra no órgão do host e só enxerga a solicitação cuja chave de consulta
-- o cidadão apresentou (o hash vai em `app.chave_consulta`, na transação).
CREATE POLICY "vitrine_registra" ON "solicitacao_titular" FOR INSERT TO portal_vitrine
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
CREATE POLICY "vitrine_consulta_com_a_chave" ON "solicitacao_titular" FOR SELECT TO portal_vitrine
  USING ("orgao_id" = current_setting('app.orgao_id', true)
         AND "chave_hash" = current_setting('app.chave_consulta', true));

-- Vitrine: grava só os campos do cidadão e lê só o que a consulta mostra (nada de
-- nome, e-mail, telefone, IP nem de quem atende).
GRANT INSERT ("id", "orgao_id", "ano", "numero", "direito", "nome", "email", "telefone", "descricao",
              "chave_hash", "ip", "recebida_em", "prazo", "atualizada_em")
  ON "solicitacao_titular" TO portal_vitrine;
GRANT SELECT ("id", "orgao_id", "chave_hash", "ano", "numero", "situacao", "direito", "descricao",
              "recebida_em", "prazo", "decisao", "resposta", "arquivo_id", "respondida_em")
  ON "solicitacao_titular" TO portal_vitrine;

-- Painel: lê e responde, sem mudar o que o cidadão escreveu e sem apagar.
GRANT SELECT ON "solicitacao_titular" TO portal_app;
GRANT UPDATE ("situacao", "responsavel_id", "responsavel_nome", "decisao", "resposta", "arquivo_id",
              "respondida_em", "atualizada_em")
  ON "solicitacao_titular" TO portal_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON "solicitacao_titular" TO portal_plataforma;

-- Avisos: a vitrine passa a enfileirar também os da solicitação. O tipo é comparado
-- como texto porque os valores novos do enum (acima) só valem depois do commit.
DROP POLICY "vitrine_enfileira" ON "aviso_email";
CREATE POLICY "vitrine_enfileira" ON "aviso_email" FOR INSERT TO portal_vitrine
  WITH CHECK (
    "orgao_id" = current_setting('app.orgao_id', true)
    AND (
      ("tipo"::text IN ('MANIFESTACAO_RECEBIDA', 'NOVA_MANIFESTACAO')
        AND EXISTS (SELECT 1 FROM "manifestacao" m WHERE m."id" = "referencia_id"))
      OR ("tipo"::text IN ('PEDIDO_RECEBIDO', 'NOVO_PEDIDO', 'RECURSO_RECEBIDO', 'NOVO_RECURSO')
        AND EXISTS (SELECT 1 FROM "pedido_informacao" p WHERE p."id" = "referencia_id"))
      OR ("tipo"::text IN ('SOLICITACAO_RECEBIDA', 'NOVA_SOLICITACAO')
        AND EXISTS (SELECT 1 FROM "solicitacao_titular" s WHERE s."id" = "referencia_id"))
    )
  );
