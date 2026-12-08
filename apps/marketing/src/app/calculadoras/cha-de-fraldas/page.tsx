import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata } from "@/lib/calc-seo";

export const metadata = calcMetadata("cha-de-fraldas");

export default function Page() {
  return <CalcLayout tipo="cha-de-fraldas" />;
}
