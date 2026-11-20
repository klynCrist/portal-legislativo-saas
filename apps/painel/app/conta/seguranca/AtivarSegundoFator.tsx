'use client';

import { authClient } from '@portal/auth/cliente';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { type FormEvent, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';
import { chaveManual } from '@/lib/segundo-fator';
import { CodigosDeRecuperacao } from './CodigosDeRecuperacao';

type Etapa =
  | { nome: 'senha' }
  | { nome: 'qr'; uri: string; codigos: string[] }
  | { nome: 'codigos'; codigos: string[] };

const MUITAS_TENTATIVAS = 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';

export function AtivarSegundoFator() {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>({ nome: 'senha' });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, setPendente] = useState(false);

  async function confirmarSenha(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const senha = String(new FormData(evento.currentTarget).get('senha') ?? '');
    setPendente(true);
    setErro(null);
    const { data, error } = await authClient.twoFactor.enable({ password: senha });
    setPendente(false);
    if (error || data?.method !== 'totp') {
      setErro(error?.status === 429 ? MUITAS_TENTATIVAS : 'Senha incorreta.');
      return;
    }
    setEtapa({ nome: 'qr', uri: data.totpURI, codigos: data.backupCodes });
  }

  async function confirmarCodigo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (etapa.nome !== 'qr') return;
    const codigo = String(new FormData(evento.currentTarget).get('codigo') ?? '').replace(/\s/g, '');
    setPendente(true);
    setErro(null);
    const { error } = await authClient.twoFactor.verifyTotp({ code: codigo });
    setPendente(false);
    if (error) {
      setErro(
        error.status === 429 || error.code === 'ACCOUNT_TEMPORARILY_LOCKED'
          ? MUITAS_TENTATIVAS
          : 'Código inválido. Digite o código que aparece agora no aplicativo (ele muda a cada 30 segundos).',
      );
      return;
    }
    setEtapa({ nome: 'codigos', codigos: etapa.codigos });
  }

  if (etapa.nome === 'senha') {
    return (
      <form onSubmit={confirmarSenha} className="mt-4 max-w-sm space-y-4">
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
        <Campo rotulo="Confirme sua senha" name="senha" type="password" autoComplete="current-password" required />
        <Botao pendente={pendente}>Começar</Botao>
      </form>
    );
  }

  if (etapa.nome === 'qr') {
    return (
      <div className="mt-4 space-y-4">
        <ol className="list-decimal space-y-1 pl-5 text-gray-700">
          <li>No celular, abra o aplicativo autenticador e adicione uma conta.</li>
          <li>Leia o QR code abaixo ou digite a chave.</li>
          <li>Digite o código de 6 dígitos que aparecer no aplicativo.</li>
        </ol>
        <div className="inline-block rounded-md border border-gray-300 bg-white p-3">
          <QRCodeSVG value={etapa.uri} size={192} title="QR code para o aplicativo autenticador" />
        </div>
        <p className="text-sm text-gray-700">
          Chave para digitar:{' '}
          <code className="rounded bg-gray-100 px-2 py-1 font-mono text-gray-900">{chaveManual(etapa.uri)}</code>
        </p>
        <form onSubmit={confirmarCodigo} className="max-w-sm space-y-4">
          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
          <Campo
            rotulo="Código do aplicativo"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
          />
          <Botao pendente={pendente}>Ativar</Botao>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <Aviso tipo="sucesso">Verificação em duas etapas ativada.</Aviso>
      <CodigosDeRecuperacao codigos={etapa.codigos} />
      <Botao
        type="button"
        onClick={() => {
          router.replace('/');
          router.refresh();
        }}
      >
        Guardei os códigos, continuar
      </Botao>
    </div>
  );
}
