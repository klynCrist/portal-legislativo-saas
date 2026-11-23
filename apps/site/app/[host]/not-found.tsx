import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { CampoDeBusca } from '@/components/CampoDeBusca';
import { Icone } from '@/components/Icone';

/** 404 dentro da vitrine do órgão (com cabeçalho e rodapé dele): buscar ou voltar a um ponto conhecido. */
export default function NaoEncontradoNoPortal() {
  return (
    <>
      <CabecalhoDaPagina titulo="Página não encontrada" descricao={<p>O endereço não existe ou mudou de lugar.</p>}>
        <CampoDeBusca
          id="busca-404"
          rotuloDoFormulario="Buscar no portal"
          rotulo="O que você procura?"
          placeholder="O que você procura?"
          className="max-w-xl"
        />
      </CabecalhoDaPagina>
      <ul className="flex flex-wrap gap-3">
        <li>
          <Link href="/" className="botao botao-secundario">
            <Icone nome="inicio" className="size-4" />
            Ir para a página inicial
          </Link>
        </li>
        <li>
          <Link href="/mapa-do-site" className="botao botao-secundario">
            <Icone nome="mapa" className="size-4" />
            Ver o mapa do site
          </Link>
        </li>
      </ul>
    </>
  );
}
