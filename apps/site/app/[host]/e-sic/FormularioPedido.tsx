'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { CampoTurnstile } from '@/components/CampoTurnstile';
import { AvisoDeErro, descricaoDoCampo, ErroDoCampo } from '@/components/MensagensDoFormulario';
import { ProtocoloRecebido } from '@/components/ProtocoloRecebido';
import { type EstadoDoPedido, enviarPedido } from './acoes';

const ROTULO = 'block font-semibold text-tinta';
const AJUDA = 'mt-1.5 text-sm text-tinta-fraca';
const GRUPO = 'cartao p-5 sm:p-6';
// float + w-full: a legenda fica dentro do cartão, e não sobre a borda (o conteúdo seguinte limpa o float).
const LEGENDA = 'float-left w-full font-serif text-xl font-semibold text-tinta';
const MARCA = 'mt-0.5 size-5 shrink-0 accent-primaria-forte';

export function FormularioPedido({ chaveTurnstile }: { chaveTurnstile: string | null }) {
  const [estado, acao, pendente] = useActionState<EstadoDoPedido, FormData>(enviarPedido, {});
  const valores = estado.valores ?? {};
  const erros = estado.erros ?? {};
  // O token do Turnstile vale uma vez: a cada resposta da Server Action, um widget novo.
  const [tentativa, setTentativa] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: conta cada resposta nova.
  useEffect(() => setTentativa((t) => t + 1), [estado]);

  if (estado.recebido) {
    return (
      <ProtocoloRecebido titulo="Pedido recebido" {...estado.recebido} consulta={{ href: '/e-sic/consulta', rotulo: 'Acompanhar este pedido' }} />
    );
  }

  return (
    <form action={acao} className="space-y-6">
      {estado.erro ? <AvisoDeErro>{estado.erro}</AvisoDeErro> : null}
      {Object.keys(erros).length > 0 ? <AvisoDeErro>Não foi possível enviar. Confira os campos marcados.</AvisoDeErro> : null}

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Identificação</legend>
        <div className="clear-left space-y-4 pt-4">
          <p className="text-sm text-tinta-suave">
            A Lei de Acesso à Informação pede a identificação de quem faz o pedido (art. 10). Seus dados ficam com a equipe
            que atende o e-SIC e não são divulgados.
          </p>
          <div className="flex flex-wrap gap-4">
            <div className="min-w-0 grow basis-64">
              <label htmlFor="nome" className={ROTULO}>
                Nome
              </label>
              <input
                id="nome"
                name="nome"
                autoComplete="name"
                defaultValue={valores.nome}
                required
                minLength={3}
                maxLength={120}
                aria-invalid={erros.nome ? true : undefined}
                aria-describedby={descricaoDoCampo('nome', false, erros.nome)}
                className="campo mt-1.5"
              />
              <ErroDoCampo id="nome" erro={erros.nome} />
            </div>
            <div className="min-w-0 grow basis-64">
              <label htmlFor="email" className={ROTULO}>
                E-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={valores.email}
                required
                maxLength={180}
                aria-invalid={erros.email ? true : undefined}
                aria-describedby={descricaoDoCampo('email', false, erros.email)}
                className="campo mt-1.5"
              />
              <ErroDoCampo id="email" erro={erros.email} />
            </div>
          </div>
          <div className="max-w-sm">
            <label htmlFor="telefone" className={ROTULO}>
              Telefone <span className="font-normal text-tinta-fraca">(opcional)</span>
            </label>
            <input
              id="telefone"
              name="telefone"
              type="tel"
              autoComplete="tel"
              defaultValue={valores.telefone}
              maxLength={40}
              aria-invalid={erros.telefone ? true : undefined}
              aria-describedby={descricaoDoCampo('telefone', false, erros.telefone)}
              className="campo mt-1.5"
            />
            <ErroDoCampo id="telefone" erro={erros.telefone} />
          </div>
        </div>
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Seu pedido</legend>
        <div className="clear-left pt-4">
          <label htmlFor="pedido" className={ROTULO}>
            Qual informação você quer?
          </label>
          <textarea
            id="pedido"
            name="pedido"
            rows={8}
            defaultValue={valores.pedido}
            required
            minLength={10}
            maxLength={10000}
            aria-invalid={erros.pedido ? true : undefined}
            aria-describedby={descricaoDoCampo('pedido', true, erros.pedido)}
            className="campo mt-1.5 leading-relaxed"
          />
          <p id="pedido-ajuda" className={AJUDA}>
            Seja específico: o assunto, o período e, se souber, o documento. Você não precisa dizer por que quer a informação
            (Lei 12.527, art. 10, § 3º).
          </p>
          <ErroDoCampo id="pedido" erro={erros.pedido} />
        </div>
      </fieldset>

      <div className="space-y-5">
        <div>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="ciente"
              required
              defaultChecked={valores.ciente === 'on'}
              aria-invalid={erros.ciente ? true : undefined}
              aria-describedby={erros.ciente ? 'ciente-erro' : undefined}
              className={MARCA}
            />
            <span className="text-tinta-suave">
              Li o{' '}
              <Link href="/privacidade" className="link font-semibold">
                aviso de privacidade
              </Link>{' '}
              e sei que a Câmara usa estes dados só para atender o pedido.
            </span>
          </label>
          <ErroDoCampo id="ciente" erro={erros.ciente} />
        </div>

        <CampoTurnstile key={tentativa} chave={chaveTurnstile} />

        <button type="submit" disabled={pendente} aria-busy={pendente || undefined} className="botao botao-primario px-6 py-3 text-lg">
          {pendente ? (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          ) : null}
          {pendente ? 'Enviando…' : 'Enviar pedido'}
        </button>
      </div>
    </form>
  );
}
