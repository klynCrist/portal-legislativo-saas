import { z } from 'zod';

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** Subdomínios que não podem virar endereço de órgão. */
const SLUGS_RESERVADOS = new Set(['www', 'app', 'api', 'admin', 'painel', 'mail', 'status']);

/** O slug vira o endereço padrão da vitrine (`{slug}.<vitrines>`): precisa ser um rótulo DNS. */
export function slugValido(slug: string): boolean {
  return SLUG_VALIDO.test(slug) && !SLUGS_RESERVADOS.has(slug);
}

const PESOS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * Valida o CNPJ e devolve no formato `XX.XXX.XXX/XXXX-XX`, ou null se inválido.
 * Aceita o formato alfanumérico da Receita (julho de 2026): no cálculo dos
 * dígitos verificadores, cada caractere vale seu código ASCII menos 48.
 */
export function normalizarCnpj(cnpj: string): string | null {
  const limpo = cnpj.toUpperCase().replace(/[\s./-]/g, '');
  if (!/^[A-Z0-9]{12}\d{2}$/.test(limpo) || /^(\d)\1{13}$/.test(limpo)) return null;

  const valores = [...limpo].map((caractere) => caractere.charCodeAt(0) - 48);
  const digito = (pesos: number[]) => {
    const resto = pesos.reduce((soma, peso, i) => soma + peso * (valores[i] ?? 0), 0) % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  if (digito(PESOS_DV1) !== valores[12] || digito(PESOS_DV2) !== valores[13]) return null;

  return `${limpo.slice(0, 2)}.${limpo.slice(2, 5)}.${limpo.slice(5, 8)}/${limpo.slice(8, 12)}-${limpo.slice(12)}`;
}

/**
 * Endereço completo de uma página na internet (http ou https; com `soHttps`, só
 * https). O domínio precisa ter ponto: "localhost" e nomes internos não servem num portal público.
 */
export function enderecoWebValido(valor: string, soHttps = false): boolean {
  try {
    const url = new URL(valor);
    const protocolo = url.protocol === 'https:' || (!soHttps && url.protocol === 'http:');
    return protocolo && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** O esquema é criado na chamada: o formulário de órgão (cliente) importa este arquivo e não precisa do Zod. */
export function emailValido(valor: string): boolean {
  return z.email().safeParse(valor).success;
}

/**
 * Telefone com DDD (fixo, celular ou 0800: 10 ou 11 dígitos), só com números,
 * espaços, parênteses, ponto e hífen. A vitrine monta o link `tel:+55…` com os
 * dígitos: ramal ou "+55" no campo quebrariam o link.
 */
export function telefoneValido(valor: string): boolean {
  if (!/^[\d\s().-]+$/.test(valor)) return false;
  const digitos = valor.replace(/\D/g, '').length;
  return digitos === 10 || digitos === 11;
}
