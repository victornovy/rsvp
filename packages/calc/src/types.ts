/** Calculadoras disponíveis. O id é também o segmento da URL em /calculadoras. */
export const CALC_TIPOS = [
  "churrasco",
  "festa-infantil",
  "bebidas",
  "comparecimento",
  "casamento",
  "cha-de-fraldas",
] as const;
export type CalcTipo = (typeof CALC_TIPOS)[number];

/** Calculadoras que devolvem lista de compras (todas menos comparecimento). */
export type CalcTipoLista = Exclude<CalcTipo, "comparecimento">;

export type UnidadeBase = "g" | "ml" | "un";

export interface CalcItem {
  id: string;
  /** "Carnes", "Bebidas", "Descartáveis"… — agrupa a tabela. */
  categoria: string;
  nome: string;
  /** Quantidade necessária, na unidade base (antes de arredondar para a compra). */
  quantidade: number;
  unidadeBase: UnidadeBase;
  /** Como comprar: "3 sacos de 5 kg", "4 caixas com 12 latas". */
  compra: string;
  /** Custo estimado da compra (já arredondada), em reais. */
  custoEstimado: number;
  /** Observação curta, ex.: "trazido pelos convidados". */
  nota?: string;
}

export interface CalcResult {
  tipo: CalcTipoLista;
  /** Total de pessoas usado no cálculo. */
  pessoas: number;
  itens: CalcItem[];
  custoTotal: number;
  custoPorPessoa: number;
  /** Frase-resumo ("8,5 kg de carne para 20 pessoas"): H1, meta e imagem OG. */
  destaque: string;
}

/** Divisão do público confirmado, quando o evento pergunta a idade. */
export interface PublicoDividido {
  adultos: number;
  criancas: number;
}
