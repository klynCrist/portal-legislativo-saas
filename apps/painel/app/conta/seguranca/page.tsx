import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso } from '@/components/ui';
import { exigeSegundoFatorPara, exigirSessao } from '@/lib/sessao';
import { AtivarSegundoFator } from './AtivarSegundoFator';
import { GerenciarSegundoFator } from './GerenciarSegundoFator';

export const metadata: Metadata = { title: 'Segurança da conta' };

interface PaginaProps {
  searchParams: Promise<{ obrigatorio?: string | string[] }>;
}

export default async function SegurancaDaConta({ searchParams }: PaginaProps) {
  const sessao = await exigirSessao();
  const [{ obrigatorio }, exige] = await Promise.all([searchParams, exigeSegundoFatorPara(sessao)]);
  const ativo = Boolean(sessao.user.twoFactorEnabled);

  return (
    <>
      <h1 className="text-2xl font-semibold">Segurança da conta</h1>
      {obrigatorio && !ativo ? (
        <div className="mt-4">
          <Aviso tipo="erro">
            Para continuar, ative a verificação em duas etapas. Ela é obrigatória para administradores.
          </Aviso>
        </div>
      ) : null}

      <section aria-labelledby="titulo-2fa" className="mt-6 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-2fa" className="text-lg font-semibold">
          Verificação em duas etapas
        </h2>
        <p className="mt-1 text-gray-700">
          Além da senha, o login pede um código de 6 dígitos do aplicativo autenticador do celular
          (Google Authenticator, Microsoft Authenticator, Authy ou outro).
        </p>
        {ativo ? <GerenciarSegundoFator obrigatorio={exige} /> : <AtivarSegundoFator />}
      </section>

      {ativo ? (
        <Link href="/" className="mt-6 inline-block underline">
          Ir para o painel
        </Link>
      ) : null}
    </>
  );
}
