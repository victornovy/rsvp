/**
 * Normaliza um telefone para o formato internacional (`+5511999990000`).
 * Número sem DDI é tratado como brasileiro. Devolve null se não parece
 * telefone (menos de 10 ou mais de 15 dígitos, ou letras no meio).
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[+\d\s().-]+$/.test(trimmed)) return null;

  const hasPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");

  if (!hasPlus) {
    // 0XX... (discagem com zero) e número nacional com DDD (10 ou 11 dígitos)
    digits = digits.replace(/^0+/, "");
    if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) return null;
  return `+${digits}`;
}

/** `+5511999990000` → `(11) 99999-0000`; outros países ficam como estão. */
export function formatPhone(phone: string): string {
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(phone);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : phone;
}
