import type { Metadata } from 'next';
import { TituloDaPagina } from '@/components/super-admin/pagina';
import { exigirSuperAdmin } from '@/lib/sessao';
import { FormularioNovoOrgao } from './FormularioNovoOrgao';

// A metadata é resolvida à parte do layout: sem a checagem aqui, o título vazaria no 404.
export async function generateMetadata(): Promise<Metadata> {
  await exigirSuperAdmin();
  return { title: 'Implantar órgão · Super Admin' };
}

const PASSOS = [
  'O órgão é criado com o Template Câmara v1.',
  'O contrato começa em implantação.',
  'O convite do primeiro administrador fica na página do órgão: copie o link e envie para a pessoa.',
];

export default async function NovoOrgao() {
  await exigirSuperAdmin();
  return (
    <>
      <TituloDaPagina
        titulo="Implantar órgão"
        trilha={[{ href: '/super-admin', rotulo: 'Órgãos' }]}
        descricao="Cria o órgão com o Template Câmara v1, o contrato em implantação e o convite do primeiro administrador."
      />

      {/* Formulário e, ao lado (embaixo, se não couber), o que acontece ao implantar. */}
      <div className="mt-10 flex flex-wrap items-start gap-6">
        <div className="min-w-0 grow-[2] basis-[32rem]">
          <FormularioNovoOrgao dominioVitrines={process.env.DOMINIO_VITRINES ?? '<vitrines>'} />
        </div>
        <aside aria-labelledby="titulo-passos" className="grow basis-64 rounded-2xl border border-linha bg-white p-6">
          <h2 id="titulo-passos" className="font-semibold text-tinta">
            O que acontece ao implantar
          </h2>
          <ol className="mt-5 space-y-4">
            {PASSOS.map((passo, i) => (
              <li key={passo} className="flex gap-3 text-sm text-tinta-suave">
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-marca-suave text-xs font-bold text-marca ring-1 ring-blue-100 ring-inset"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{passo}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
