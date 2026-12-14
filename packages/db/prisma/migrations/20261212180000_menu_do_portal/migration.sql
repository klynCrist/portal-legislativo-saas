-- Menu do portal (Fase 8b): o órgão monta o menu do cabeçalho no painel, com páginas
-- prontas, páginas próprias e links externos, em grupos. Vazio, vale o menu padrão do
-- template (`menuPadrao`). A vitrine já lê a tabela inteira.
ALTER TABLE "orgao_config" ADD COLUMN "menu" JSONB;

-- Painel: grava o menu (responsável e administradores; a action confere o papel), como as
-- outras colunas que ele altera nesta tabela.
GRANT UPDATE ("menu") ON "orgao_config" TO portal_app;
