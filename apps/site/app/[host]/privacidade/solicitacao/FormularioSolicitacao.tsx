'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { CampoTurnstile } from '@/components/CampoTurnstile';
import { AvisoDeErro, descricaoDoCampo, ErroDoCampo } from '@/components/MensagensDoFormulario';
import { ProtocoloRecebido } from '@/components/ProtocoloRecebido';
import { type EstadoDaSolicitacao, enviarSolicitacao } from './acoes';

const ROTULO = 'block font-semibold text-tinta';
const AJUDA = 'mt-1.5 text-sm text-tinta-fraca';
const GRUPO = 'cartao p-5 sm:p-6';
// float + w-full: a legenda fica dentro do cartão, e não sobre a borda (o conteúdo seguinte limpa o float).
const LEGENDA = 'float-left w-full font-serif text-xl font-semibold text-tinta';
const MARCA = 'mt-0.5 size-5 shrink-0 accent-primaria-forte';

interface FormularioSolicitacaoProps {
  direitos: { valor: string; rotulo: string; descricao: string }[];
  chaveTurnstile: string | null;
}

export function FormularioSolicitacao({ direitos, chaveTurnstile }: FormularioSolicitacaoProps) {
  const [estado, acao, pendente] = useActionState<EstadoDaSolicitacao, FormData>(enviarSolicitacao, {});
  const valores = estado.valores ?? {};
  const erros = estado.erros ?? {};
  // O token do Turnstile vale uma vez: a cada resposta da Server Action, um widget novo.
  const [tentativa, setTentativa] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: conta cada resposta nova.
  useEffect(() => setTentativa((t) => t + 1), [estado]);

  if (estado.recebida) {
    return (
      <ProtocoloRecebido
        titulo="Solicitação recebida"
        {...estado.recebida}
        consulta={{ href: '/privacidade/solicitacao/consulta', rotulo: 'Acompanhar esta solicitação' }}
      />
    );
  }

  return (
    <form action={acao} className="space-y-6">
      {estado.erro ? <AvisoDeErro>{estado.erro}</AvisoDeErro> : null}
      {Object.keys(erros).length > 0 ? <AvisoDeErro>Não foi possível enviar. Confira os campos marcados.</AvisoDeErro> : null}

      <fieldset
        key={`direito-${valores.direito ?? ''}`}
        className={GRUPO}
        aria-describedby={erros.direito ? 'direito-erro' : undefined}
      >
        <legend className={LEGENDA}>O que você quer pedir?</legend>
        {/* Opções em cartões: o alvo de toque é a opção inteira, não só o círculo. */}
        <div className="clear-left flex flex-wrap gap-3 pt-4">
          {direitos.map((direito) => (
            <label
              key={direito.valor}
              className="flex grow basis-72 cursor-pointer items-start gap-3 rounded-xl border border-linha p-4 transition-colors hover:border-linha-forte has-checked:border-primaria-forte has-checked:bg-papel has-checked:ring-1 has-checked:ring-primaria-forte"
            >
              <input
                type="radio"
                name="direito"
                value={direito.valor}
                defaultChecked={valores.direito === direito.valor}
                required
                className={MARCA}
              />
              <span>
                <span className="font-semibold text-tinta">{direito.rotulo}</span>
                <span className="mt-0.5 block text-sm text-tinta-fraca">{direito.descricao}</span>
              </span>
            </label>
          ))}
        </div>
        <ErroDoCampo id="direito" erro={erros.direito} />
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Identificação</legend>
        <div className="clear-left space-y-4 pt-4">
          <p className="text-sm text-tinta-suave">
            Com o seu nome a Câmara localiza os seus dados, e pelo e-mail você recebe os avisos. Antes de entregar dados
            pessoais, a equipe pode pedir que você confirme a sua identidade.
          </p>
          <div className="flex flex-wrap gap-4">
            <div className="min-w-0 grow basis-64">
              <label htmlFor="nome" className={ROTULO}>
                Nome completo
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
        <legend className={LEGENDA}>Sua solicitação</legend>
        <div className="clear-left pt-4">
          <label htmlFor="descricao" className={ROTULO}>
            Que dados e o que você quer que a Câmara faça?
          </label>
          <textarea
            id="descricao"
            name="descricao"
            rows={7}
            defaultValue={valores.descricao}
            required
            minLength={10}
            maxLength={5000}
            aria-invalid={erros.descricao ? true : undefined}
            aria-describedby={descricaoDoCampo('descricao', true, erros.descricao)}
            className="campo mt-1.5 leading-relaxed"
          />
          <p id="descricao-ajuda" className={AJUDA}>
            Diga onde os seus dados aparecem (um protocolo, um cadastro, uma página do portal) e o que está errado ou o que
            você quer. Não escreva dados de saúde, de religião ou de outra pessoa.
          </p>
          <ErroDoCampo id="descricao" erro={erros.descricao} />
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
              e sei que a Câmara usa estes dados só para atender a solicitação.
            </span>
          </label>
          <ErroDoCampo id="ciente" erro={erros.ciente} />
        </div>

        <CampoTurnstile key={tentativa} chave={chaveTurnstile} />

        <button type="submit" disabled={pendente} aria-busy={pendente || undefined} className="botao botao-primario px-6 py-3 text-lg">
          {pendente ? (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          ) : null}
          {pendente ? 'Enviando…' : 'Enviar solicitação'}
        </button>
      </div>
    </form>
  );
}
