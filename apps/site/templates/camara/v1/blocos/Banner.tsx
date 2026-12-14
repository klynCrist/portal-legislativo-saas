import { imagensPorChave } from '@portal/db';
import Link from 'next/link';
import { Icone } from '@/components/Icone';
import { ImagemDoArquivo } from '@/components/ImagemDoArquivo';
import { FundoDaFaixa } from './FundoDaFaixa';
import type { PropsDoComponente } from './tipos';

/**
 * Banner de campanha: uma chamada de impacto, com o título grande, o texto e um botão. Com
 * imagem, ela fica no fundo, escurecida pelo véu (contraste AA do texto branco garantido) e
 * com a descrição que o órgão escreveu (eMAG); o botão é branco. Sem imagem (ou se ela saiu
 * da biblioteca), a cor da Câmara com os arcos do plenário.
 */
export async function Banner({ orgao, id, props, classe }: PropsDoComponente<'Banner'>) {
  const imagem = props.imagem ? ((await imagensPorChave(orgao.id, [props.imagem])).get(props.imagem) ?? null) : null;
  const temBotao = Boolean(props.botao && props.link);

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <div
        className={`relative isolate overflow-hidden rounded-[2rem] ${imagem ? 'sobre-foto a11y-hc-fundo bg-tinta text-white' : 'sobre-primaria text-primaria-texto'}`}
      >
        <div className="max-w-[42rem] px-6 py-14 sm:px-12 sm:py-20 lg:px-16 lg:py-24">
          <h2 id={`titulo-${id}`} className="font-serif text-3xl leading-[1.1] font-semibold tracking-[-0.02em] sm:text-5xl">
            {props.titulo}
          </h2>
          {props.texto ? <p className="mt-5 text-lg leading-relaxed sm:text-xl">{props.texto}</p> : null}
          {temBotao ? (
            <Link href={props.link} className={`botao group mt-9 ${imagem ? 'botao-claro' : 'botao-invertido'}`}>
              {props.botao}
              {props.link.startsWith('http') ? (
                <>
                  <Icone nome="externo" className="size-4" />
                  <span className="sr-only"> (site externo)</span>
                </>
              ) : (
                <Icone nome="seta-direita" className="size-4 transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
              )}
            </Link>
          ) : null}
        </div>
        {imagem ? (
          <>
            {/* Depois do texto: o leitor de tela lê o título antes da descrição da imagem. */}
            <ImagemDoArquivo
              imagem={imagem}
              alt={props.descricaoDaImagem}
              sizes="(min-width: 72rem) 72rem, 100vw"
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <div aria-hidden="true" className="veu-do-banner a11y-hc-fundo absolute inset-0 -z-10" />
          </>
        ) : (
          <FundoDaFaixa fundo="padrao" className="inset-0" />
        )}
      </div>
    </section>
  );
}
