/** Endereço que não pertence a nenhum órgão: sem casca (não há tema nem menu para mostrar). */
export default function NaoEncontrado() {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-bold tracking-[0.08em] text-tinta-fraca uppercase">Erro 404</p>
      <h1 className="mt-3 font-serif text-3xl font-semibold tracking-[-0.015em] text-tinta">Página não encontrada</h1>
      <p className="mt-3 text-lg text-tinta-suave">Este endereço não corresponde a nenhum portal ou página.</p>
    </div>
  );
}
