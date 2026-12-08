import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata } from "@/lib/calc-seo";

export const metadata = calcMetadata("festa-infantil");

export default function Page() {
  return <CalcLayout tipo="festa-infantil" />;
}
