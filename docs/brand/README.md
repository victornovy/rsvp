# Marca — Confirma Presença

| Arquivo | Uso |
|---|---|
| `logo.svg` | Logo horizontal (ícone + nome), para fundo claro |
| `logo-inverted.svg` | Mesmo logo para fundo ameixa/escuro |
| `icon.svg` | Ícone "Selo" sozinho (igual a `apps/*/src/app/icon.svg`, o favicon) |
| `icon-180.png` | Ícone quadrado sem transparência (apple-icon, tela de consentimento do Google, avatar de redes) |

O texto dos SVGs de logo está **em contorno** (Fraunces itálico, peso 500,
opsz 72), então não depende de fonte instalada. No site e no app o logo é o
componente `Logo` (`apps/*/src/components/Logo.tsx`), que usa a fonte real e
a geometria de `@rsvp/brand` (`BRAND_MARK`).

Cores: ameixa `#3F1832`, goiaba `#E2551F` (o ponto), papel `#EEF0EE`.
Mudou o ícone? Atualize `BRAND_MARK`, os `icon.svg` dos dois apps e os
arquivos desta pasta juntos.
