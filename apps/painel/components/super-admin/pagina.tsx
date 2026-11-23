import type { StatusContrato } from '@portal/db';
import { STATUS_CONTRATO } from '@/lib/contrato';

// Título, cartão e iniciais são do painel inteiro (components/pagina.tsx).
export { Cartao, type Etapa, Iniciais, TituloDaPagina } from '@/components/pagina';

const TONS: Record<StatusContrato, { selo: string; ponto: string }> = {
  IMPLANTACAO: { selo: 'bg-blue-50 text-blue-900 ring-blue-200', ponto: 'bg-blue-600' },
  ATIVO: { selo: 'bg-green-50 text-green-900 ring-green-200', ponto: 'bg-green-600' },
  SUSPENSO: { selo: 'bg-amber-50 text-amber-900 ring-amber-300', ponto: 'bg-amber-500' },
  BLOQUEADO: { selo: 'bg-red-50 text-red-900 ring-red-200', ponto: 'bg-red-600' },
  ENCERRADO: { selo: 'bg-stone-100 text-stone-800 ring-stone-300', ponto: 'bg-stone-500' },
};

/** Situação do contrato. A cor só reforça: o texto diz tudo. */
export function SeloDoContrato({ status, grande = false }: { status: StatusContrato; grande?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ring-1 ring-inset ${TONS[status].selo} ${
        grande ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${TONS[status].ponto}`} />
      {STATUS_CONTRATO[status].rotulo}
    </span>
  );
}
