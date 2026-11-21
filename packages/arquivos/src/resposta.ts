/**
 * Resposta HTTP de um arquivo guardado. O tipo vem do banco (conferido no envio),
 * e `nosniff` impede o navegador de "adivinhar" outro.
 */
export function respostaDoArquivo(
  aberto: { conteudo: ReadableStream<Uint8Array>; bytes: number },
  arquivo: { tipo: string; nome: string },
  cache: 'publico' | 'privado',
): Response {
  return new Response(aberto.conteudo, {
    headers: {
      'Content-Type': arquivo.tipo,
      'Content-Length': String(aberto.bytes),
      'Content-Disposition': `inline; filename="${arquivo.nome.replace(/[^\w.-]/g, '_')}"`,
      'X-Content-Type-Options': 'nosniff',
      // Na vitrine, a chave muda quando o arquivo muda: dá para guardar em cache para sempre.
      'Cache-Control': cache === 'publico' ? 'public, max-age=31536000, immutable' : 'private, max-age=3600',
    },
  });
}

export function arquivoNaoEncontrado(): Response {
  return new Response('Arquivo não encontrado.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
