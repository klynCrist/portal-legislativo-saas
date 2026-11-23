'use client';

import { authClient } from '@portal/auth/cliente';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';
import { CodigosDeRecuperacao } from './CodigosDeRecuperacao';

export function GerenciarSegundoFator({ obrigatorio }: { obrigatorio: boolean }) {
  const router = useRouter();
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, setPendente] = useState<'codigos' | 'desativar' | null>(null);

  function senhaDo(evento: FormEvent<HTMLFormElement>): string {
    evento.preventDefault();
    return String(new FormData(evento.currentTarget).get('senha') ?? '');
  }

  async function gerarCodigos(evento: FormEvent<HTMLFormElement>) {
    const senha = senhaDo(evento);
    setPendente('codigos');
    setErro(null);
    const { data, error } = await authClient.twoFactor.generateBackupCodes({ password: senha });
    setPendente(null);
    if (error || !data) {
      setErro('Senha incorreta.');
      return;
    }
    setCodigos(data.backupCodes);
  }

  async function desativar(evento: FormEvent<HTMLFormElement>) {
    const senha = senhaDo(evento);
    setPendente('desativar');
    setErro(null);
    const { error } = await authClient.twoFactor.disable({ password: senha });
    setPendente(null);
    if (error) {
      setErro('Senha incorreta.');
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-6">
      <p>
        <span className="rounded bg-green-100 px-2 py-0.5 text-sm text-green-900">Ativa</span>
      </p>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {codigos ? <CodigosDeRecuperacao codigos={codigos} /> : null}

      <form onSubmit={gerarCodigos} className="max-w-sm space-y-3">
        <h3 className="font-medium">Novos códigos de recuperação</h3>
        <p className="text-sm text-tinta-suave">Os códigos antigos deixam de valer.</p>
        <Campo
          id="senha-codigos"
          rotulo="Confirme sua senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
        />
        <Botao pendente={pendente === 'codigos'} variante="secundario">
          Gerar novos códigos
        </Botao>
      </form>

      {obrigatorio ? (
        <p className="text-sm text-tinta-fraca">
          Para administradores, a verificação em duas etapas não pode ser desativada.
        </p>
      ) : (
        <form onSubmit={desativar} className="max-w-sm space-y-3">
          <h3 className="font-medium">Desativar</h3>
          <Campo
            id="senha-desativar"
            rotulo="Confirme sua senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
          />
          <Botao pendente={pendente === 'desativar'} variante="secundario">
            Desativar verificação em duas etapas
          </Botao>
        </form>
      )}
    </div>
  );
}
