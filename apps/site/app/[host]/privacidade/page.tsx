import type { Metadata } from 'next';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Privacidade e proteção de dados' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Privacidade({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const { encarregado } = orgao;

  return (
    <div className="max-w-3xl space-y-8 text-gray-800">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Privacidade e proteção de dados</h1>
        <p className="mt-4">
          A {orgao.nomeOficial} trata dados pessoais de acordo com a Lei Geral de Proteção de Dados
          Pessoais (Lei nº 13.709/2018).
        </p>
      </div>

      <section aria-labelledby="titulo-navegacao">
        <h2 id="titulo-navegacao" className="text-xl font-semibold text-gray-900">
          Navegação no portal
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>O portal não usa cookies de rastreamento nem de publicidade.</li>
          <li>
            As preferências de acessibilidade (tamanho da fonte e contraste) e o aviso de cookies ficam
            guardados só no seu navegador.
          </li>
          <li>
            O tradutor VLibras é carregado do serviço oficial do governo federal (vlibras.gov.br) e segue a
            política de privacidade desse serviço.
          </li>
        </ul>
      </section>

      <section aria-labelledby="titulo-direitos">
        <h2 id="titulo-direitos" className="text-xl font-semibold text-gray-900">
          Seus direitos
        </h2>
        <p className="mt-3">
          Pela LGPD (art. 18), você pode pedir a confirmação de que seus dados são tratados, o acesso a eles,
          a correção, a anonimização ou a eliminação, entre outros direitos.
        </p>
      </section>

      <section aria-labelledby="titulo-encarregado">
        <h2 id="titulo-encarregado" className="text-xl font-semibold text-gray-900">
          Encarregado pelo tratamento de dados
        </h2>
        {encarregado.nome || encarregado.email ? (
          <p className="mt-3">
            {encarregado.nome ?? 'Encarregado de dados'}
            {encarregado.email ? (
              <>
                {' '}
                ·{' '}
                <a href={`mailto:${encarregado.email}`} className="text-primaria-forte underline">
                  {encarregado.email}
                </a>
              </>
            ) : null}
          </p>
        ) : (
          <p className="mt-3">
            Para assuntos de proteção de dados, fale com a Câmara pelos canais de atendimento informados no
            rodapé.
          </p>
        )}
      </section>
    </div>
  );
}
