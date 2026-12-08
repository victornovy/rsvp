import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata } from "@/lib/calc-seo";

export const metadata = calcMetadata("casamento");

export default function Page() {
  return <CalcLayout tipo="casamento" />;
}
