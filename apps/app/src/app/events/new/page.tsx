import { requireUser } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { EventForm, type EventPrefill } from "@/components/EventForm";
import { FREE_PEOPLE_LIMIT } from "@/lib/pricing";
import {
  MAX_ESTADO_CHARS,
  NOME_CALC,
  decodificarEstado,
  pessoasDoEstado,
  tituloSugerido,
} from "@rsvp/calc";

type SearchParams = { [key: string]: string | string[] | undefined };

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Deep link das calculadoras do site (`?tipo=…&convidados=…&origem=…&calc=…`):
 * pré-preenche título e número de pessoas e leva o cálculo junto. O servidor
 * da API decodifica `calc` de novo ao salvar — aqui é só para a tela.
 */
function prefillDoCalculo(searchParams: SearchParams): EventPrefill | undefined {
  const calc = primeiro(searchParams.calc);
  if (!calc || calc.length > MAX_ESTADO_CHARS) return undefined;
  const estado = decodificarEstado(calc);
  if (!estado) return undefined;
  return {
    title: tituloSugerido(estado),
    people: pessoasDoEstado(estado),
    calc,
    calcLabel: NOME_CALC[estado.tipo],
  };
}

export default async function NewEventPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();

  return (
    <>
      <AppHeader title="Novo evento" backHref="/dashboard" backLabel="Meus eventos" />
      <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        <h1 className="mb-6 font-display text-2xl text-ink">Novo evento</h1>
        <EventForm mode="create" peopleCap={FREE_PEOPLE_LIMIT} prefill={prefillDoCalculo(searchParams)} />
      </main>
    </>
  );
}
