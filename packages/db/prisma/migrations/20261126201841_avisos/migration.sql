-- CreateEnum
CREATE TYPE "ModoDoModulo" AS ENUM ('NATIVO', 'EXTERNO');

-- CreateEnum
CREATE TYPE "TipoDeAviso" AS ENUM ('MANIFESTACAO_RECEBIDA', 'MANIFESTACAO_PRORROGADA', 'MANIFESTACAO_CONCLUIDA', 'PEDIDO_RECEBIDO', 'PEDIDO_PRORROGADO', 'PEDIDO_RESPONDIDO', 'RECURSO_RECEBIDO', 'RECURSO_DECIDIDO', 'NOVA_MANIFESTACAO', 'NOVO_PEDIDO', 'NOVO_RECURSO', 'ALERTA_DE_PRAZOS');

-- AlterTable
ALTER TABLE "contrato" ADD COLUMN     "esic" "ModoDoModulo" NOT NULL DEFAULT 'NATIVO',
ADD COLUMN     "esic_link" TEXT,
ADD COLUMN     "ouvidoria" "ModoDoModulo" NOT NULL DEFAULT 'NATIVO',
ADD COLUMN     "ouvidoria_link" TEXT;

-- CreateTable
CREATE TABLE "aviso_email" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "tipo" "TipoDeAviso" NOT NULL,
    "referencia_id" TEXT,
    "chave_unica" TEXT,
    "segredo" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "proxima_tentativa_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "ultimo_erro" TEXT,
    "destinatarios" INTEGER,
    "enviado_em" TIMESTAMP(3),
    "descartado_em" TIMESTAMP(3),

    CONSTRAINT "aviso_email_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "aviso_email_orgao_id_proxima_tentativa_em_idx" ON "aviso_email"("orgao_id", "proxima_tentativa_em");

-- CreateIndex
CREATE UNIQUE INDEX "aviso_email_orgao_id_chave_unica_key" ON "aviso_email"("orgao_id", "chave_unica");

-- AddForeignKey
ALTER TABLE "aviso_email" ADD CONSTRAINT "aviso_email_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Módulos por contrato: no modo externo, o link para o outro sistema é obrigatório e https.
ALTER TABLE "contrato" ADD CONSTRAINT "contrato_link_da_ouvidoria"
  CHECK ("ouvidoria" = 'NATIVO' OR "ouvidoria_link" LIKE 'https://%');
ALTER TABLE "contrato" ADD CONSTRAINT "contrato_link_do_esic"
  CHECK ("esic" = 'NATIVO' OR "esic_link" LIKE 'https://%');

-- Fila de avisos por e-mail (Fase 5c).
ALTER TABLE "aviso_email" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "aviso_email" FORCE ROW LEVEL SECURITY;

-- Painel: enfileira os avisos do atendimento e faz o envio, órgão por órgão.
CREATE POLICY "isolamento_por_orgao" ON "aviso_email" TO portal_app
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- Vitrine: só enfileira o aviso do registro que acabou de gravar. Ela só enxerga a
-- manifestação ou o pedido cuja chave fixou na transação (RLS das tabelas), então não
-- consegue disparar aviso sobre o registro de outra pessoa. Não lê nem altera a fila.
CREATE POLICY "vitrine_enfileira" ON "aviso_email" FOR INSERT TO portal_vitrine
  WITH CHECK (
    "orgao_id" = current_setting('app.orgao_id', true)
    AND (
      ("tipo" IN ('MANIFESTACAO_RECEBIDA', 'NOVA_MANIFESTACAO')
        AND EXISTS (SELECT 1 FROM "manifestacao" m WHERE m."id" = "referencia_id"))
      OR ("tipo" IN ('PEDIDO_RECEBIDO', 'NOVO_PEDIDO', 'RECURSO_RECEBIDO', 'NOVO_RECURSO')
        AND EXISTS (SELECT 1 FROM "pedido_informacao" p WHERE p."id" = "referencia_id"))
    )
  );

GRANT INSERT ("id", "orgao_id", "tipo", "referencia_id", "segredo", "criado_em", "proxima_tentativa_em")
  ON "aviso_email" TO portal_vitrine;

-- O envio só marca a tentativa e o resultado (e apaga o segredo); nada é excluído.
GRANT SELECT, INSERT ON "aviso_email" TO portal_app;
GRANT UPDATE ("proxima_tentativa_em", "tentativas", "ultimo_erro", "destinatarios", "enviado_em",
              "descartado_em", "segredo")
  ON "aviso_email" TO portal_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON "aviso_email" TO portal_plataforma;
