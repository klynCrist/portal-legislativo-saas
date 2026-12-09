import { describe, expect, it } from 'vitest';
import { limparTextosRicos } from './texto-rico';

describe('limpeza do texto rico ao publicar', () => {
  it('limpa o HTML das propriedades em texto rico e deixa o resto como está', () => {
    const pagina = {
      root: { props: { titulo: 'Página inicial' } },
      content: [
        { type: 'Texto', props: { id: 't', titulo: '<b>Título</b> fica', texto: '<p onclick="x()">Oi <script>alert(1)</script><em>você</em></p>' } },
        { type: 'Destaques', props: { id: 'd', titulo: 'Destaques', itens: [] } },
        { type: 'Texto', props: { id: 'antigo', titulo: '', texto: 'Antes do editor.\n\nSegundo.' } },
        { type: 'Desconhecido', props: { id: 'x', texto: '<script>' } },
      ],
    };
    expect(limparTextosRicos(pagina).content).toEqual([
      { type: 'Texto', props: { id: 't', titulo: '<b>Título</b> fica', texto: '<p>Oi <em>você</em></p>' } },
      { type: 'Destaques', props: { id: 'd', titulo: 'Destaques', itens: [] } },
      { type: 'Texto', props: { id: 'antigo', titulo: '', texto: '<p>Antes do editor.</p><p>Segundo.</p>' } },
      { type: 'Desconhecido', props: { id: 'x', texto: '<script>' } },
    ]);
  });
});
