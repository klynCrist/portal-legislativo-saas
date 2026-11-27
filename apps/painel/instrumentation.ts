/**
 * Roda uma vez quando o servidor do painel sobe (o Next não chama no `next build`).
 * Com `ENVIAR_AVISOS=sim`, liga o envio dos avisos por e-mail da Ouvidoria e do e-SIC.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.ENVIAR_AVISOS !== 'sim') return;
  const { iniciarAvisos } = await import('./lib/avisos/agendador');
  iniciarAvisos();
}
