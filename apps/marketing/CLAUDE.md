# apps/marketing — CLAUDE.md

Landing pública (`confirmapresenca.com.br`), indexável. Nesta fase é um **stub
intencional**: uma página estática com CTA para `apps/app/login`. Leia
também o `CLAUDE.md` da raiz.

## O que existe / o que não existe

- Sem autenticação, sem chamadas a Supabase, sem dados sensíveis. O único
  dado dinâmico é `NEXT_PUBLIC_APP_URL` (usado para montar o link de CTA).
- Não há `noindex` aqui de propósito — este app deve ser indexado pelo
  Google. Não copie o `robots.ts`/metadata de `apps/app` para cá.
- Não adicione formulários, coleta de e-mail ou qualquer chamada de API
  autenticada aqui sem antes verificar se não deveria simplesmente virar uma
  página em `apps/app`. Este app não tem sessão nem RLS por trás.

## Padrões de segurança específicos deste app

- **Nunca importe `@rsvp/db` aqui além de tipos/constantes públicas.** Este
  app não deve ter acesso a `SUPABASE_SECRET_KEY` nem à publishable key —
  ele não fala com o banco. Se uma feature futura exigir isso (ex.: mostrar
  contagem de eventos criados), prefira buscar via uma rota pública de
  `apps/app` em vez de duplicar credenciais Supabase neste app.
- **Todo conteúdo aqui é público por definição** — não coloque nada neste
  app (texto, imagem, variável de ambiente) que não deva ser visto por
  qualquer visitante e indexado por buscadores.
- **Anúncios (AdSense) só no blog** (`<AdSlot />`), nunca na home, em
  preços ou contato — são páginas de conversão. Qualquer novo script de
  terceiro com cookies precisa constar em `/privacidade`.
- **Texto do blog e das páginas:** guia prático para quem organiza; não
  descreva como o produto é construído, não prometa recurso que não
  existe e não use jargão interno (add-on, tier, upsell).
- **`<title>` de post com até 40 caracteres** (`SEO_TITLE_MAX` em
  `src/lib/blog.ts`; o layout soma " — Confirma Presença" e o Google corta
  por volta de 60). Título longo pede um `seoTitle` curto no frontmatter —
  o build falha sem ele.
- **CTAs para o produto devem apontar para `NEXT_PUBLIC_APP_URL`**, nunca
  hardcode o domínio — isso já é o padrão em `src/app/page.tsx`; mantenha
  ao adicionar novas páginas.
