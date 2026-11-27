-- O CHECK da migration `avisos` deixava passar o modo externo sem link: com o link
-- nulo, a comparação dá NULL, e um CHECK só recusa FALSE.
ALTER TABLE "contrato" DROP CONSTRAINT "contrato_link_da_ouvidoria";
ALTER TABLE "contrato" DROP CONSTRAINT "contrato_link_do_esic";

ALTER TABLE "contrato" ADD CONSTRAINT "contrato_link_da_ouvidoria"
  CHECK ("ouvidoria" = 'NATIVO' OR ("ouvidoria_link" IS NOT NULL AND "ouvidoria_link" LIKE 'https://%'));
ALTER TABLE "contrato" ADD CONSTRAINT "contrato_link_do_esic"
  CHECK ("esic" = 'NATIVO' OR ("esic_link" IS NOT NULL AND "esic_link" LIKE 'https://%'));
