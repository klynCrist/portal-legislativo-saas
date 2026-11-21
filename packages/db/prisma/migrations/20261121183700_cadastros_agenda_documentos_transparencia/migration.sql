-- AlterTable
ALTER TABLE "documento_legislativo" ADD COLUMN     "arquivo_id" TEXT;

-- AlterTable
ALTER TABLE "item_transparencia" ADD COLUMN     "arquivo_id" TEXT,
ALTER COLUMN "url" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "documento_legislativo_arquivo_id_idx" ON "documento_legislativo"("arquivo_id");

-- CreateIndex
CREATE INDEX "item_transparencia_arquivo_id_idx" ON "item_transparencia"("arquivo_id");

-- AddForeignKey
ALTER TABLE "documento_legislativo" ADD CONSTRAINT "documento_legislativo_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_transparencia" ADD CONSTRAINT "item_transparencia_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Transparência: cada item é um link ou um arquivo enviado pelo painel (com os dois, vale o arquivo).
ALTER TABLE "item_transparencia" ADD CONSTRAINT "item_transparencia_link_ou_arquivo"
  CHECK (("url" IS NOT NULL AND "url" <> '') OR "arquivo_id" IS NOT NULL);

-- Painel do órgão (Fase 4c): passa a gravar agenda, documentos (e seus tipos) e
-- transparência. O isolamento por órgão (RLS) já vale desde a Fase 3c.
GRANT INSERT, UPDATE, DELETE
  ON "evento", "tipo_documento", "documento_legislativo", "item_transparencia"
  TO portal_app;
