import Link from 'next/link';
import { TelaDeEntrada } from '@/components/TelaDeEntrada';
import { CLASSE_LINK_BOTAO } from '@/components/ui';

export default function NaoEncontrado() {
  return (
    <TelaDeEntrada titulo="Página não encontrada" descricao="O endereço não existe ou você não tem acesso a ele.">
      <Link href="/" className={`mt-6 ${CLASSE_LINK_BOTAO}`}>
        Voltar ao início
      </Link>
    </TelaDeEntrada>
  );
}
