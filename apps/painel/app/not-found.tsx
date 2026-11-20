import Link from 'next/link';

export default function NaoEncontrado() {
  return (
    <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-gray-700">O endereço não existe ou você não tem acesso a ele.</p>
      <Link href="/" className="mt-6 inline-block underline">
        Voltar ao início
      </Link>
    </main>
  );
}
