'use client';

import { authClient } from '@portal/auth/cliente';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';

export function FormularioLogin({ destino }: { destino: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, setPendente] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    setPendente(true);
    setErro(null);

    const { data, error } = await authClient.signIn.email({
      email: String(dados.get('email') ?? '').trim(),
      password: String(dados.get('senha') ?? ''),
    });

    if (error) {
      setErro(
        error.status === 429
          ? 'Muitas tentativas. Aguarde alguns segundos e tente de novo.'
          : 'E-mail ou senha incorretos.',
      );
      setPendente(false);
      return;
    }
    // Com a verificação em duas etapas ativa, a senha não abre sessão: falta o código.
    if (data && 'twoFactorRedirect' in data && data.twoFactorRedirect) {
      router.push(destino === '/' ? '/login/2fa' : `/login/2fa?destino=${encodeURIComponent(destino)}`);
      return;
    }
    router.replace(destino);
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-4">
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      <Botao pendente={pendente} className="w-full">
        {pendente ? 'Entrando…' : 'Entrar'}
      </Botao>
    </form>
  );
}
