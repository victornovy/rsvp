import { notFound } from "next/navigation";
import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata, calcN, calcStaticParams } from "@/lib/calc-seo";

/** Só os N da lista (PAGINAS["churrasco"].ns): qualquer outro número é 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return calcStaticParams("churrasco");
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const n = calcN("churrasco", params.slug);
  return n ? calcMetadata("churrasco", n) : {};
}

export default function Page({ params }: { params: { slug: string } }) {
  const n = calcN("churrasco", params.slug);
  if (!n) notFound();
  return <CalcLayout tipo="churrasco" n={n} />;
}
