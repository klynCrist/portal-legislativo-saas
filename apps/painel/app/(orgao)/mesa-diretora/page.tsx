import { listarMesaDoPainel, listarVereadoresParaEscolha } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK } from '@/components/ui';
import { CARGOS_COMUNS } from '@/lib/mesa';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { tirarDaMesaDoPainel } from './acoes';
import { FormularioCargo } from './FormularioCargo';

export const metadata: Metadata = { title: 'Mesa Diretora' };

function comPartido(vereador: { nome: string; partido: string | null }): string {
  return vereador.partido ? `${vereador.nome} (${vereador.partido})` : vereador.nome;
}

export default async function MesaDiretora() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const [mesa, vereadores, marca] = await Promise.all([
    listarMesaDoPainel(orgaoId),
    listarVereadoresParaEscolha(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);

  const naMesa = new Set(mesa.map((membro) => membro.vereador.id));
  const emExercicio = vereadores.filter((vereador) => vereador.ativo);
  const disponiveis = emExercicio
    .filter((vereador) => !naMesa.has(vereador.id))
    .map((vereador) => ({ valor: vereador.id, rotulo: comPartido(vereador) }));
  // Quem entra costuma ser do mesmo mandato e ir para o fim da lista.
  const sugestao = {
    cargo: '',
    mandato: mesa.find((membro) => membro.mandato)?.mandato ?? '',
    ordem: String(Math.min(99, mesa.reduce((maior, membro) => Math.max(maior, membro.ordem), 0) + 1)),
  };
  const noPortal = marca ? enderecoNaVitrine(marca.slug, '/mesa-diretora') : null;

  return (
    <>
      <h1 className="titulo-da-pagina">Mesa Diretora</h1>
      <p className="mt-2 text-tinta-suave">
        Os cargos são texto livre, porque cada regimento tem a sua composição. No portal, a Mesa tem página própria e
        aparece no perfil de cada vereador.
        {noPortal ? (
          <>
            {' '}
            <a href={noPortal} className={CLASSE_LINK}>
              Ver no portal
            </a>
          </>
        ) : null}
      </p>

      {/* Sugestões de cargo para todos os formulários da página (um `id` só). */}
      <datalist id="cargos-da-mesa">
        {CARGOS_COMUNS.map((cargo) => (
          <option key={cargo} value={cargo} />
        ))}
      </datalist>

      <section aria-labelledby="titulo-composicao" className="mt-6">
        <h2 id="titulo-composicao" className="text-lg font-semibold">
          Composição atual
        </h2>
        {mesa.length === 0 ? (
          <p className="mt-2 text-tinta-suave">Ninguém na Mesa ainda. Inclua os membros abaixo.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-tinta-suave">Na ordem do portal: a menor posição aparece primeiro.</p>
            <ul className="mt-4 space-y-4">
              {mesa.map((membro) => (
                <li key={membro.id} className="cartao p-4">
                  <FormularioCargo
                    membro={{
                      id: membro.id,
                      nome: comPartido(membro.vereador),
                      observacao: membro.vereador.ativo ? undefined : 'Fora do mandato: não aparece no portal. Tire da Mesa ou inclua outro vereador.',
                      cargo: membro.cargo,
                      mandato: membro.mandato ?? '',
                      ordem: String(membro.ordem),
                    }}
                  />
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <Link href={`/vereadores/${membro.vereador.id}`} className={`text-sm ${CLASSE_LINK}`}>
                      Cadastro do vereador
                    </Link>
                    <ConfirmarExclusao
                      acao={tirarDaMesaDoPainel}
                      id={membro.id}
                      rotulo="Tirar da Mesa"
                      confirmacao="Sim, tirar da Mesa"
                      pergunta={`${membro.vereador.nome} sai da Mesa Diretora no portal na hora (o cadastro de vereador continua). Fica registrado no histórico. Confirma?`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="titulo-incluir" className="mt-8 cartao p-5 sm:p-6">
        <h2 id="titulo-incluir" className="text-lg font-semibold">
          Incluir na Mesa
        </h2>
        {disponiveis.length > 0 ? (
          <FormularioCargo vereadores={disponiveis} sugestao={sugestao} />
        ) : (
          <p className="mt-2 text-tinta-suave">
            {emExercicio.length === 0 ? (
              <>
                Nenhum vereador em exercício.{' '}
                <Link href="/vereadores/novo" className={CLASSE_LINK}>
                  Cadastre os vereadores
                </Link>{' '}
                primeiro.
              </>
            ) : (
              'Todos os vereadores em exercício já estão na Mesa.'
            )}
          </p>
        )}
      </section>
    </>
  );
}
