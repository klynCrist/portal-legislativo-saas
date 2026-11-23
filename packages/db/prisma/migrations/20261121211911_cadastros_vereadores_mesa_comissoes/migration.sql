-- AlterTable
ALTER TABLE "vereador" ADD COLUMN     "foto_arquivo_id" TEXT;

-- CreateIndex
CREATE INDEX "vereador_foto_arquivo_id_idx" ON "vereador"("foto_arquivo_id");

-- AddForeignKey
ALTER TABLE "vereador" ADD CONSTRAINT "vereador_foto_arquivo_id_fkey" FOREIGN KEY ("foto_arquivo_id") REFERENCES "arquivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Painel do órgão (Fase 4d): passa a gravar vereadores, mesa diretora e comissões
-- (com os membros). A vitrine continua só lendo essas tabelas.
GRANT INSERT, UPDATE, DELETE
  ON "vereador", "mesa_diretora", "comissao", "membro_comissao"
  TO portal_app;

-- Dados do órgão: o painel altera só contatos, atendimento, redes, texto "Sobre" e
-- encarregado de dados. Nome oficial, CNPJ, UF, município, template, brasão e cores
-- ficam com o Super Admin (portal_plataforma). `atualizado_em` entra porque o Prisma
-- grava a data da alteração no mesmo UPDATE.
REVOKE UPDATE ON "orgao_config" FROM portal_app;
GRANT UPDATE (
  "email", "telefone", "endereco", "horario_atendimento", "sessoes_ordinarias",
  "texto_sobre", "redes", "encarregado_nome", "encarregado_email", "atualizado_em"
) ON "orgao_config" TO portal_app;
