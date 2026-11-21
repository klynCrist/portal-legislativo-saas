import Link from 'next/link';

/** 404 dentro da vitrine do órgão (com cabeçalho e rodapé dele). */
export default function NaoEncontradoNoPortal() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="mt-3 text-gray-800">O endereço não existe ou mudou de lugar.</p>
      <ul className="mt-6 space-y-2">
        <li>
          <Link href="/" className="text-primaria-forte underline">
            Ir para a página inicial
          </Link>
        </li>
        <li>
          <Link href="/mapa-do-site" className="text-primaria-forte underline">
            Ver o mapa do site
          </Link>
        </li>
      </ul>
    </div>
  );
}
