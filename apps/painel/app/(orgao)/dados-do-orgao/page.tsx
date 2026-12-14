import { obterDadosDoOrgao } from '@portal/db';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CLASSE_LINK } from '@/components/ui';
import { REDES_DO_FORMULARIO } from '@/lib/dados-do-orgao';
import { obterMarcaDoOrgao, podeEditarDadosDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioDadosDoOrgao } from './FormularioDadosDoOrgao';

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata(): Promise<Metadata> {
  const { papel } = await exigirOrgaoAtivo();
  return podeEditarDadosDoOrgao(papel) ? { title: 'Dados do órgão' } : {};
}

export default async function DadosDoOrgao() {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarDadosDoOrgao(papel)) notFound();
  const [dados, marca] = await Promise.all([obterDadosDoOrgao(orgaoId), obterMarcaDoOrgao(orgaoId)]);
  if (!dados) notFound();
  const vitrine = marca ? enderecoNaVitrine(marca.slug) : null;

  return (
    <>
      <h1 className="titulo-da-pagina">Dados do órgão</h1>
      <p className="mt-2 text-tinta-suave">
        Contato e atendimento aparecem no rodapé de todas as páginas do portal e na página “Sobre”; o encarregado de
        dados, na página de privacidade.
        {vitrine ? (
          <>
            {' '}
            <a href={vitrine} className={CLASSE_LINK}>
              Ver o portal
            </a>
          </>
        ) : null}
      </p>

      <section aria-labelledby="titulo-identidade" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-identidade" className="text-lg font-semibold">
          Identidade
        </h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="font-medium text-tinta">Nome oficial</dt>
          <dd className="text-tinta-suave">{dados.nomeOficial}</dd>
          <dt className="font-medium text-tinta">CNPJ</dt>
          <dd className="text-tinta-suave">{dados.cnpj}</dd>
          <dt className="font-medium text-tinta">Município</dt>
          <dd className="text-tinta-suave">
            {dados.municipio}/{dados.uf}
          </dd>
        </dl>
        <p className="mt-3 text-sm text-tinta-suave">
          Nome oficial, CNPJ, brasão e cores do portal são definidos na implantação. Para mudar, fale com a equipe da
          plataforma.
        </p>
      </section>

      <FormularioDadosDoOrgao
        dados={{
          email: dados.email ?? '',
          telefone: dados.telefone ?? '',
          endereco: dados.endereco ?? '',
          horarioAtendimento: dados.horarioAtendimento ?? '',
          sessoesOrdinarias: dados.sessoesOrdinarias ?? '',
          textoSobre: dados.textoSobre ?? '',
          ...dados.redes,
          encarregadoNome: dados.encarregadoNome ?? '',
          encarregadoEmail: dados.encarregadoEmail ?? '',
        }}
        redes={REDES_DO_FORMULARIO}
      />
    </>
  );
}
