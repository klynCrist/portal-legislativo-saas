'use client';

import { authClient } from '@portal/auth/cliente';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';

type Modo = 'aplicativo' | 'recuperacao';

/** O Better Auth responde 401 tanto para código errado quanto para etapa expirada: o `code` diferencia. */
function mensagemDoErro(erro: { status: number; code?: string }): string {
  if (erro.code === 'INVALID_TWO_FACTOR_COOKIE') {
    return 'Esta etapa do login expirou. Volte e entre de novo com e-mail e senha.';
  }
  if (erro.status === 429 || erro.code === 'ACCOUNT_TEMPORARILY_LOCKED') {
    return 'Muitas tentativas erradas. Aguarde alguns minutos e tente de novo.';
  }
  return 'Código inválido.';
}

export function FormularioSegundoFator({ destino, diasConfiavel }: { destino: string; diasConfiavel: number }) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('aplicativo');
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, setPendente] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const codigo = String(dados.get('codigo') ?? '').trim();
    const trustDevice = dados.get('confiar') === 'on';
    setPendente(true);
    setErro(null);

    const { error } =
      modo === 'aplicativo'
        ? await authClient.twoFactor.verifyTotp({ code: codigo.replace(/\s/g, ''), trustDevice })
        : await authClient.twoFactor.verifyBackupCode({ code: codigo, trustDevice });

    if (error) {
      setPendente(false);
      setErro(mensagemDoErro(error));
      return;
    }
    router.replace(destino);
    router.refresh();
  }

  return (
    <>
      <form key={modo} onSubmit={enviar} className="mt-6 space-y-4">
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
        {modo === 'aplicativo' ? (
          <Campo
            rotulo="Código do aplicativo"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
          />
        ) : (
          <Campo rotulo="Código de recuperação" name="codigo" autoComplete="off" required />
        )}
        <div className="flex items-center gap-2">
          <input id="confiar" name="confiar" type="checkbox" className="size-4 accent-marca" />
          <label htmlFor="confiar" className="text-sm text-tinta">
            Confiar neste dispositivo por {diasConfiavel} dias
          </label>
        </div>
        <Botao pendente={pendente} className="w-full">
          {pendente ? 'Verificando…' : 'Verificar'}
        </Botao>
      </form>
      <div className="mt-6 flex flex-col items-start gap-2 border-t border-linha pt-5 text-sm">
        <button
          type="button"
          className="rounded text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
          onClick={() => {
            setErro(null);
            setModo(modo === 'aplicativo' ? 'recuperacao' : 'aplicativo');
          }}
        >
          {modo === 'aplicativo' ? 'Sem o celular? Use um código de recuperação' : 'Usar o código do aplicativo'}
        </button>
        <Link href="/login" className="rounded text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
          Voltar ao login
        </Link>
      </div>
    </>
  );
}
