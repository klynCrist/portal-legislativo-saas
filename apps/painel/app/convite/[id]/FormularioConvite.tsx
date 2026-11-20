'use client';

import { authClient } from '@portal/auth/cliente';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';

interface Props {
  conviteId: string;
  email: string;
  /** Quem já tem conta (de outro órgão) só confirma a senha. */
  contaExiste: boolean;
}

const TAMANHO_MINIMO = 12;

async function aceitar(conviteId: string): Promise<boolean> {
  const { error } = await authClient.organization.acceptInvitation({ invitationId: conviteId });
  return !error;
}

/** Para quem já está conectado com o e-mail convidado. */
export function AceitarConvite({ conviteId }: { conviteId: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, setPendente] = useState(false);

  async function confirmar() {
    setPendente(true);
    setErro(null);
    if (!(await aceitar(conviteId))) {
      setErro('O convite não pôde ser aceito. Peça um novo à equipe WWS.');
      setPendente(false);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-4">
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Botao type="button" pendente={pendente} onClick={confirmar}>
        Aceitar convite
      </Botao>
    </div>
  );
}

export function FormularioConvite({ conviteId, email, contaExiste }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [pendente, setPendente] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const nome = String(dados.get('nome') ?? '').trim();
    const senha = String(dados.get('senha') ?? '');

    if (!contaExiste) {
      const novosErros: Record<string, string> = {};
      if (nome.length < 3) novosErros.nome = 'Informe seu nome.';
      if (senha.length < TAMANHO_MINIMO) novosErros.senha = `A senha precisa de ${TAMANHO_MINIMO} caracteres ou mais.`;
      if (senha !== dados.get('confirmacao')) novosErros.confirmacao = 'As senhas não conferem.';
      setErros(novosErros);
      if (Object.keys(novosErros).length > 0) return;
    }

    setPendente(true);
    setErro(null);
    const entrada = contaExiste
      ? await authClient.signIn.email({ email, password: senha })
      : await authClient.signUp.email({ email, password: senha, name: nome });

    if (entrada.error) {
      setErro(
        entrada.error.status === 429
          ? 'Muitas tentativas. Aguarde alguns segundos e tente de novo.'
          : contaExiste
            ? 'Senha incorreta.'
            : (entrada.error.message ?? 'Não foi possível criar a conta.'),
      );
      setPendente(false);
      return;
    }
    // Conta com verificação em duas etapas: o código vem antes, e o aceite fica nesta página.
    if (entrada.data && 'twoFactorRedirect' in entrada.data && entrada.data.twoFactorRedirect) {
      router.push(`/login/2fa?destino=${encodeURIComponent(`/convite/${conviteId}`)}`);
      return;
    }

    const aceito = await aceitar(conviteId);
    if (!aceito) {
      setErro('A conta está pronta, mas o convite não pôde ser aceito. Peça um novo à equipe WWS.');
      setPendente(false);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-4" noValidate>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {contaExiste ? (
        <Campo
          rotulo="Sua senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          ajuda="Você já tem conta no painel: entre para aceitar o convite."
        />
      ) : (
        <>
          <Campo rotulo="Seu nome" name="nome" autoComplete="name" required erro={erros.nome} />
          <Campo
            rotulo="Crie uma senha"
            name="senha"
            type="password"
            autoComplete="new-password"
            required
            erro={erros.senha}
            ajuda={`Pelo menos ${TAMANHO_MINIMO} caracteres.`}
          />
          <Campo
            rotulo="Repita a senha"
            name="confirmacao"
            type="password"
            autoComplete="new-password"
            required
            erro={erros.confirmacao}
          />
        </>
      )}
      <Botao pendente={pendente}>{contaExiste ? 'Entrar e aceitar' : 'Criar conta e aceitar'}</Botao>
    </form>
  );
}
