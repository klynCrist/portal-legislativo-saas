'use client';

import type { ModulosDoOrgao, NomeDoModulo, StatusContrato } from '@portal/db';
import { useActionState, useState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/super-admin/controles';
import { CLASSE_CAMPO, GrupoDeOpcoes } from '@/components/ui';
import { opcoesDeStatus } from '@/lib/contrato';
import type { EstadoFormulario } from '@/lib/formulario';
import { razaoDeContraste, resumoDoTema } from '@/lib/identidade';
import {
  alterarIdentidade,
  alterarModulos,
  alterarStatusContrato,
  novoConvite,
  prorrogarBloqueio,
  salvarContatosDoContrato,
} from '../../acoes';

export function FormularioContrato({ orgaoId, statusAtual }: { orgaoId: string; statusAtual: StatusContrato }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarStatusContrato, {});
  return (
    <form action={acao} className="mt-6 flex flex-wrap items-end gap-3 border-t border-linha pt-5">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      {/* A `key` remonta o select com o status salvo (o React 19 não reaplica o defaultValue de um <select>). */}
      <Selecao
        key={statusAtual}
        rotulo="Mudar status"
        name="status"
        opcoes={opcoesDeStatus(statusAtual)}
        defaultValue={statusAtual}
        erro={estado.erros?.status}
        ajuda="Suspender manda o aviso do dia 0 e dá 30 dias até o bloqueio, que acontece sozinho. Reativar devolve tudo na hora."
        className="min-w-56 grow sm:grow-0"
      />
      <Botao pendente={pendente} variante="secundario">
        Salvar status
      </Botao>
      {estado.mensagem ? (
        <div className="w-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}

/** Novo prazo para o bloqueio (negociação). Num órgão bloqueado, devolve o acesso até a nova data. */
export function FormularioProrrogacao({ orgaoId, minimo }: { orgaoId: string; minimo: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(prorrogarBloqueio, {});
  return (
    <form action={acao} className="mt-5 flex flex-wrap items-end gap-3">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <Campo
        type="date"
        rotulo="Prorrogar o bloqueio para"
        name="novoBloqueio"
        min={minimo}
        defaultValue={estado.valores?.novoBloqueio}
        erro={estado.erros?.novoBloqueio}
        ajuda="O bloqueio passa a valer à meia-noite desse dia, no horário do órgão. Gera aviso por e-mail."
        className="min-w-56 grow sm:grow-0"
        required
      />
      <Botao pendente={pendente} variante="secundario">
        Prorrogar
      </Botao>
      {estado.mensagem ? (
        <div className="w-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}

interface ContatosDoContrato {
  gestorNome: string;
  gestorEmail: string;
  fiscalNome: string;
  fiscalEmail: string;
}

/** Gestor e fiscal do contrato, indicados pela Câmara: recebem os avisos de suspensão. */
export function FormularioContatosDoContrato({ orgaoId, contatos }: { orgaoId: string; contatos: ContatosDoContrato }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarContatosDoContrato, {});
  const valor = (campo: keyof ContatosDoContrato) => estado.valores?.[campo] ?? contatos[campo];
  const erros = estado.erros ?? {};
  return (
    <form action={acao} className="space-y-4">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-2 text-sm font-semibold text-tinta">Gestor do contrato</legend>
        <Campo rotulo="Nome" name="gestorNome" defaultValue={valor('gestorNome')} erro={erros.gestorNome} maxLength={120} className="min-w-0 grow basis-56" />
        <Campo type="email" rotulo="E-mail" name="gestorEmail" defaultValue={valor('gestorEmail')} erro={erros.gestorEmail} className="min-w-0 grow basis-56" />
      </fieldset>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-2 text-sm font-semibold text-tinta">Fiscal do contrato</legend>
        <Campo rotulo="Nome" name="fiscalNome" defaultValue={valor('fiscalNome')} erro={erros.fiscalNome} maxLength={120} className="min-w-0 grow basis-56" />
        <Campo type="email" rotulo="E-mail" name="fiscalEmail" defaultValue={valor('fiscalEmail')} erro={erros.fiscalEmail} className="min-w-0 grow basis-56" />
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Botao pendente={pendente} variante="secundario">
          Salvar contatos
        </Botao>
        {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}
      </div>
    </form>
  );
}

interface FormularioModulosProps {
  orgaoId: string;
  modulos: ModulosDoOrgao;
  rotulos: Record<NomeDoModulo, { legenda: string; link: string }>;
  opcoes: readonly { valor: string; rotulo: string; descricao: string }[];
}

/** Ouvidoria e e-SIC no portal ou em outro sistema. O link só vale no modo externo. */
export function FormularioModulos({ orgaoId, modulos, rotulos, opcoes }: FormularioModulosProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarModulos, {});
  return (
    <form action={acao} className="space-y-6">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      {(['ouvidoria', 'esic'] as const).map((nome) => {
        const modo = estado.valores?.[nome] ?? modulos[nome].modo;
        return (
          <div key={nome} className="space-y-3">
            {/* A `key` com o valor remonta as opções depois de salvar (defaultChecked não é reaplicado). */}
            <GrupoDeOpcoes key={modo} legenda={rotulos[nome].legenda} name={nome} opcoes={opcoes} valorInicial={modo} erro={estado.erros?.[nome]} />
            <Campo
              rotulo={rotulos[nome].link}
              id={`link-${nome}`}
              name={`${nome}Link`}
              type="url"
              inputMode="url"
              autoComplete="off"
              ajuda="Só no modo externo. Endereço completo, com https:// (ex.: o do Fala.BR)."
              defaultValue={estado.valores?.[`${nome}Link`] ?? modulos[nome].link ?? ''}
              erro={estado.erros?.[`${nome}Link`]}
            />
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-5">
        <Botao pendente={pendente} variante="secundario">
          Salvar módulos
        </Botao>
      </div>
      {estado.mensagem ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}
    </form>
  );
}

export function FormularioConvite({ orgaoId }: { orgaoId: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(novoConvite, {});
  return (
    <form action={acao} className="mt-8 flex flex-wrap items-end gap-3 border-t border-linha pt-5">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <Campo
        rotulo="Convidar administrador (e-mail)"
        name="email"
        type="email"
        required
        autoComplete="off"
        placeholder="nome@camara.leg.br"
        defaultValue={estado.valores?.email}
        erro={estado.erros?.email}
        className="min-w-64 flex-1"
      />
      <Botao pendente={pendente} variante="secundario">
        Gerar convite
      </Botao>
      {estado.mensagem ? (
        <div className="w-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}

interface FormularioIdentidadeProps {
  orgaoId: string;
  nomeOficial: string;
  corPrimaria: string;
  corDestaque: string;
  /** Brasão de agora (enviado ou endereço externo), para a prévia. */
  brasao: string | null;
  temBrasaoEnviado: boolean;
}

const ROTULO = 'block text-sm font-semibold text-tinta';

/**
 * Identidade e tema: brasão e as duas cores, com a prévia do que o cidadão vai ver. A
 * prévia usa as mesmas funções da vitrine (`resumoDoTema`): o texto sobre cada cor e os
 * links já saem com o contraste mínimo de 4,5:1.
 */
export function FormularioIdentidade({ orgaoId, nomeOficial, corPrimaria, corDestaque, brasao, temBrasaoEnviado }: FormularioIdentidadeProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarIdentidade, {});
  const [primaria, setPrimaria] = useState(corPrimaria);
  const [destaque, setDestaque] = useState(corDestaque);
  const tema = resumoDoTema(primaria, destaque);
  const erros = estado.erros ?? {};

  return (
    <form action={acao} className="space-y-7">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      {erros.geral ? <Aviso tipo="erro">{erros.geral}</Aviso> : null}

      <fieldset className="space-y-3">
        <legend className={ROTULO}>Brasão</legend>
        <div className="flex flex-wrap items-center gap-4">
          {brasao ? (
            // biome-ignore lint/performance/noImgElement: brasão servido pela vitrine (ou endereço externo do conteúdo migrado).
            <img src={brasao} alt="Brasão atual" width={64} height={64} className="size-16 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-linha" />
          ) : (
            <p className="text-sm text-tinta-suave">Sem brasão: o portal mostra as iniciais do órgão.</p>
          )}
          <div className="min-w-0 grow basis-64 space-y-2">
            <label htmlFor="brasao" className="sr-only">
              Novo brasão
            </label>
            <input
              id="brasao"
              name="brasao"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-describedby="brasao-ajuda"
              aria-invalid={erros.brasao ? true : undefined}
              className={CLASSE_CAMPO}
            />
            <p id="brasao-ajuda" className="text-sm text-tinta-suave">
              PNG, JPEG ou WebP, até 10 MB (SVG não é aceito). De preferência quadrado e com fundo transparente.
            </p>
            {erros.brasao ? <p className="text-sm font-semibold text-red-800">{erros.brasao}</p> : null}
            {temBrasaoEnviado ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removerBrasao" className="size-4" />
                Tirar o brasão enviado
              </label>
            ) : null}
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className={ROTULO}>Cores</legend>
        <div className="flex flex-wrap gap-6">
          {(
            [
              ['corPrimaria', 'Cor primária', 'Faixas, rodapé, botões e, mais escura, os links.', primaria, setPrimaria],
              ['corDestaque', 'Cor de destaque', 'Detalhes, como a faixa do menu.', destaque, setDestaque],
            ] as const
          ).map(([nome, rotulo, ajuda, valor, mudar]) => (
            <div key={nome} className="grow basis-56 space-y-1.5">
              <label htmlFor={nome} className={ROTULO}>
                {rotulo}
              </label>
              <div className="flex items-center gap-3">
                <input
                  id={nome}
                  name={nome}
                  type="color"
                  value={valor}
                  onChange={(evento) => mudar(evento.target.value)}
                  aria-describedby={`${nome}-ajuda`}
                  className="h-11 w-16 cursor-pointer rounded-lg border border-linha-forte bg-white p-1"
                />
                <code className="font-mono text-sm text-tinta">{valor}</code>
              </div>
              <p id={`${nome}-ajuda`} className="text-sm text-tinta-suave">
                {ajuda}
              </p>
              {erros[nome] ? <p className="text-sm font-semibold text-red-800">{erros[nome]}</p> : null}
            </div>
          ))}
        </div>
      </fieldset>

      <section aria-labelledby="titulo-previa-do-tema" className="space-y-3 rounded-xl border border-linha bg-papel p-4">
        <h3 id="titulo-previa-do-tema" className="text-sm font-semibold text-tinta">
          Como fica no portal
        </h3>
        <div style={{ backgroundColor: tema.primaria, color: tema.textoSobrePrimaria }} className="rounded-lg px-4 py-3 font-semibold">
          {nomeOficial}
        </div>
        <div className="flex flex-wrap items-center gap-4 rounded-lg bg-white px-4 py-3">
          <span style={{ color: tema.forte }} className="font-semibold underline underline-offset-4">
            Todas as notícias
          </span>
          <span style={{ backgroundColor: tema.destaque, color: tema.textoSobreDestaque }} className="rounded-full px-3 py-1 text-sm font-semibold">
            Destaque
          </span>
        </div>
        <ul className="space-y-1 text-sm text-tinta-suave">
          <li>Texto sobre a cor primária: {razaoDeContraste(tema.contrastes.sobrePrimaria)}</li>
          <li>Links e títulos sobre o fundo claro: {razaoDeContraste(tema.contrastes.forteNoFundoClaro)}</li>
          <li>Texto sobre a cor de destaque: {razaoDeContraste(tema.contrastes.sobreDestaque)}</li>
        </ul>
        <p className="text-sm text-tinta-suave">
          O mínimo é 4,5:1 (WCAG AA): o portal escolhe texto branco ou preto sobre cada cor
          {tema.forte !== tema.primaria ? ` e usa um tom mais escuro da primária (${tema.forte}) nos links e títulos` : ''}.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Botao pendente={pendente}>{pendente ? 'Salvando…' : 'Salvar identidade'}</Botao>
        {estado.mensagem ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}
      </div>
    </form>
  );
}
