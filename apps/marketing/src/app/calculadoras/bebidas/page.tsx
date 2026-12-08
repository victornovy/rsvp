import { CalcLayout } from "@/components/calc/CalcLayout";
import { calcMetadata } from "@/lib/calc-seo";

export const metadata = calcMetadata("bebidas");

export default function Page() {
  return <CalcLayout tipo="bebidas" />;
}
