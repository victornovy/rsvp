"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Event } from "@rsvp/db";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { ImagePlusIcon, XIcon } from "@/components/icons";
import { useToast } from "@/components/ui/Toast";
import { FREE_PEOPLE_LIMIT, SCALE_TIERS, formatBRL, scaleUpgradeCents } from "@/lib/pricing";
import { ADDON_INCLUDES } from "@/components/upsell/AddonReviewSheet";
import { ScaleUpsellCard, recommendedTier } from "@/components/upsell/ScaleUpsellCard";
import { CheckoutReviewSheet } from "@/components/upsell/CheckoutReviewSheet";
import { startCheckout } from "@/lib/checkout-client";
import { trackFunnel, trackShownOnce } from "@/lib/funnel";
import { DEFAULT_CHILD_AGE_LIMIT } from "@/lib/ages";
import {
  DEFAULT_EVENT_THEME,
  EVENT_THEMES,
  EVENT_THEME_KEYS,
  type EventThemeKey,
} from "@/lib/event-themes";

/** Valores iniciais vindos de uma calculadora do site (só na criação). */
export interface EventPrefill {
  title: string;
  /** Pessoas do cálculo. */
  people: number;
  /** Estado da calculadora (base64url), enviado como está para a API. */
  calc: string;
  calcLabel: string;
}

interface EventFormProps {
  mode: "create" | "edit";
  event?: Event;
  /**
   * Teto contratado do evento (o grátis ou o add-on `scale`). O servidor e
   * o banco aplicam o mesmo limite; aqui é só para a UI não oferecer um
   * valor que vai ser recusado.
   */
  peopleCap: number;
  /** Já pago pelos pacotes ativos do evento: o upgrade cobra só a diferença. */
  paidScaleCents?: number;
  prefill?: EventPrefill;
}

