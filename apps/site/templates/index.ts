import type { ComponentType, ReactNode } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Shell as ShellCamaraV1 } from './camara/v1/Shell';

type Shell = ComponentType<{ orgao: OrgaoDaVitrine; children: ReactNode }>;

/** Casca de cada template e versão. Um órgão fica na versão em que está até migrar. */
const CASCAS: Record<string, Record<number, Shell>> = {
  camara: { 1: ShellCamaraV1 },
};

export function cascaDoTemplate(template: string, versao: number): Shell {
  return CASCAS[template]?.[versao] ?? ShellCamaraV1;
}
