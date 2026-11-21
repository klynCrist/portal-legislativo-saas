import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ArquivoRecusado, processarArquivo } from './imagens';

async function fotoDeTeste(largura: number, altura: number, formato: 'jpeg' | 'png' = 'jpeg'): Promise<Buffer> {
  const imagem = sharp({ create: { width: largura, height: altura, channels: 3, background: { r: 20, g: 83, b: 45 } } });
  // Metadados como os de uma foto de celular, com orientação e "câmera".
  const comMetadados = imagem.withExif({ IFD0: { Make: 'Celular de Teste', Orientation: '1' } });
  return formato === 'png' ? comMetadados.png().toBuffer() : comMetadados.jpeg().toBuffer();
}

describe('processarArquivo', () => {
  it('reduz a foto grande, tira os metadados e cria as versões menores', async () => {
    const processado = await processarArquivo(await fotoDeTeste(3200, 1800), 'imagem');
    expect(processado.tipo).toBe('image/jpeg');
    expect([processado.largura, processado.altura]).toEqual([2400, 1350]);
    expect(processado.variantes.map((v) => v.largura)).toEqual([480, 960, 1600]);

    const metadados = await sharp(processado.dados).metadata();
    expect(metadados.exif).toBeUndefined();
    expect((await sharp(processado.variantes[0]?.dados).metadata()).format).toBe('webp');
  });

  it('não aumenta imagem pequena nem cria versão maior que o original', async () => {
    const processado = await processarArquivo(await fotoDeTeste(800, 600, 'png'), 'imagem');
    expect(processado.tipo).toBe('image/png');
    expect(processado.largura).toBe(800);
    expect(processado.variantes.map((v) => v.largura)).toEqual([480]);
  });

  it('aceita PDF como documento, sem mexer nele', async () => {
    const pdf = Buffer.from('%PDF-1.7\n% teste\n');
    const processado = await processarArquivo(pdf, 'documento');
    expect(processado).toMatchObject({ tipo: 'application/pdf', extensao: 'pdf', largura: null, variantes: [] });
    expect(processado.dados.equals(pdf)).toBe(true);
  });

  it('recusa formato errado para o campo, arquivo falso e imagem corrompida', async () => {
    await expect(processarArquivo(Buffer.from('%PDF-1.7\n'), 'imagem')).rejects.toThrow(/Envie JPG, PNG ou WebP/);
    await expect(processarArquivo(await fotoDeTeste(100, 100), 'documento')).rejects.toThrow(/Envie PDF/);
    await expect(processarArquivo(Buffer.from('MZ programa'), 'qualquer')).rejects.toBeInstanceOf(ArquivoRecusado);
    const corrompida = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
    await expect(processarArquivo(corrompida, 'imagem')).rejects.toThrow(/corrompida/);
  });
});
