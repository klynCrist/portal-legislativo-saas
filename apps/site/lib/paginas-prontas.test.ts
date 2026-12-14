import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { menuPadrao, paginasProntas } from '@portal/db/menu';
import { describe, expect, it } from 'vitest';

const RAIZ = fileURLToPath(new URL('../app/[host]', import.meta.url));

/** A pasta da rota para este endereço: a de nome igual ou a dinâmica ("[secao]"). */
function pastaDaRota(href: string): string | null {
  let pasta = RAIZ;
  for (const trecho of href.split('/').filter(Boolean)) {
    const pastas = readdirSync(pasta, { withFileTypes: true }).filter((item) => item.isDirectory());
    const igual = pastas.find((item) => item.name === trecho);
    const dinamica = pastas.find((item) => /^\[[^.\]]+\]$/.test(item.name));
    const proxima = igual ?? dinamica;
    if (!proxima) return null;
    pasta = join(pasta, proxima.name);
  }
  return pasta;
}

describe('páginas prontas do menu (Fase 8b)', () => {
  it('cada página que o painel oferece para o menu existe na vitrine', () => {
    for (const { href } of paginasProntas('camara', 1)) {
      const pasta = pastaDaRota(href);
      expect(pasta && existsSync(join(pasta, 'page.tsx')), href).toBe(true);
    }
  });

  it('o menu padrão só usa páginas prontas', () => {
    const prontas = new Set(paginasProntas('camara', 1).map((pagina) => pagina.href));
    const links = menuPadrao('camara', 1).itens.flatMap((item) => (item.tipo === 'grupo' ? item.itens : [item]));
    for (const link of links) expect(link.tipo === 'pagina' && prontas.has(link.href), link.id).toBe(true);
  });
});
