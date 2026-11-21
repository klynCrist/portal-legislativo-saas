import { notFound } from 'next/navigation';

// Caminho que não existe na vitrine: 404 com a casca do órgão (o not-found de [host]).
export default function CaminhoDesconhecido() {
  notFound();
}
