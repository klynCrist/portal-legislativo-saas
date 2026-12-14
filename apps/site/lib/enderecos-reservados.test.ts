import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ENDERECOS_RESERVADOS } from '@portal/db/rotulos';
import { describe, expect, it } from 'vitest';

/** As pastas de `app/[host]`: cada uma é uma página pronta da vitrine, no primeiro trecho do endereço. */
const PASTAS = readdirSync(fileURLToPath(new URL('../app/[host]', import.meta.url)), { withFileTypes: true })
  .filter((item) => item.isDirectory() && !item.name.startsWith('[') && !item.name.startsWith('(') && !item.name.startsWith('_'))
  .map((item) => item.name);

describe('endereços das páginas próprias (Fase 8a)', () => {
  it('toda página pronta da vitrine tem o endereço reservado', () => {
    // Sem isso, uma página própria com o mesmo nome nunca apareceria: a pasta chega antes.
    expect(PASTAS.length).toBeGreaterThan(10);
    for (const pasta of PASTAS) expect(ENDERECOS_RESERVADOS.has(pasta), pasta).toBe(true);
  });
});
