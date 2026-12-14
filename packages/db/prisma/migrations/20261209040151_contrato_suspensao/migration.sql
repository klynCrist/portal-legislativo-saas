-- CreateEnum
CREATE TYPE "TipoAvisoContrato" AS ENUM ('SUSPENSAO', 'LEMBRETE', 'PRORROGACAO', 'BLOQUEIO', 'REATIVACAO');

-- AlterEnum
ALTER TYPE "TipoDeAviso" ADD VALUE 'AVISO_DE_CONTRATO';

-- AlterTable
ALTER TABLE "contrato" ADD COLUMN     "bloqueio_em" TIMESTAMP(3),
ADD COLUMN     "fiscal_email" TEXT,
ADD COLUMN     "fiscal_nome" TEXT,
ADD COLUMN     "gestor_email" TEXT,
ADD COLUMN     "gestor_nome" TEXT;

-- CreateTable
CREATE TABLE "aviso_contrato" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "contrato_id" TEXT NOT NULL,
    "tipo" "TipoAvisoContrato" NOT NULL,
    "dia" INTEGER NOT NULL,
    "bloqueio_em" TIMESTAMP(3),
    "destinatarios" TEXT[],
    "assunto" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "autor_nome" TEXT NOT NULL,
    "chave_unica" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aviso_contrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ciencia_aviso_contrato" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "aviso_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "usuario_nome" TEXT NOT NULL,
    "usuario_email" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ciencia_aviso_contrato_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "aviso_contrato_orgao_id_criado_em_idx" ON "aviso_contrato"("orgao_id", "criado_em");

-- CreateIndex
CREATE INDEX "aviso_contrato_contrato_id_idx" ON "aviso_contrato"("contrato_id");

-- CreateIndex
CREATE UNIQUE INDEX "aviso_contrato_orgao_id_chave_unica_key" ON "aviso_contrato"("orgao_id", "chave_unica");

-- CreateIndex
CREATE INDEX "ciencia_aviso_contrato_orgao_id_idx" ON "ciencia_aviso_contrato"("orgao_id");

-- CreateIndex
CREATE UNIQUE INDEX "ciencia_aviso_contrato_aviso_id_usuario_id_key" ON "ciencia_aviso_contrato"("aviso_id", "usuario_id");

-- AddForeignKey
ALTER TABLE "aviso_contrato" ADD CONSTRAINT "aviso_contrato_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aviso_contrato" ADD CONSTRAINT "aviso_contrato_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ciencia_aviso_contrato" ADD CONSTRAINT "ciencia_aviso_contrato_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ciencia_aviso_contrato" ADD CONSTRAINT "ciencia_aviso_contrato_aviso_id_fkey" FOREIGN KEY ("aviso_id") REFERENCES "aviso_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
--  Permissões e RLS (Fase 7a). Os avisos e as ciências só aceitam inserção:
--  ninguém altera nem apaga (respaldo do contrato), nem o painel nem o Super Admin.
-- =============================================================================

-- Contrato: a vitrine lê só o que usa (situação, data do bloqueio e módulos). Os
-- contatos do gestor e do fiscal ficam fora dela.
REVOKE SELECT ON "contrato" FROM portal_vitrine;
GRANT SELECT ("id", "orgao_id", "status", "bloqueio_em", "ouvidoria", "ouvidoria_link", "esic", "esic_link", "criado_em")
  ON "contrato" TO portal_vitrine;

-- Avisos do contrato: o Super Admin (e o trabalho que aplica o prazo) grava; o painel
-- do órgão lê os seus para a faixa da suspensão. A vitrine não vê.
GRANT SELECT ON "aviso_contrato" TO portal_app;
GRANT SELECT, INSERT ON "aviso_contrato" TO portal_plataforma;
ALTER TABLE "aviso_contrato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "aviso_contrato" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "aviso_contrato"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- "Estou ciente": o painel grava a de quem leu; o Super Admin lê.
GRANT SELECT, INSERT ON "ciencia_aviso_contrato" TO portal_app;
GRANT SELECT ON "ciencia_aviso_contrato" TO portal_plataforma;
ALTER TABLE "ciencia_aviso_contrato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ciencia_aviso_contrato" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "ciencia_aviso_contrato"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