function toLocalDateTimeInput(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

const fieldLabel = "block text-xs font-semibold uppercase tracking-wide text-ink-muted";
const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-guava";

const INVITE_MODES = [
  {
    value: "open" as const,
    label: "Link aberto",
    description: "Você compartilha um link e cada convidado informa o próprio nome.",
  },
  {
    value: "list" as const,
    label: "Lista de convidados",
    description: "Você cadastra quem vai e cada um recebe um link pessoal para confirmar.",
  },
];

function FormSection({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-card p-5 sm:p-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-guava">{eyebrow}</p>
      <h2 className="mt-1 font-display text-lg text-ink">{title}</h2>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

export function EventForm({ mode, event, peopleCap, paidScaleCents = 0, prefill }: EventFormProps) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(event?.title ?? prefill?.title ?? "");
  const [eventDate, setEventDate] = useState(toLocalDateTimeInput(event?.event_date));
  const [location, setLocation] = useState(event?.location ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  // Um evento que já está acima do teto (ex.: add-on cancelado) pode manter
  // o valor atual, só não pode subir mais.
  const maxPeopleCeiling = Math.max(peopleCap, event?.max_people ?? 0);
  // O campo aceita valores acima do teto: em vez de travar em silêncio,
  // mostramos a oferta de mais vagas (o servidor e o banco nunca gravam
  // acima do teto; quem sobe o limite é o webhook do pagamento).
  // O número da calculadora entra limitado ao teto: a oferta de mais vagas
  // só aparece se o próprio organizador aumentar o campo (nunca sozinha).
  const [maxPeople, setMaxPeople] = useState(
    Math.min(event?.max_people ?? (prefill ? Math.max(1, prefill.people) : FREE_PEOPLE_LIMIT), maxPeopleCeiling),
  );
  const clampPeople = (n: number) =>
    Math.min(100000, Math.max(1, Number.isFinite(n) ? Math.trunc(n) : 1));
  const overCap = maxPeople > maxPeopleCeiling;
  // Funil: no formulário de criação o evento ainda não existe (event_id nulo).
  const funnelEventId = event?.id ?? null;

  useEffect(() => {
    if (overCap) trackShownOnce({ eventId: funnelEventId, addon: "scale", placement: "event_form" });
  }, [overCap, funnelEventId]);

  function trackFormStep(step: "clicked" | "dismissed") {
    trackFunnel({ eventId: funnelEventId, addon: "scale", step, placement: "event_form" });
  }
  const [pickedTier, setPickedTier] = useState<number | null>(null);
  const recommended = overCap ? recommendedTier(peopleCap, maxPeople) : null;
  // Pacote escolhido, se ainda serve para o número pedido; senão o recomendado.
  const selectedTier =
    pickedTier !== null &&
    pickedTier > peopleCap &&
    (pickedTier >= maxPeople || pickedTier === recommended?.peopleLimit)
      ? SCALE_TIERS.find((tier) => tier.peopleLimit === pickedTier) ?? recommended
      : recommended;
  const [reviewOpen, setReviewOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const keepFreeRef = useRef(false);
  const [antiPenetra, setAntiPenetra] = useState(event?.anti_penetra ?? false);
  const [inviteMode, setInviteMode] = useState<"open" | "list">(
    event?.invite_mode === "list" ? "list" : "open",
  );
  const [defaultCompanions, setDefaultCompanions] = useState(event?.default_companions ?? 0);
  const [allowManualCheckin, setAllowManualCheckin] = useState(event?.allow_manual_checkin ?? false);
  const [askAge, setAskAge] = useState(event?.ask_age ?? false);
  const [childAgeLimit, setChildAgeLimit] = useState(
    event?.child_age_limit ?? DEFAULT_CHILD_AGE_LIMIT,
  );
  // Tema e restrição alimentar: valor salvo (ou o padrão, se o banco ainda
  // não tem a coluna). Só vão no payload quando mudam — ver saveEvent.
  const initialTheme: EventThemeKey =
    event?.theme && event.theme in EVENT_THEMES ? (event.theme as EventThemeKey) : DEFAULT_EVENT_THEME;
  const initialAskDietary = event?.ask_dietary ?? false;
  const [theme, setTheme] = useState<EventThemeKey>(initialTheme);
  const [askDietary, setAskDietary] = useState(initialAskDietary);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(event?.image_url ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImageFile(file);
    if (file) {
      setImagePreview(URL.createObjectURL(file));
    }
  }

  function removeImage() {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function uploadImage(): Promise<string | null> {
    if (!imageFile) return imagePreview ? event?.image_url ?? null : null;

    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Sessão expirada.");

    const extension = imageFile.name.split(".").pop() ?? "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("event-images")
      .upload(path, imageFile, { upsert: false });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data } = supabase.storage.from("event-images").getPublicUrl(path);
    return data.publicUrl;
  }

  /** Salva o evento e devolve o registro salvo (ou null, já com o erro na tela). */
  async function saveEvent(maxPeopleToSave: number): Promise<Event | null> {
    setError(null);
    try {
      const imageUrl = await uploadImage();

      const payload = {
        title,
        event_date: new Date(eventDate).toISOString(),
        location: location || null,
        description: description || null,
        image_url: imageUrl,
        max_people: maxPeopleToSave,
        anti_penetra: antiPenetra,
        invite_mode: inviteMode,
        default_companions: defaultCompanions,
        // Sem QR não há entrada manual: desligar o anti-penetra desliga as duas.
        allow_manual_checkin: antiPenetra && allowManualCheckin,
        ask_age: askAge,
        child_age_limit: childAgeLimit,
        // Só quando mudam: assim salvar um evento continua funcionando se a
        // migração das colunas ainda não chegou ao banco.
        ...(theme !== initialTheme ? { theme } : {}),
        ...(askDietary !== initialAskDietary ? { ask_dietary: askDietary } : {}),
        ...(mode === "create" && prefill ? { calc: prefill.calc } : {}),
      };

      const url = mode === "create" ? "/api/events" : `/api/events/${event!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        const message = json.error?.message ?? "Não foi possível salvar o evento.";
        setError(message);
        toast.error(message);
        return null;
      }

      if (json.warning) {
        toast.info(json.warning.message);
      }
      return json.event as Event;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro inesperado.";
      setError(message);
      toast.error(message);
      return null;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const keepFree = keepFreeRef.current;
    keepFreeRef.current = false;

    // Pediu mais do que o plano permite: revisão do pagamento antes de tudo.
    if (overCap && !keepFree && selectedTier) {
      trackFormStep("clicked");
      setReviewOpen(true);
      return;
    }

    setSubmitting(true);
    const saved = await saveEvent(overCap ? maxPeopleCeiling : maxPeople);
    setSubmitting(false);
    if (!saved) return;

    if (overCap) setMaxPeople(maxPeopleCeiling);
    toast.success(mode === "create" ? "Evento criado." : "Alterações salvas.");
    router.push(`/events/${saved.id}`);
    router.refresh();
  }

  /** "Criar com N vagas grátis": salva no teto atual, sem pagamento. */
  function submitKeepingFree(form: HTMLFormElement | null) {
    keepFreeRef.current = true;
    trackFormStep("dismissed");
    form?.requestSubmit();
  }

  async function confirmCheckout() {
    if (!selectedTier) return;
    setCheckingOut(true);

    // O evento é salvo antes (no teto atual): se o pagamento não for
    // concluído, nada se perde.
    const saved = await saveEvent(maxPeopleCeiling);
    if (!saved) {
      setCheckingOut(false);
      setReviewOpen(false);
      return;
    }

    const result = await startCheckout(saved.id, "scale", selectedTier.peopleLimit, "event_form");
    if (!result.ok) {
      setCheckingOut(false);
      setReviewOpen(false);
      toast.error(
        `Evento salvo com ${maxPeopleCeiling} vagas, mas não foi possível abrir o pagamento: ${result.message} Tente de novo em "Plano do evento".`,
      );
      router.push(`/events/${saved.id}`);
      router.refresh();
    }
    // Com sucesso, o navegador já está indo para o Mercado Pago.
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-24">
      {mode === "create" && prefill && (
        <p className="rounded-2xl border border-line bg-card px-4 py-3 text-sm text-ink-muted">
          <strong className="font-semibold text-ink">Calculadora de {prefill.calcLabel.toLowerCase()}:</strong>{" "}
          você calculou para {prefill.people} {prefill.people === 1 ? "pessoa" : "pessoas"}. O cálculo fica
          salvo no evento, e no painel dá para refazer a lista de compras para quem confirmar.
          {prefill.people > peopleCap &&
            ` Neste plano o evento começa com até ${peopleCap} pessoas — ajuste o máximo abaixo se precisar.`}
        </p>
      )}
      <FormSection eyebrow="Passo 1" title="Detalhes do evento">
        <div>
          <label className={fieldLabel}>Título</label>
          <input
            required
            placeholder="Aniversário da Marina"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className={fieldLabel}>Data e hora</label>
            <input
              required
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={fieldLabel}>Local</label>
            <input
              placeholder="Espaço Vila, São Paulo"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Descrição</label>
          <textarea
            placeholder="Detalhes que os convidados devem saber: dress code, estacionamento, etc."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className={inputClass}
          />
        </div>
      </FormSection>

      <FormSection eyebrow="Passo 2" title="Visual do convite">
        <fieldset>
          <legend className={fieldLabel}>Cores do convite</legend>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {EVENT_THEME_KEYS.map((key) => {
              const option = EVENT_THEMES[key];
              const selected = theme === key;
              return (
                <label
                  key={key}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition ${
                    selected ? "border-guava ring-2 ring-guava/20" : "border-line hover:border-ink/20"
                  }`}
                  style={{ backgroundColor: option.paper }}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={key}
                    checked={selected}
                    onChange={() => setTheme(key)}
                    className="sr-only"
                  />
                  <span className="flex h-8 w-full overflow-hidden rounded-lg" aria-hidden="true">
                    <span className="flex-1" style={{ backgroundColor: option.hero }} />
                    <span className="w-1/3" style={{ backgroundColor: option.accent }} />
                  </span>
                  <span className="text-xs font-medium text-ink">{option.label}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">
            Fundo e destaques da página que os convidados abrem. A capa usa a cor principal quando
            não há imagem.
          </p>
        </fieldset>

        <div>
          <p className={`${fieldLabel} mb-1.5`}>Imagem de capa</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
          />
          {imagePreview ? (
            <div className="group relative overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="Prévia do evento" className="h-44 w-full object-cover" />
              <button
                type="button"
                onClick={removeImage}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink/70 text-white backdrop-blur transition hover:bg-ink"
                aria-label="Remover imagem"
              >
                <XIcon width={16} height={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-ink-muted transition hover:border-guava hover:text-guava"
            >
              <ImagePlusIcon width={24} height={24} />
              <span className="text-sm font-medium">Adicionar imagem</span>
            </button>
          )}
        </div>
      </FormSection>

      <FormSection eyebrow="Passo 3" title="Capacidade e acesso">
        <div>
          <label className={fieldLabel}>Máximo de pessoas</label>
          <div
            className={`mt-1.5 flex w-full items-center justify-between rounded-2xl border bg-card px-2 py-1.5 ${
              overCap ? "border-guava ring-2 ring-guava/20" : "border-line"
            }`}
          >
            <button
              type="button"
              onClick={() => setMaxPeople((n) => clampPeople(n - 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-semibold text-ink-muted transition hover:bg-black/[0.04] hover:text-ink"
              aria-label="Diminuir"
            >
              –
            </button>
            <input
              required
              type="number"
              min={1}
              inputMode="numeric"
              aria-label="Máximo de pessoas"
              aria-describedby="max-people-hint"
              value={maxPeople}
              onChange={(e) => setMaxPeople(clampPeople(Number(e.target.value)))}
              className={`w-20 border-0 bg-transparent text-center font-mono text-lg [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${overCap ? "text-guava" : "text-ink"}`}
            />
            <button
              type="button"
              onClick={() => setMaxPeople((n) => clampPeople(n + 1))}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-semibold transition ${
                maxPeople >= maxPeopleCeiling
                  ? "bg-guava-light text-guava hover:bg-guava-light/70"
                  : "text-ink-muted hover:bg-black/[0.04] hover:text-ink"
              }`}
              aria-label="Aumentar"
            >
              +
            </button>
          </div>
          {overCap ? (
            <div className="mt-3">
              <ScaleUpsellCard
                cap={peopleCap}
                paidScaleCents={paidScaleCents}
                desired={maxPeople}
                selected={selectedTier?.peopleLimit ?? null}
                onSelect={setPickedTier}
                onDismiss={() => {
                  trackFormStep("dismissed");
                  setMaxPeople(maxPeopleCeiling);
                }}
                isFree={peopleCap <= FREE_PEOPLE_LIMIT}
              />
            </div>
          ) : maxPeople > peopleCap ? (
            // Limite gravado acima do teto (ex.: pacote estornado): o painel e
            // o link usam o menor dos dois, então avisamos em vez de mostrar
            // um número que não vale.
            <p id="max-people-hint" className="mt-1.5 text-xs text-amber">
              {`Seu plano permite até ${peopleCap} pessoas: o evento aceita ${peopleCap} confirmações, não ${maxPeople}. Para aceitar mais, libere mais vagas em “Plano do evento”.`}
            </p>
          ) : (
            <p id="max-people-hint" className="mt-1.5 text-xs text-ink-muted">
              {peopleCap <= FREE_PEOPLE_LIMIT
                ? `Plano grátis: até ${FREE_PEOPLE_LIMIT} pessoas. Precisa de mais? É só aumentar o número.`
                : `O pacote deste evento permite até ${peopleCap} pessoas.`}
            </p>
          )}
        </div>

        <fieldset>
          <legend className={fieldLabel}>Como os convidados confirmam?</legend>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {INVITE_MODES.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col rounded-2xl border p-4 transition ${
                  inviteMode === option.value
                    ? "border-guava bg-guava-light"
                    : "border-line bg-card hover:border-ink/20"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                  <input
                    type="radio"
                    name="invite_mode"
                    value={option.value}
                    checked={inviteMode === option.value}
                    onChange={() => setInviteMode(option.value)}
                    className="accent-guava"
                  />
                  {option.label}
                </span>
                <span className="mt-1 text-xs text-ink-muted">{option.description}</span>
              </label>
            ))}
          </div>
          {mode === "edit" && event?.invite_mode !== inviteMode && (
            <p className="mt-1.5 text-xs text-amber">
              {inviteMode === "list"
                ? "Quem já confirmou continua confirmado. Novas confirmações só pelos convites que você cadastrar."
                : "Os convites cadastrados continuam valendo, e o link do evento volta a aceitar qualquer pessoa."}
            </p>
          )}
        </fieldset>

        {inviteMode === "list" && (
          <div>
            <label htmlFor="default_companions" className={fieldLabel}>
              Acompanhantes por convite
            </label>
            <input
              id="default_companions"
              type="number"
              min={0}
              max={10}
              value={defaultCompanions}
              onChange={(e) =>
                setDefaultCompanions(Math.min(10, Math.max(0, Math.trunc(Number(e.target.value) || 0))))
              }
              className={inputClass}
            />
            <p className="mt-1.5 text-xs text-ink-muted">
              Padrão para os novos convites. Dá para mudar convite a convite depois.
            </p>
          </div>
        )}

        <Switch
          checked={askAge}
          onChange={setAskAge}
          label="Perguntar a idade dos convidados"
          description="Cada pessoa informa a idade na data do evento, e você vê quantos adultos e crianças confirmaram — útil para o buffet."
        />

        {askAge && (
          <div>
            <label htmlFor="child_age_limit" className={fieldLabel}>
              Contar como criança até
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="child_age_limit"
                type="number"
                min={0}
                max={17}
                value={childAgeLimit}
                onChange={(e) =>
                  setChildAgeLimit(Math.min(17, Math.max(0, Math.trunc(Number(e.target.value) || 0))))
                }
                className={`${inputClass} mt-0 w-24`}
              />
              <span className="text-sm text-ink-muted">anos (inclusive)</span>
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Ex.: se o buffet não cobra crianças até 5 anos, use 5. Crianças continuam contando na
              lotação.
            </p>
          </div>
        )}

        <Switch
          checked={askDietary}
          onChange={setAskDietary}
          label="Perguntar restrições alimentares"
          description="Quem confirma informa restrições suas e dos acompanhantes (vegetariano, sem glúten, alergias). Você vê a lista no painel e na planilha, pronta para o buffet."
        />

        <Switch
          checked={antiPenetra}
          onChange={setAntiPenetra}
          label="Modo anti-penetra"
          description="Cada convidado confirmado recebe um QR code, e a portaria confere a entrada pelo celular. Grátis em qualquer plano."
        />

        {antiPenetra && (
          <Switch
            checked={allowManualCheckin}
            onChange={setAllowManualCheckin}
            label="Permitir entrada manual na portaria"
            description="Para quem chegar sem o QR: a portaria busca o nome na lista de confirmados e libera uma única vez, registrando como entrada manual. Qualquer pessoa pode dizer um nome — peça um documento com foto."
          />
        )}
      </FormSection>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
        <div className="mx-auto max-w-xl">
          {error && (
            <p className="mb-2 rounded-xl border border-clay/30 bg-clay-light px-3.5 py-2 text-sm text-clay">
              {error}
            </p>
          )}
          <Button type="submit" disabled={submitting || checkingOut} className="w-full">
            {submitting
              ? "Salvando…"
              : overCap && selectedTier
                ? `${mode === "create" ? "Criar evento" : "Salvar"} e liberar ${selectedTier.peopleLimit} vagas · ${formatBRL(scaleUpgradeCents(selectedTier.amountCents, paidScaleCents))}`
                : mode === "create"
                  ? "Criar evento"
                  : "Salvar alterações"}
          </Button>
          {overCap && (
            <Button
              type="button"
              variant="ghost"
              disabled={submitting || checkingOut}
              className="mt-1.5 w-full"
              onClick={(e) => submitKeepingFree(e.currentTarget.form)}
            >
              {mode === "create"
                ? `Criar com ${maxPeopleCeiling} vagas ${peopleCap <= FREE_PEOPLE_LIMIT ? "grátis" : ""}`.trim()
                : `Salvar com ${maxPeopleCeiling} vagas`}
            </Button>
          )}
        </div>
      </div>

      {selectedTier && (
        <CheckoutReviewSheet
          open={reviewOpen}
          heading={`Liberar ${selectedTier.peopleLimit} vagas`}
          rows={[
            { label: "Evento", value: title || "Novo evento" },
            { label: "Vagas", value: <span className="font-mono">{maxPeopleCeiling} → {selectedTier.peopleLimit}</span> },
            { label: "Inclui", value: <span className="font-normal">{ADDON_INCLUDES.scale}</span> },
            {
              label: "Valor",
              value: (
                <>
                  {formatBRL(scaleUpgradeCents(selectedTier.amountCents, paidScaleCents))}{" "}
                  <span className="font-normal text-ink-muted">· pagamento único</span>
                </>
              ),
            },
            { label: "Formas", value: <span className="font-normal">Pix ou cartão</span> },
          ]}
          note={
            mode === "create"
              ? `Seu evento já fica salvo com ${maxPeopleCeiling} vagas — se o pagamento não for concluído, nada muda.`
              : `Suas alterações são salvas antes — se o pagamento não for concluído, o evento continua com ${maxPeopleCeiling} vagas.`
          }
          busy={checkingOut}
          onConfirm={confirmCheckout}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </form>
  );
}
