import type { Metadata } from 'next';
import Link from 'next/link';
import { exigirSuperAdmin } from '@/lib/sessao';
import { FormularioNovoOrgao } from './FormularioNovoOrgao';

// A metadata é resolvida à parte do layout: sem a checagem aqui, o título vazaria no 404.
export async function generateMetadata(): Promise<Metadata> {
  await exigirSuperAdmin();
  return { title: 'Implantar órgão · Super Admin' };
}

export default async function NovoOrgao() {
  await exigirSuperAdmin();
  return (
    <>
      <Link href="/super-admin" className="text-sm underline">
        ← Órgãos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Implantar órgão</h1>
      <p className="mt-2 text-gray-700">
        Cria o órgão com o Template Câmara v1, o contrato em implantação e o convite do primeiro
        administrador.
      </p>
      <FormularioNovoOrgao dominioVitrines={process.env.DOMINIO_VITRINES ?? '<vitrines>'} />
    </>
  );
}
