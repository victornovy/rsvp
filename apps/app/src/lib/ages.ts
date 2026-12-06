/** Padrão sugerido ao ligar "perguntar idade": crianças até 5 anos. */
export const DEFAULT_CHILD_AGE_LIMIT = 5;

export interface AgeSummary {
  adults: number;
  children: number;
  unknown: number;
  /** Crianças são quem tem até esta idade (inclusive). */
  childAgeLimit: number;
}

/**
 * Adultos x crianças entre os confirmados. Criança = idade até o limite do
 * evento (inclusive). Sem limite salvo, usa o padrão. Quem não informou a
 * idade fica em `unknown` (ex.: confirmou antes de o organizador ligar a
 * opção, ou foi confirmado pelo organizador sem idade).
 */
export function summarizeAges(
  ages: (number | null)[],
  childAgeLimit: number | null,
): AgeSummary {
  const limit = childAgeLimit ?? DEFAULT_CHILD_AGE_LIMIT;
  const summary: AgeSummary = { adults: 0, children: 0, unknown: 0, childAgeLimit: limit };
  for (const age of ages) {
    if (age === null) summary.unknown++;
    else if (age <= limit) summary.children++;
    else summary.adults++;
  }
  return summary;
}

export function ageGroupLabel(age: number | null, childAgeLimit: number | null) {
  if (age === null) return "";
  return age <= (childAgeLimit ?? DEFAULT_CHILD_AGE_LIMIT) ? "criança" : "adulto";
}
