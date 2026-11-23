-- CreateEnum
CREATE TYPE "TipoManifestacao" AS ENUM ('RECLAMACAO', 'DENUNCIA', 'SUGESTAO', 'ELOGIO', 'SOLICITACAO');

-- CreateEnum
CREATE TYPE "SituacaoManifestacao" AS ENUM ('RECEBIDA', 'EM_ANALISE', 'RESPONDIDA', 'ARQUIVADA');

-- CreateTable
CREATE TABLE "contador_de_protocolo" (
    "orgao_id" TEXT NOT NULL,
    "canal" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL,

    CONSTRAINT "contador_de_protocolo_pkey" PRIMARY KEY ("orgao_id","canal","ano")
);

-- CreateTable
CREATE TABLE "manifestacao" (
    "id" TEXT NOT NULL,
    "orgao_id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "tipo" "TipoManifestacao" NOT NULL,
    "situacao" "SituacaoManifestacao" NOT NULL DEFAULT 'RECEBIDA',
    "anonima" BOOLEAN NOT NULL DEFAULT false,
    "nome" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "assunto" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "chave_hash" TEXT NOT NULL,
    "ip" TEXT,
    "recebida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazo" DATE NOT NULL,
    "prorrogada_em" TIMESTAMP(3),
    "justificativa_prorrogacao" TEXT,
    "responsavel_id" TEXT,
    "responsavel_nome" TEXT,
    "resposta" TEXT,
    "concluida_em" TIMESTAMP(3),
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manifestacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "manifestacao_chave_hash_key" ON "manifestacao"("chave_hash");

-- CreateIndex
CREATE INDEX "manifestacao_orgao_id_situacao_prazo_idx" ON "manifestacao"("orgao_id", "situacao", "prazo");

-- CreateIndex
CREATE INDEX "manifestacao_orgao_id_recebida_em_idx" ON "manifestacao"("orgao_id", "recebida_em");

-- CreateIndex
CREATE UNIQUE INDEX "manifestacao_orgao_id_ano_numero_key" ON "manifestacao"("orgao_id", "ano", "numero");

-- AddForeignKey
ALTER TABLE "contador_de_protocolo" ADD CONSTRAINT "contador_de_protocolo_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manifestacao" ADD CONSTRAINT "manifestacao_orgao_id_fkey" FOREIGN KEY ("orgao_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Isolamento por órgão (mesma regra de `rls_e_permissoes`).
ALTER TABLE "contador_de_protocolo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contador_de_protocolo" FORCE ROW LEVEL SECURITY;
CREATE POLICY "isolamento_por_orgao" ON "contador_de_protocolo"
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));

ALTER TABLE "manifestacao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "manifestacao" FORCE ROW LEVEL SECURITY;
-- Painel: as manifestações do próprio órgão.
CREATE POLICY "isolamento_por_orgao" ON "manifestacao" TO portal_app
  USING ("orgao_id" = current_setting('app.orgao_id', true))
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
-- Vitrine: registra no órgão do host e só enxerga a manifestação cuja chave de
-- consulta o cidadão apresentou (o hash vai em `app.chave_consulta`, na transação).
-- Se a vitrine for comprometida, não lista nem lê as manifestações de ninguém.
CREATE POLICY "vitrine_registra" ON "manifestacao" FOR INSERT TO portal_vitrine
  WITH CHECK ("orgao_id" = current_setting('app.orgao_id', true));
CREATE POLICY "vitrine_consulta_com_a_chave" ON "manifestacao" FOR SELECT TO portal_vitrine
  USING ("orgao_id" = current_setting('app.orgao_id', true)
         AND "chave_hash" = current_setting('app.chave_consulta', true));

-- Vitrine: numera o protocolo e grava só os campos do cidadão; lê só o que a
-- consulta mostra (nem o IP nem quem atende). Nada de alterar ou apagar.
GRANT SELECT, INSERT, UPDATE ON "contador_de_protocolo" TO portal_vitrine;
GRANT INSERT ("id", "orgao_id", "ano", "numero", "tipo", "anonima", "nome", "email", "telefone",
              "assunto", "mensagem", "chave_hash", "ip", "recebida_em", "prazo", "atualizada_em")
  ON "manifestacao" TO portal_vitrine;
GRANT SELECT ("id", "orgao_id", "chave_hash", "ano", "numero", "tipo", "situacao", "anonima",
              "assunto", "mensagem", "recebida_em", "prazo", "prorrogada_em",
              "justificativa_prorrogacao", "resposta", "concluida_em")
  ON "manifestacao" TO portal_vitrine;

-- Painel: lê e conduz o atendimento, sem mudar o que o cidadão escreveu e sem apagar.
GRANT SELECT ON "manifestacao" TO portal_app;
GRANT UPDATE ("situacao", "prazo", "prorrogada_em", "justificativa_prorrogacao",
              "responsavel_id", "responsavel_nome", "resposta", "concluida_em", "atualizada_em")
  ON "manifestacao" TO portal_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON "manifestacao", "contador_de_protocolo" TO portal_plataforma;
