/**
 * Arredondamento para a unidade em que as coisas são vendidas: latas em
 * caixas, carvão em sacos, salgados em centos. Tudo arredonda para cima —
 * faltar é pior do que sobrar um pouco.
 */

/** Pacotes de `tamanho` para cobrir `quantidade`. */
export function pacotes(quantidade: number, tamanho: number): number {
  if (quantidade <= 0) return 0;
  return Math.ceil(quantidade / tamanho - 1e-9);
}

/** Arredonda para cima no múltiplo de `passo` (ex.: 0,5 kg). */
export function paraCima(valor: number, passo: number): number {
  if (valor <= 0) return 0;
  return Math.ceil(valor / passo - 1e-9) * passo;
}

export interface OpcaoEmbalagem {
  tamanho: number;
  preco: number;
}

export interface Combinacao {
  /** Quantidade de embalagens por tamanho, na mesma ordem das opções. */
  quantidades: number[];
  total: number;
  custo: number;
}

/**
 * Combinação mais barata de embalagens que cobre `quantidade` (ex.: sacos de
 * carvão de 3 kg e 5 kg). Empate no custo: a que sobra menos; depois, a de
 * menos embalagens. As quantidades aqui são pequenas (dezenas), então uma
 * busca exaustiva em dois tamanhos é suficiente; com mais tamanhos, cai no
 * maior que couber.
 */
export function melhorCombinacao(quantidade: number, opcoes: OpcaoEmbalagem[]): Combinacao {
  if (quantidade <= 0 || opcoes.length === 0) {
    return { quantidades: opcoes.map(() => 0), total: 0, custo: 0 };
  }
  if (opcoes.length === 1) {
    const n = pacotes(quantidade, opcoes[0].tamanho);
    return { quantidades: [n], total: n * opcoes[0].tamanho, custo: n * opcoes[0].preco };
  }
  const [a, b, ...resto] = opcoes;
  let melhor: Combinacao | null = null;
  const maxA = pacotes(quantidade, a.tamanho);
  for (let na = 0; na <= maxA; na += 1) {
    const faltando = quantidade - na * a.tamanho;
    const nb = faltando > 0 ? pacotes(faltando, b.tamanho) : 0;
    const total = na * a.tamanho + nb * b.tamanho;
    const custo = na * a.preco + nb * b.preco;
    const candidato: Combinacao = { quantidades: [na, nb, ...resto.map(() => 0)], total, custo };
    if (
      !melhor ||
      custo < melhor.custo - 1e-9 ||
      (Math.abs(custo - melhor.custo) < 1e-9 &&
        (total < melhor.total || (total === melhor.total && na + nb < soma(melhor.quantidades))))
    ) {
      melhor = candidato;
    }
  }
  return melhor!;
}

function soma(valores: number[]): number {
  return valores.reduce((acc, v) => acc + v, 0);
}

/** Salgados e doces são encomendados em centos; o meio cento (50) é o menor passo. */
export const MEIO_CENTO = 50;

/** Arredonda para cima no meio cento. */
export function paraCentos(unidades: number): number {
  return paraCima(unidades, MEIO_CENTO);
}

/**
 * Divide `total` em partes inteiras proporcionais aos pesos, somando
 * exatamente `total` (método do maior resto).
 */
export function dividirProporcional(total: number, pesos: number[]): number[] {
  const somaPesos = soma(pesos);
  if (total <= 0 || somaPesos <= 0) return pesos.map(() => 0);
  const exatos = pesos.map((p) => (total * p) / somaPesos);
  const partes = exatos.map(Math.floor);
  let restante = total - soma(partes);
  const ordem = exatos
    .map((valor, indice) => ({ indice, resto: valor - Math.floor(valor) }))
    .sort((x, y) => y.resto - x.resto || x.indice - y.indice);
  for (const { indice } of ordem) {
    if (restante <= 0) break;
    partes[indice] += 1;
    restante -= 1;
  }
  return partes;
}

/**
 * Como `dividirProporcional`, mas sem pesos (tudo zero) põe o total no
 * primeiro grupo — usado para levar um cálculo a outro número de pessoas.
 */
export function redistribuir(total: number, pesos: number[]): number[] {
  if (pesos.every((p) => p <= 0)) return pesos.map((_, i) => (i === 0 ? Math.max(0, total) : 0));
  return dividirProporcional(total, pesos);
}
