'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { CampoTurnstile } from '@/components/CampoTurnstile';
import { AvisoDeErro as Aviso, descricaoDoCampo as descricao, ErroDoCampo as Erro } from '@/components/MensagensDoFormulario';
import { ProtocoloRecebido } from '@/components/ProtocoloRecebido';
import { type EstadoDoEnvio, enviarManifestacao } from './acoes';

const ROTULO = 'block font-semibold text-tinta';
const AJUDA = 'mt-1.5 text-sm text-tinta-fraca';
const GRUPO = 'cartao p-5 sm:p-6';
// float + w-full: a legenda fica dentro do cartão, e não sobre a borda (o conteúdo seguinte limpa o float).
const LEGENDA = 'float-left w-full font-serif text-xl font-semibold text-tinta';
const MARCA = 'mt-0.5 size-5 shrink-0 accent-primaria-forte';

interface FormularioManifestacaoProps {
  tipos: { valor: string; rotulo: string; descricao: string }[];
  chaveTurnstile: string | null;
}

export function FormularioManifestacao({ tipos, chaveTurnstile }: FormularioManifestacaoProps) {
  const [estado, acao, pendente] = useActionState<EstadoDoEnvio, FormData>(enviarManifestacao, {});
  const valores = estado.valores ?? {};
  const erros = estado.erros ?? {};
  const [anonima, setAnonima] = useState(false);
  // O token do Turnstile vale uma vez: a cada resposta da Server Action, um widget novo.
  const [tentativa, setTentativa] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: conta cada resposta nova.
  useEffect(() => setTentativa((t) => t + 1), [estado]);

  if (estado.recebida) {
    return (
      <ProtocoloRecebido
        titulo="Manifestação recebida"
        {...estado.recebida}
        consulta={{ href: '/ouvidoria/consulta', rotulo: 'Acompanhar esta manifestação' }}
      />
    );
  }

  return (
    <form action={acao} className="space-y-6">
      {estado.erro ? <Aviso>{estado.erro}</Aviso> : null}
      {Object.keys(erros).length > 0 ? <Aviso>Não foi possível enviar. Confira os campos marcados.</Aviso> : null}

      <fieldset key={`tipo-${valores.tipo ?? ''}`} className={GRUPO} aria-describedby={erros.tipo ? 'tipo-erro' : undefined}>
        <legend className={LEGENDA}>Tipo de manifestação</legend>
        {/* Opções em cartões: o alvo de toque é a opção inteira, não só o círculo. */}
        <div className="clear-left flex flex-wrap gap-3 pt-4">
          {tipos.map((tipo) => (
            <label
              key={tipo.valor}
              className="flex grow basis-60 cursor-pointer items-start gap-3 rounded-xl border border-linha p-4 transition-colors hover:border-linha-forte has-checked:border-primaria-forte has-checked:bg-papel has-checked:ring-1 has-checked:ring-primaria-forte"
            >
              <input type="radio" name="tipo" value={tipo.valor} defaultChecked={valores.tipo === tipo.valor} required className={MARCA} />
              <span>
                <span className="font-semibold text-tinta">{tipo.rotulo}</span>
                <span className="mt-0.5 block text-sm text-tinta-fraca">{tipo.descricao}</span>
              </span>
            </label>
          ))}
        </div>
        <Erro id="tipo" erro={erros.tipo} />
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Identificação</legend>
        <div className="clear-left pt-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="anonima"
              checked={anonima}
              onChange={(evento) => setAnonima(evento.target.checked)}
              aria-describedby="anonima-ajuda"
              className={MARCA}
            />
            <span className="font-semibold text-tinta">Não quero me identificar</span>
          </label>
          <p id="anonima-ajuda" className={`${AJUDA} pl-8`}>
            Sem identificação, a Ouvidoria não consegue falar com você: a resposta fica só na consulta pelo protocolo e pela
            chave.
          </p>

          {/* Escondidos quando anônima: o servidor descarta a identificação de qualquer jeito. */}
          <div hidden={anonima} className="mt-5 space-y-4 border-t border-linha pt-5">
            <p className="text-sm text-tinta-suave">Seus dados ficam com a equipe da Ouvidoria e não são divulgados (Lei 13.460, art. 6º).</p>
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
                  required={!anonima}
                  maxLength={120}
                  aria-invalid={erros.nome ? true : undefined}
                  aria-describedby={descricao('nome', false, erros.nome)}
                  className="campo mt-1.5"
                />
                <Erro id="nome" erro={erros.nome} />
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
                  required={!anonima}
                  maxLength={180}
                  aria-invalid={erros.email ? true : undefined}
                  aria-describedby={descricao('email', false, erros.email)}
                  className="campo mt-1.5"
                />
                <Erro id="email" erro={erros.email} />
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
                aria-describedby={descricao('telefone', false, erros.telefone)}
                className="campo mt-1.5"
              />
              <Erro id="telefone" erro={erros.telefone} />
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className={GRUPO}>
        <legend className={LEGENDA}>Sua manifestação</legend>
        <div className="clear-left space-y-5 pt-4">
          <div>
            <label htmlFor="assunto" className={ROTULO}>
              Assunto
            </label>
            <input
              id="assunto"
              name="assunto"
              defaultValue={valores.assunto}
              required
              minLength={5}
              maxLength={160}
              aria-invalid={erros.assunto ? true : undefined}
              aria-describedby={descricao('assunto', true, erros.assunto)}
              className="campo mt-1.5"
            />
            <p id="assunto-ajuda" className={AJUDA}>
              Em poucas palavras, por exemplo: “Atendimento no protocolo da Câmara”.
            </p>
            <Erro id="assunto" erro={erros.assunto} />
          </div>

          <div>
            <label htmlFor="mensagem" className={ROTULO}>
              Mensagem
            </label>
            <textarea
              id="mensagem"
              name="mensagem"
              rows={8}
              defaultValue={valores.mensagem}
              required
              minLength={20}
              maxLength={10000}
              aria-invalid={erros.mensagem ? true : undefined}
              aria-describedby={descricao('mensagem', true, erros.mensagem)}
              className="campo mt-1.5 leading-relaxed"
            />
            <p id="mensagem-ajuda" className={AJUDA}>
              Conte o que aconteceu, quando e onde. Se for denúncia, inclua o que ajudar a apurar os fatos.
            </p>
            <Erro id="mensagem" erro={erros.mensagem} />
          </div>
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
              e sei que a Câmara usa estes dados só para tratar a manifestação.
            </span>
          </label>
          <Erro id="ciente" erro={erros.ciente} />
        </div>

        <CampoTurnstile key={tentativa} chave={chaveTurnstile} />

        <button type="submit" disabled={pendente} aria-busy={pendente || undefined} className="botao botao-primario px-6 py-3 text-lg">
          {pendente ? (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          ) : null}
          {pendente ? 'Enviando…' : 'Enviar manifestação'}
        </button>
      </div>
    </form>
  );
}
