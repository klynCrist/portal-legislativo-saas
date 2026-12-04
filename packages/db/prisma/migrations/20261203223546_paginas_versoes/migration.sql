-- AlterTable
ALTER TABLE "pagina" ADD COLUMN     "rascunho_por" TEXT;

-- CreateTable
CREATE TABLE "pagina_versao" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "pagina_id" TEXT NOT NULL,
    "dados" JSONB NOT NULL,
    "publicada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicada_por" TEXT NOT NULL,
    "usuario_id" TEXT,

    CONSTRAINT "pagina_versao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pagina_versao_pagina_id_publicada_em_idx" ON "pagina_versao"("pagina_id", "publicada_em" DESC);

-- AddForeignKey
ALTER TABLE "pagina_versao" ADD CONSTRAINT "pagina_versao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagina_versao" ADD CONSTRAINT "pagina_versao_pagina_id_fkey" FOREIGN KEY ("pagina_id") REFERENCES "pagina"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Versões das páginas (Fase 6b): isolamento por órgão para todos os papéis, como na
-- própria página.
ALTER TABLE "pagina_versao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pagina_versao" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "pagina_versao"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

-- Painel: lista as versões e grava uma a cada publicação. Versão publicada não muda
-- nem some (restaurar copia para o rascunho).
GRANT SELECT, INSERT ON "pagina_versao" TO portal_app;

-- Quem salvou o rascunho por último. As outras colunas que o painel altera estão na
-- migration `paginas`; a vitrine continua só com as colunas publicadas.
GRANT UPDATE ("rascunho_por") ON "pagina" TO portal_app;

-- Vitrine: nada. Super Admin: tudo, como na página.
GRANT SELECT, INSERT, UPDATE, DELETE ON "pagina_versao" TO portal_plataforma;
