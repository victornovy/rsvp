import { notFound } from "next/navigation";
import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata, calcN, calcStaticParams } from "@/lib/calc-seo";

/** Só os N da lista (PAGINAS["festa-infantil"].ns): qualquer outro número é 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return calcStaticParams("festa-infantil");
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const n = calcN("festa-infantil", params.slug);
  return n ? calcMetadata("festa-infantil", n) : {};
}

export default function Page({ params }: { params: { slug: string } }) {
  const n = calcN("festa-infantil", params.slug);
  if (!n) notFound();
  return <CalcLayout tipo="festa-infantil" n={n} />;
}
