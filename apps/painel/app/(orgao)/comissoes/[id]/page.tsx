import { listarVereadoresParaEscolha, obterComissaoDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK, Etiqueta } from '@/components/ui';
import { FUNCOES } from '@/lib/comissoes';
import { textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirComissaoDoPainel, tirarMembroDoPainel } from '../acoes';
import { FormularioComissao } from '../FormularioComissao';
import { FormularioMembro } from '../FormularioMembro';

export const metadata: Metadata = { title: 'Editar comissão' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function comPartido(vereador: { nome: string; partido: string | null }): string {
  return vereador.partido ? `${vereador.nome} (${vereador.partido})` : vereador.nome;
}

export default async function EditarComissao({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [comissao, vereadores, marca] = await Promise.all([
    obterComissaoDoPainel(orgaoId, id),
    listarVereadoresParaEscolha(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);
  if (!comissao) notFound();

  // Na página de comissões do portal, cada uma tem âncora pelo slug.
  const noPortal = comissao.ativa && marca ? enderecoNaVitrine(marca.slug, `/comissoes#comissao-${comissao.slug}`) : null;
  const membros = new Set(comissao.membros.map((membro) => membro.vereador.id));
  const disponiveis = vereadores
    .filter((vereador) => vereador.ativo && !membros.has(vereador.id))
    .map((vereador) => ({ valor: vereador.id, rotulo: comPartido(vereador) }));

  return (
    <>
      <Link href="/comissoes" className="voltar">
        Comissões
      </Link>
      <h1 className="titulo-da-pagina mt-3">{comissao.nome}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <Etiqueta tom={comissao.ativa ? 'verde' : 'cinza'}>{comissao.ativa ? 'Ativa' : 'Inativa'}</Etiqueta>
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioComissao
        comissao={{
          id: comissao.id,
          nome: comissao.nome,
          descricao: comissao.descricao ?? '',
          ativa: comissao.ativa ? 'sim' : 'nao',
          ordem: comissao.ordem ? String(comissao.ordem) : '',
        }}
        mensagemInicial={textoDoParametro((await searchParams).criada) ? 'Comissão criada. Agora inclua os membros.' : undefined}
      />

      <section aria-labelledby="titulo-membros" className="mt-8">
        <h2 id="titulo-membros" className="text-lg font-semibold">
          Membros
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">
          No portal: presidente, vice-presidente, relator(a) e membros, nesta ordem; na mesma função, por nome.
        </p>
        {comissao.membros.length === 0 ? (
          <p className="mt-2 text-tinta-suave">Nenhum membro ainda.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {comissao.membros.map((membro) => (
              <li key={membro.vereador.id} className="cartao p-4">
                <FormularioMembro
                  comissaoId={comissao.id}
                  funcoes={FUNCOES}
                  membro={{
                    vereadorId: membro.vereador.id,
                    nome: comPartido(membro.vereador),
                    funcao: membro.funcao,
                    observacao: membro.vereador.ativo ? undefined : 'Fora do mandato: não aparece no portal.',
                  }}
                />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <Link href={`/vereadores/${membro.vereador.id}`} className={`text-sm ${CLASSE_LINK}`}>
                    Cadastro do vereador
                  </Link>
                  <ConfirmarExclusao
                    acao={tirarMembroDoPainel}
                    id={membro.vereador.id}
                    campos={{ comissaoId: comissao.id }}
                    rotulo="Tirar da comissão"
                    confirmacao="Sim, tirar da comissão"
                    pergunta={`${membro.vereador.nome} sai da comissão no portal na hora (o cadastro de vereador continua). Fica registrado no histórico. Confirma?`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 cartao p-5 sm:p-6">
          <h3 className="font-semibold">Incluir membro</h3>
          {disponiveis.length > 0 ? (
            <FormularioMembro comissaoId={comissao.id} funcoes={FUNCOES} vereadores={disponiveis} />
          ) : (
            <p className="mt-2 text-tinta-suave">
              {vereadores.some((vereador) => vereador.ativo) ? (
                'Todos os vereadores em exercício já são membros.'
              ) : (
                <>
                  Nenhum vereador em exercício.{' '}
                  <Link href="/vereadores/novo" className={CLASSE_LINK}>
                    Cadastre os vereadores
                  </Link>{' '}
                  primeiro.
                </>
              )}
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="titulo-excluir" className="mt-8 cartao p-5 sm:p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir comissão
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">Para tirar do portal sem apagar, mude a situação para Inativa.</p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirComissaoDoPainel}
            id={comissao.id}
            rotulo="Excluir esta comissão"
            pergunta="A comissão e a lista de membros saem do portal na hora. Os dados ficam guardados no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
