-- AlterTable
ALTER TABLE "orgao_config" ADD COLUMN     "cor_destaque" TEXT,
ADD COLUMN     "cor_primaria" TEXT,
ADD COLUMN     "encarregado_email" TEXT,
ADD COLUMN     "encarregado_nome" TEXT,
ADD COLUMN     "redes" JSONB,
ADD COLUMN     "sessoes_ordinarias" TEXT,
ADD COLUMN     "texto_sobre" TEXT;
