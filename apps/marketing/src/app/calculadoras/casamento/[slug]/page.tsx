import { notFound } from "next/navigation";
import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata, calcN, calcStaticParams } from "@/lib/calc-seo";

/** Só os N da lista (PAGINAS["casamento"].ns): qualquer outro número é 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return calcStaticParams("casamento");
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const n = calcN("casamento", params.slug);
  return n ? calcMetadata("casamento", n) : {};
}

export default function Page({ params }: { params: { slug: string } }) {
  const n = calcN("casamento", params.slug);
  if (!n) notFound();
  return <CalcLayout tipo="casamento" n={n} />;
}
