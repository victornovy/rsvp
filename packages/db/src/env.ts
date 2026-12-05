/**
 * Leitura centralizada das variáveis públicas do Supabase.
 *
 * Padrão de chaves novo do Supabase (Project Settings → API Keys):
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY → `sb_publishable_...` (substitui a anon key)
 *   SUPABASE_SECRET_KEY                  → `sb_secret_...` (substitui a service_role;
 *                                          lida só em service.ts, nunca aqui)
 *
 * Os acessos a `process.env.NEXT_PUBLIC_*` precisam ser literais (não
 * dinâmicos) para o Next.js conseguir embutir os valores no bundle do client.
 * Este módulo é seguro para o browser e para o edge runtime (middleware).
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Variável de ambiente ${name} não configurada. ` +
        "Veja a seção \"Variáveis de ambiente\" do README.",
    );
  }
  return value;
}

export function getSupabaseUrl(): string {
  return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function getSupabasePublishableKey(): string {
  return required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
