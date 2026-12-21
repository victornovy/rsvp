import { z } from "zod";
import { MAX_ESTADO_CHARS } from "@rsvp/calc";
import { FREE_PEOPLE_LIMIT, PURCHASABLE_ADDONS } from "@/lib/pricing";
import { CLIENT_FUNNEL_STEPS, FUNNEL_PLACEMENTS } from "@/lib/funnel";
import { normalizePhone } from "@/lib/phone";
import { EVENT_THEME_KEYS } from "@/lib/event-themes";
import { MAX_DIETARY_CHARS } from "@/lib/dietary";

/** Teto da cota de acompanhantes por convite (mesmo `check` do banco). */
export const MAX_COMPANIONS = 10;
/** Convites por envio (um por um ou lista colada). */
export const MAX_INVITES_PER_REQUEST = 200;

const guestName = z.string().trim().min(1, "Nome é obrigatório").max(200);
/** Restrições alimentares do grupo (opção `ask_dietary`). Vazio = nenhuma. */
const dietary = z.string().trim().max(MAX_DIETARY_CHARS, `Use até ${MAX_DIETARY_CHARS} caracteres nas restrições alimentares`).nullable().optional();
/** Idade na data do evento (opção `ask_age`). Nulo = não informada. */
const guestAge = z.coerce.number().int().min(0, "Idade inválida").max(120, "Idade inválida").nullable().optional();
const companionsAllowed = z.coerce.number().int().min(0).max(MAX_COMPANIONS);
const phone = z
  .string()
  .trim()
  .max(40)
  .transform((value, ctx) => {
    if (!value) return null;
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Telefone inválido: ${value}` });
      return z.NEVER;
    }
    return normalized;
  });

const eventFieldsSchema = z.object({
  title: z.string().trim().min(1, "Título é obrigatório").max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  event_date: z.string().datetime({ offset: true }).or(z.string().min(1)),
  location: z.string().trim().max(300).optional().nullable(),
  image_url: z.string().url().optional().nullable(),
  max_people: z.coerce.number().int().min(1).max(100000).default(FREE_PEOPLE_LIMIT),
  anti_penetra: z.boolean().default(false),
  invite_mode: z.enum(["open", "list"]).default("open"),
  default_companions: z.coerce.number().int().min(0).max(MAX_COMPANIONS).default(0),
  allow_manual_checkin: z.boolean().default(false),
  ask_age: z.boolean().default(false),
  child_age_limit: z.coerce.number().int().min(0).max(17).nullable().optional(),
  whatsapp_message_template: z.string().trim().max(1000).optional().nullable(),
  // Opcionais: o formulário só manda quando o organizador mexe neles, para
  // funcionar antes de a migração 20261221003000 chegar ao banco.
  theme: z.enum(EVENT_THEME_KEYS).optional(),
  ask_dietary: z.boolean().optional(),
});

export const eventCreateSchema = eventFieldsSchema.extend({
  /**
   * Estado da calculadora (base64url, deep link de /calculadoras no
   * marketing). Só na criação; o servidor decodifica e saneia com
   * `decodificarEstado` — um valor inválido é ignorado, não bloqueia o evento.
   */
  calc: z.string().max(MAX_ESTADO_CHARS).optional().nullable(),
});

/** Edição: os mesmos campos, todos opcionais — o cálculo não muda depois de criado. */
export const eventUpdateSchema = eventFieldsSchema.partial();

export const rsvpConfirmSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(200),
  contact: z.string().trim().max(200).optional().nullable(),
  age: guestAge,
  dietary,
  companions: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Nome do acompanhante é obrigatório").max(200),
        age: guestAge,
      }),
    )
    .max(50)
    .default([]),
});

export const rsvpResponseSchema = z.object({
  response: z.enum(["yes", "no", "pending"]),
  name: z.string().trim().min(1).max(200).optional(),
  contact: z.string().trim().max(200).optional().nullable(),
});

export const validatorLinkCreateSchema = z.object({
  label: z.string().trim().max(80).optional().nullable(),
  expires_at: z.string().datetime({ offset: true }).optional().nullable(),
});

export const checkinSchema = z.object({
  qr_token: z.string().trim().min(1, "QR inválido").max(64),
});

export const manualCheckinSchema = z.object({
  guest_id: z.string().uuid("Convidado inválido"),
});

export const checkinSearchSchema = z.object({
  q: z.string().trim().min(3, "Digite ao menos 3 letras").max(100),
});

export const checkoutCreateSchema = z.object({
  addon: z.enum(PURCHASABLE_ADDONS),
  people_limit: z.coerce.number().int().positive().optional(),
  // Onde a compra começou, só para o funil.
  placement: z.enum(FUNNEL_PLACEMENTS).optional(),
});

export const funnelEventSchema = z.object({
  event_id: z.string().uuid().nullable().optional(),
  addon: z.enum(PURCHASABLE_ADDONS),
  step: z.enum(CLIENT_FUNNEL_STEPS),
  placement: z.enum(FUNNEL_PLACEMENTS),
});

export const inviteCreateSchema = z.object({
  invites: z
    .array(
      z.object({
        name: guestName,
        contact: phone.optional().nullable(),
        companions_allowed: companionsAllowed.optional(),
      }),
    )
    .min(1, "Informe ao menos um convidado")
    .max(MAX_INVITES_PER_REQUEST, `No máximo ${MAX_INVITES_PER_REQUEST} convidados por vez`),
});

export const inviteUpdateSchema = z
  .object({
    name: guestName.optional(),
    contact: phone.optional().nullable(),
    companions_allowed: companionsAllowed.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "Nada para alterar");

/** Resposta de um convite — pelo organizador ou pelo próprio convidado. */
export const inviteResponseSchema = z.object({
  response: z.enum(["yes", "no"]),
  age: guestAge,
  dietary,
  companions: z
    .array(z.object({ name: guestName, age: guestAge }))
    .max(MAX_COMPANIONS)
    .default([]),
});

export const inviteCancelSchema = z.object({
  cancelled: z.boolean(),
});

/**
 * Com `ask_age` ligado, o convidado informa a idade de todo o grupo. O
 * organizador, respondendo no lugar dele, pode deixar em branco.
 */
export function missingAgeError(ages: (number | null | undefined)[]) {
  return ages.some((age) => age === null || age === undefined)
    ? "Informe a idade de todos (na data do evento)."
    : null;
}
