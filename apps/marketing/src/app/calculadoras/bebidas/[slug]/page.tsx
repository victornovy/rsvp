import { notFound } from "next/navigation";
import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata, calcN, calcStaticParams } from "@/lib/calc-seo";

/** Só os N da lista (PAGINAS["bebidas"].ns): qualquer outro número é 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return calcStaticParams("bebidas");
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const n = calcN("bebidas", params.slug);
  return n ? calcMetadata("bebidas", n) : {};
}

export default function Page({ params }: { params: { slug: string } }) {
  const n = calcN("bebidas", params.slug);
  if (!n) notFound();
  return <CalcLayout tipo="bebidas" n={n} />;
}
