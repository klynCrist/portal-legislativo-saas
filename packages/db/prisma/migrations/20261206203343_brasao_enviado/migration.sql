-- AlterTable
ALTER TABLE "orgao_config" ADD COLUMN     "brasao_arquivo_id" TEXT;

-- CreateIndex
CREATE INDEX "orgao_config_brasao_arquivo_id_idx" ON "orgao_config"("brasao_arquivo_id");

-- AddForeignKey
ALTER TABLE "orgao_config" ADD CONSTRAINT "orgao_config_brasao_arquivo_id_fkey" FOREIGN KEY ("brasao_arquivo_id") REFERENCES "arquivo"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Permissões: nada novo. A vitrine e o painel já leem a tabela inteira (SELECT na
-- tabela); o painel só altera as colunas de contato (UPDATE por coluna, migration
-- `cadastros_vereadores_mesa_comissoes`), então o brasão fica com o Super Admin
-- (portal_plataforma), como a identidade e o tema.
