import { FUNCAO_NA_COMISSAO, obterVereadorDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK, Etiqueta } from '@/components/ui';
import { textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirVereadorDoPainel } from '../acoes';
import { FormularioVereador } from '../FormularioVereador';

export const metadata: Metadata = { title: 'Editar vereador' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditarVereador({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [vereador, marca] = await Promise.all([obterVereadorDoPainel(orgaoId, id), obterMarcaDoOrgao(orgaoId)]);
  if (!vereador) notFound();

  const noPortal = vereador.ativo && marca ? enderecoNaVitrine(marca.slug, `/vereadores/${vereador.slug}`) : null;
  const participacoes = vereador.cargoNaMesa !== null || vereador.comissoes.length > 0;

  return (
    <>
      <Link href="/vereadores" className="voltar">
        Vereadores
      </Link>
      <h1 className="titulo-da-pagina mt-3">{vereador.nome}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <Etiqueta tom={vereador.ativo ? 'verde' : 'cinza'}>{vereador.ativo ? 'Em exercício' : 'Fora do mandato'}</Etiqueta>
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioVereador
        vereador={{
          id: vereador.id,
          nome: vereador.nome,
          slug: vereador.slug,
          partido: vereador.partido ?? '',
          biografia: vereador.biografia ?? '',
          email: vereador.email ?? '',
          telefone: vereador.telefone ?? '',
          gabinete: vereador.gabinete ?? '',
          ativo: vereador.ativo ? 'sim' : 'nao',
          ordem: vereador.ordem ? String(vereador.ordem) : '',
          fotoArquivoId: vereador.fotoArquivo?.id ?? '',
          fotoChave: vereador.fotoArquivo?.chave ?? '',
          fotoMigrada: !vereador.fotoArquivo && vereador.fotoUrl ? '1' : '',
        }}
        mensagemInicial={textoDoParametro((await searchParams).criado) ? 'Vereador cadastrado.' : undefined}
      />

      <section aria-labelledby="titulo-participacoes" className="mt-8 cartao p-5 sm:p-6">
        <h2 id="titulo-participacoes" className="text-lg font-semibold">
          Mesa Diretora e comissões
        </h2>
        {participacoes ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-tinta-suave">
            {vereador.cargoNaMesa ? (
              <li>
                {vereador.cargoNaMesa.cargo} da{' '}
                <Link href="/mesa-diretora" className={CLASSE_LINK}>
                  Mesa Diretora
                </Link>
                {vereador.cargoNaMesa.mandato ? ` (${vereador.cargoNaMesa.mandato})` : null}
              </li>
            ) : null}
            {vereador.comissoes.map((participacao) => (
              <li key={participacao.comissao.id}>
                {FUNCAO_NA_COMISSAO[participacao.funcao]} da comissão{' '}
                <Link href={`/comissoes/${participacao.comissao.id}`} className={CLASSE_LINK}>
                  {participacao.comissao.nome}
                </Link>
                {participacao.comissao.ativa ? null : ' (inativa)'}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-tinta-suave">Não tem cargo na Mesa Diretora nem participa de comissões.</p>
        )}
        <p className="mt-3 text-sm text-tinta-suave">Para mudar, use as páginas da Mesa Diretora e das comissões.</p>
      </section>

      <section aria-labelledby="titulo-excluir" className="mt-8 cartao p-5 sm:p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir vereador
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">
          Ao fim do mandato, mude a situação para “Fora do mandato”: o vereador sai do portal e o cadastro fica guardado.
        </p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirVereadorDoPainel}
            id={vereador.id}
            rotulo="Excluir este vereador"
            pergunta="O vereador sai do portal na hora, junto com o cargo na Mesa e as participações em comissões. Os dados ficam guardados no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
