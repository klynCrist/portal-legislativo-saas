import {
  CANAL_DA_LGPD,
  DECISAO_DA_SOLICITACAO,
  DIREITO_DO_TITULAR,
  formatarProtocolo,
  obterSolicitacao,
  SITUACAO_DA_SOLICITACAO,
  SITUACOES_DA_SOLICITACAO_EM_ABERTO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormularioDeAtendimento } from '@/components/FormularioDeAtendimento';
import { FormularioDeResposta } from '@/components/FormularioDeResposta';
import { Aviso, CLASSE_LINK, Etiqueta } from '@/components/ui';
import { dataHora, textoDoParametro } from '@/lib/formatos';
import { DECISOES_DA_SOLICITACAO, tomDaSolicitacao } from '@/lib/lgpd';
import { obterMarcaDoOrgao, podeAtenderLgpd } from '@/lib/orgao';
import { situacaoDoPrazo } from '@/lib/ouvidoria';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { iniciarAnaliseDaSolicitacaoNoPainel, responderSolicitacaoNoPainel } from '../acoes';

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderLgpd(papel)) return {};
  const solicitacao = await obterSolicitacao(orgaoId, (await params).id);
  return solicitacao ? { title: `Solicitação ${formatarProtocolo(solicitacao.ano, solicitacao.numero, CANAL_DA_LGPD)}` } : {};
}

const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

const AVISOS: Record<string, string> = {
  'em-analise': 'Análise iniciada. Você ficou como responsável.',
  respondida: 'Resposta registrada. O titular recebe um aviso por e-mail e lê a resposta na consulta.',
};

function Paragrafos({ texto }: { texto: string }) {
  return (
    <div className="mt-2 space-y-3 whitespace-pre-line text-tinta-suave">
      {texto.split(/\n\s*\n/).map((paragrafo, indice) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: parágrafos de um texto que não muda nesta página.
        <p key={indice}>{paragrafo.trim()}</p>
      ))}
    </div>
  );
}

export default async function AtendimentoDaSolicitacao({ params, searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderLgpd(papel)) notFound();
  const s = await obterSolicitacao(orgaoId, (await params).id);
  if (!s) notFound();

  const marca = await obterMarcaDoOrgao(orgaoId);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  const aberta = SITUACOES_DA_SOLICITACAO_EM_ABERTO.includes(s.situacao);
  const prazo = situacaoDoPrazo(s.prazo, hoje);
  const feito = textoDoParametro((await searchParams).feito);
  const protocolo = formatarProtocolo(s.ano, s.numero, CANAL_DA_LGPD);

  return (
    <>
      <Link href="/lgpd" className="voltar">
        LGPD
      </Link>
      <h1 className="titulo-da-pagina mt-3 font-mono">{protocolo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <Etiqueta tom={tomDaSolicitacao(s.situacao)}>{SITUACAO_DA_SOLICITACAO[s.situacao]}</Etiqueta>
        <span>{DIREITO_DO_TITULAR[s.direito].rotulo}</span>
        {s.decisao ? <span>{DECISAO_DA_SOLICITACAO[s.decisao].rotulo}</span> : null}
        {s.responsavelNome ? <span>Responsável: {s.responsavelNome}</span> : null}
      </p>

      {feito && AVISOS[feito] ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">{AVISOS[feito]}</Aviso>
        </div>
      ) : null}

      {aberta ? (
        <section aria-labelledby="titulo-prazo" className="mt-6 cartao p-5 sm:p-6">
          <h2 id="titulo-prazo" className="text-lg font-semibold">
            Prazo
          </h2>
          <p className="mt-2 flex flex-wrap items-center gap-3">
            <span>
              Responder até <strong>{DATA.format(s.prazo)}</strong>
            </span>
            <Etiqueta tom={prazo.tom}>{prazo.texto}</Etiqueta>
          </p>
        </section>
      ) : null}

      <section aria-labelledby="titulo-solicitacao" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-solicitacao" className="text-lg font-semibold">
          {DIREITO_DO_TITULAR[s.direito].rotulo}
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">
          Recebida em {dataHora(s.recebidaEm, fuso)} pelo portal. {DIREITO_DO_TITULAR[s.direito].descricao}
        </p>
        <Paragrafos texto={s.descricao} />
        <h3 className="mt-6 font-semibold">Titular</h3>
        <dl className="mt-1 space-y-1 text-tinta-suave">
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">Nome:</dt>
            <dd>{s.nome}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">E-mail:</dt>
            <dd>
              <a href={`mailto:${s.email}`} className={CLASSE_LINK}>
                {s.email}
              </a>
            </dd>
          </div>
          {s.telefone ? (
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Telefone:</dt>
              <dd>{s.telefone}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {aberta ? (
        <>
          <div className="mt-6 max-w-3xl">
            <Aviso tipo="info">
              Antes de entregar ou alterar dados pessoais, confirme que quem pede é o titular: por exemplo, compare com os dados
              que a Câmara já tem ou peça um documento pelo e-mail informado. Os dados vão só para o titular.
            </Aviso>
          </div>

          {s.situacao === 'RECEBIDA' ? (
            <section aria-labelledby="titulo-analise" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-analise" className="text-lg font-semibold">
                Iniciar a análise
              </h2>
              <p className="mt-1 text-sm text-tinta-suave">Mostra ao titular que a solicitação está em análise e põe você como responsável.</p>
              <div className="mt-4">
                <FormularioDeAtendimento acao={iniciarAnaliseDaSolicitacaoNoPainel} id={s.id} botao="Iniciar análise" variante="secundario" />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="titulo-responder" className="mt-6 cartao p-5 sm:p-6">
            <h2 id="titulo-responder" className="text-lg font-semibold">
              Responder
            </h2>
            <div className="mt-4">
              <FormularioDeResposta
                acao={responderSolicitacaoNoPainel}
                id={s.id}
                decisoes={DECISOES_DA_SOLICITACAO}
                legenda="Resposta à solicitação"
                rotuloDoTexto="Texto da resposta"
                ajudaDoTexto="O titular lê na consulta pelo protocolo. Na negativa, dê as razões de fato e de direito; se a Câmara não for a controladora, diga quem é, se souber (Lei 13.709/2018, art. 18, § 4º). A resposta não pode ser alterada depois."
                ajudaDoPdf="O titular baixa pela consulta da solicitação (ex.: a cópia dos dados pedidos)."
                botao="Enviar resposta"
              />
            </div>
          </section>
        </>
      ) : (
        <section aria-labelledby="titulo-resposta" className="mt-6 cartao p-5 sm:p-6">
          <h2 id="titulo-resposta" className="text-lg font-semibold">
            Resposta: {s.decisao ? DECISAO_DA_SOLICITACAO[s.decisao].rotulo : ''}
          </h2>
          {s.respondidaEm ? (
            <p className="mt-1 text-sm text-tinta-suave">
              Em {dataHora(s.respondidaEm, fuso)}
              {s.responsavelNome ? `, por ${s.responsavelNome}` : ''}.
            </p>
          ) : null}
          {s.resposta ? <Paragrafos texto={s.resposta} /> : null}
          {s.arquivo ? (
            <p className="mt-3 text-sm">
              PDF anexado:{' '}
              <a href={`/api/arquivos/${s.arquivo.chave}`} target="_blank" rel="noopener" className={CLASSE_LINK}>
                {s.arquivo.nome}
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            </p>
          ) : null}
        </section>
      )}
    </>
  );
}
