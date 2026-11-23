/**
 * Atendimento ao cidadão (Ouvidoria e e-SIC): protocolo por órgão, canal e ano, chave
 * de consulta e prazos em dias corridos. A vitrine só enxerga o registro cuja chave o
 * cidadão apresentou: o hash vai em `app.chave_consulta`, na transação, e o RLS
 * esconde o resto (migrations `ouvidoria` e `esic`).
 */
import { createHash, randomBytes } from 'node:crypto';
import type { TransacaoDoOrgao } from './orgao';

const UM_DIA = 24 * 60 * 60 * 1000;

/** Data civil (meia-noite UTC, como o Prisma grava `@db.Date`) somada de `dias` dias corridos. */
export function somarDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * UM_DIA);
}

/** 24 bytes aleatórios (192 bits): 32 caracteres que não se adivinham nem conhecendo o protocolo. */
export function gerarChaveDeConsulta(): string {
  return randomBytes(24).toString('base64url');
}

/** No banco fica só o SHA-256: nem quem administra o banco vê a chave. */
export function hashDaChave(chave: string): string {
  return createHash('sha256').update(chave.trim(), 'utf8').digest('hex');
}

/** A chave como o cidadão a recebe: 32 caracteres de base64url (o resto nem vai ao banco). */
export function chaveTemFormato(chave: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(chave.trim());
}

/** "OUV-2026-000042", "SIC-2026-000007" */
export function formatarProtocolo(ano: number, numero: number, canal: string): string {
  return `${canal}-${ano}-${String(numero).padStart(6, '0')}`;
}

/** O contrário de `formatarProtocolo`, tolerante a espaços e minúsculas. `null` se não for um protocolo do canal. */
export function lerProtocolo(texto: string, canal: string): { ano: number; numero: number } | null {
  const partes = new RegExp(`^${canal}-(\\d{4})-(\\d{1,6})$`).exec(texto.trim().toUpperCase().replace(/\s+/g, ''));
  if (!partes) return null;
  const numero = Number(partes[2]);
  return numero > 0 ? { ano: Number(partes[1]), numero } : null;
}

/** Com a chave fixada, o RLS deixa a vitrine ver (e inserir sob) o registro dessa chave. */
export async function fixarChave(tx: TransacaoDoOrgao, chaveHash: string): Promise<void> {
  await tx.$executeRaw`SELECT set_config('app.chave_consulta', ${chaveHash}, true)`;
}

/** Próximo número do protocolo, atômico: dois envios ao mesmo tempo não repetem número. */
export async function proximoNumero(tx: TransacaoDoOrgao, orgaoId: string, canal: string, ano: number): Promise<number> {
  const [contador] = await tx.$queryRaw<{ ultimo: number }[]>`
    INSERT INTO contador_de_protocolo (orgao_id, canal, ano, ultimo)
    VALUES (${orgaoId}, ${canal}, ${ano}, 1)
    ON CONFLICT (orgao_id, canal, ano) DO UPDATE SET ultimo = contador_de_protocolo.ultimo + 1
    RETURNING ultimo`;
  if (!contador) throw new Error('proximoNumero: o contador de protocolo não respondeu.');
  return contador.ultimo;
}
