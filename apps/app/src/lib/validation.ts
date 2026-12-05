import { z } from "zod";
import { FREE_PEOPLE_LIMIT } from "@/lib/pricing";

export const eventCreateSchema = z.object({
  title: z.string().trim().min(1, "Título é obrigatório").max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  event_date: z.string().datetime({ offset: true }).or(z.string().min(1)),
  location: z.string().trim().max(300).optional().nullable(),
  image_url: z.string().url().optional().nullable(),
  max_people: z.coerce.number().int().min(1).max(100000).default(FREE_PEOPLE_LIMIT),
  anti_penetra: z.boolean().default(false),
  whatsapp_message_template: z.string().trim().max(1000).optional().nullable(),
});

export const eventUpdateSchema = eventCreateSchema.partial();

export const rsvpConfirmSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(200),
  contact: z.string().trim().max(200).optional().nullable(),
  companions: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Nome do acompanhante é obrigatório").max(200),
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

export const checkoutCreateSchema = z.object({
  addon: z.enum(["scale", "remove_ads", "custom_domain", "whatsapp"]),
  people_limit: z.coerce.number().int().positive().optional(),
});
