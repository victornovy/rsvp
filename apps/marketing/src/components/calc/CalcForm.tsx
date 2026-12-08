"use client";

import { useId } from "react";
import {
  ANTECEDENCIAS,
  EVENTOS,
  NOME_ANTECEDENCIA,
  NOME_EVENTO,
  TAMANHOS,
  MAX_PESSOAS,
  type BebidasInput,
  type CasamentoInput,
  type ChaDeFraldasInput,
  type ChurrascoInput,
  type ComparecimentoInput,
  type FestaInfantilInput,
} from "@rsvp/calc";

/* ---------------------------------------------------------------------------
 * Campos básicos. Controlados, acessíveis (label/fieldset) e com alvo de toque
 * de 40 px. A validação é a mesma do cálculo: número inteiro na faixa.
 * ------------------------------------------------------------------------ */

const legenda = "block text-xs font-semibold uppercase tracking-wide text-ink-muted";

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = MAX_PESSOAS,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  hint?: string;
}) {
  const id = useId();
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.trunc(n) : min));
  return (
    <div>
      <label htmlFor={id} className={legenda}>
        {label}
      </label>
      <div className="mt-1.5 flex items-center justify-between rounded-2xl border border-line bg-card px-1.5 py-1 focus-within:border-guava">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold text-ink-muted transition hover:bg-black/[0.04] hover:text-ink"
          aria-label={`Diminuir ${label.toLowerCase()}`}
        >
          –
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="w-20 border-0 bg-transparent text-center font-mono text-lg text-ink [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold text-ink-muted transition hover:bg-black/[0.04] hover:text-ink"
          aria-label={`Aumentar ${label.toLowerCase()}`}
        >
          +
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={legenda}>{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`cursor-pointer rounded-full border px-4 py-2 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-guava/40 ${
              value === o.value
                ? "border-guava bg-guava-light font-semibold text-ink"
                : "border-line bg-card text-ink-muted hover:border-ink/20"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Checks<K extends string>({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ key: K; label: string }>;
  values: Record<K, boolean>;
  onChange: (values: Record<K, boolean>) => void;
}) {
  return (
    <fieldset>
      <legend className={legenda}>{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.key}
            className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-guava/40 ${
              values[o.key] ? "border-guava bg-guava-light text-ink" : "border-line bg-card text-ink-muted hover:border-ink/20"
            }`}
          >
            <input
              type="checkbox"
              checked={values[o.key]}
              onChange={(e) => onChange({ ...values, [o.key]: e.target.checked })}
              className="accent-guava"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-guava"
      />
      <span>
        <span className="text-sm font-medium text-ink">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

const grade = "grid gap-4 sm:grid-cols-3";

/* --------------------------- formulários ------------------------------- */

export function ChurrascoForm({ input, onChange }: { input: ChurrascoInput; onChange: (i: ChurrascoInput) => void }) {
  const set = <K extends keyof ChurrascoInput>(k: K, v: ChurrascoInput[K]) => onChange({ ...input, [k]: v });
  return (
    <div className="space-y-5">
      <div className={grade}>
        <NumberField label="Homens" value={input.homens} onChange={(n) => set("homens", n)} />
        <NumberField label="Mulheres" value={input.mulheres} onChange={(n) => set("mulheres", n)} />
        <NumberField label="Crianças" value={input.criancas} onChange={(n) => set("criancas", n)} hint="De 5 a 12 anos" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Segmented
          label="Duração"
          value={input.duracao}
          onChange={(v) => set("duracao", v)}
          options={[
            { value: "ate4h", label: "Até 4 horas" },
            { value: "mais4h", label: "Mais de 4 horas" },
          ]}
        />
        <Segmented
          label="A turma"
          value={input.perfil}
          onChange={(v) => set("perfil", v)}
          options={[
            { value: "pouco", label: "Come pouco" },
            { value: "normal", label: "Normal" },
            { value: "muito", label: "Come muito" },
          ]}
        />
      </div>
      <Checks
        label="Carnes"
        values={input.carnes}
        onChange={(v) => set("carnes", v)}
        options={[
          { key: "bovina", label: "Bovina" },
          { key: "linguica", label: "Linguiça" },
          { key: "frango", label: "Frango" },
          { key: "suina", label: "Suína" },
        ]}
      />
      <Checks
        label="Acompanhamentos"
        values={input.extras}
        onChange={(v) => set("extras", v)}
        options={[
          { key: "paoDeAlho", label: "Pão de alho" },
          { key: "queijoCoalho", label: "Queijo coalho" },
          { key: "farofa", label: "Farofa" },
          { key: "vinagrete", label: "Vinagrete" },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Toggle label="Incluir bebidas" checked={input.bebidas} onChange={(v) => set("bebidas", v)} hint="Cerveja, refrigerante, água e gelo" />
        {input.bebidas && (
          <Toggle label="Vai fazer calor" checked={input.calor} onChange={(v) => set("calor", v)} hint="Mais cerveja, água e gelo" />
        )}
      </div>
    </div>
  );
}

export function FestaInfantilForm({
  input,
  onChange,
}: {
  input: FestaInfantilInput;
  onChange: (i: FestaInfantilInput) => void;
}) {
  const set = <K extends keyof FestaInfantilInput>(k: K, v: FestaInfantilInput[K]) => onChange({ ...input, [k]: v });
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField label="Adultos" value={input.adultos} onChange={(n) => set("adultos", n)} />
        <NumberField label="Crianças" value={input.criancas} onChange={(n) => set("criancas", n)} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Segmented
          label="Duração"
          value={input.duracao}
          onChange={(v) => set("duracao", v)}
          options={[
            { value: "3h", label: "3 horas" },
            { value: "4h", label: "4 horas" },
            { value: "5h", label: "5 horas ou mais" },
          ]}
        />
        <Segmented
          label="Local"
          value={input.local}
          onChange={(v) => set("local", v)}
          options={[
            { value: "casa", label: "Em casa" },
            { value: "salao", label: "Salão de festas" },
          ]}
        />
      </div>
      <Checks
        label="O que calcular"
        values={input.itens}
        onChange={(v) => set("itens", v)}
        options={[
          { key: "salgados", label: "Salgados" },
          { key: "doces", label: "Docinhos" },
          { key: "bolo", label: "Bolo" },
          { key: "bebidas", label: "Bebidas" },
          { key: "descartaveis", label: "Descartáveis" },
        ]}
      />
    </div>
  );
}

export function BebidasForm({ input, onChange }: { input: BebidasInput; onChange: (i: BebidasInput) => void }) {
  const set = <K extends keyof BebidasInput>(k: K, v: BebidasInput[K]) => onChange({ ...input, [k]: v });
  return (
    <div className="space-y-5">
      <div className={grade}>
        <NumberField label="Adultos que bebem álcool" value={input.adultosBebem} onChange={(n) => set("adultosBebem", n)} />
        <NumberField label="Adultos que não bebem" value={input.adultosNaoBebem} onChange={(n) => set("adultosNaoBebem", n)} />
        <NumberField label="Crianças" value={input.criancas} onChange={(n) => set("criancas", n)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField label="Duração (horas)" value={input.horas} min={1} max={24} onChange={(n) => set("horas", n)} />
        <div className="sm:pt-6">
          <Toggle label="Vai fazer calor" checked={input.calor} onChange={(v) => set("calor", v)} hint="Mais cerveja, água e gelo" />
        </div>
      </div>
      <Checks
        label="Bebidas"
        values={input.bebidas}
        onChange={(v) => set("bebidas", v)}
        options={[
          { key: "cerveja", label: "Cerveja" },
          { key: "refrigerante", label: "Refrigerante" },
          { key: "agua", label: "Água" },
          { key: "suco", label: "Suco" },
          { key: "destilado", label: "Destilado" },
        ]}
      />
    </div>
  );
}

export function CasamentoForm({ input, onChange }: { input: CasamentoInput; onChange: (i: CasamentoInput) => void }) {
  const set = <K extends keyof CasamentoInput>(k: K, v: CasamentoInput[K]) => onChange({ ...input, [k]: v });
  return (
    <div className="space-y-5">
      <div className={grade}>
        <NumberField label="Adultos" value={input.adultos} onChange={(n) => set("adultos", n)} />
        <NumberField label="Crianças" value={input.criancas} onChange={(n) => set("criancas", n)} />
        <NumberField label="Duração (horas)" value={input.horas} min={1} max={24} onChange={(n) => set("horas", n)} />
      </div>
      <Segmented
        label="Formato"
        value={input.formato}
        onChange={(v) => set("formato", v)}
        options={[
          { value: "coquetel", label: "Coquetel volante" },
          { value: "jantar", label: "Jantar" },
        ]}
      />
      <Checks
        label="O que calcular"
        values={input.itens}
        onChange={(v) => set("itens", v)}
        options={[
          { key: "salgados", label: "Salgados" },
          { key: "docinhos", label: "Docinhos" },
          { key: "bemCasados", label: "Bem-casados" },
          { key: "bolo", label: "Bolo" },
          { key: "espumante", label: "Espumante do brinde" },
          { key: "bebidas", label: "Bebidas" },
        ]}
      />
    </div>
  );
}

export function ChaDeFraldasForm({
  input,
  onChange,
}: {
  input: ChaDeFraldasInput;
  onChange: (i: ChaDeFraldasInput) => void;
}) {
  const evitar = Object.fromEntries(TAMANHOS.map((t) => [t, input.evitar.includes(t)])) as Record<
    (typeof TAMANHOS)[number],
    boolean
  >;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          label="Convidados"
          value={input.convidados}
          onChange={(n) =>
            onChange({
              ...input,
              convidados: n,
              // Se todos levavam, continuam todos levando.
              levamFralda: input.levamFralda === input.convidados ? n : Math.min(n, input.levamFralda),
            })
          }
        />
        <NumberField
          label="Quantos levam fralda"
          value={input.levamFralda}
          max={input.convidados}
          onChange={(n) => onChange({ ...input, levamFralda: n })}
        />
      </div>
      <Checks
        label="Tamanhos a não pedir"
        values={evitar}
        onChange={(v) => {
          const lista = TAMANHOS.filter((t) => v[t]);
          // Pelo menos um tamanho tem de sobrar.
          if (lista.length < TAMANHOS.length) onChange({ ...input, evitar: lista });
        }}
        options={TAMANHOS.map((t) => ({ key: t, label: t }))}
      />
      <Toggle
        label="Calcular a comida também"
        checked={input.comida}
        onChange={(v) => onChange({ ...input, comida: v })}
        hint="Salgados, docinhos, bolo e bebidas"
      />
    </div>
  );
}

export function ComparecimentoForm({
  input,
  onChange,
}: {
  input: ComparecimentoInput;
  onChange: (i: ComparecimentoInput) => void;
}) {
  const set = <K extends keyof ComparecimentoInput>(k: K, v: ComparecimentoInput[K]) => onChange({ ...input, [k]: v });
  const restantes = input.convidados - input.confirmados - input.talvez - input.recusaram;
  return (
    <div className="space-y-5">
      <Segmented
        label="Tipo de evento"
        value={input.evento}
        onChange={(v) => set("evento", v)}
        options={EVENTOS.map((e) => ({ value: e, label: NOME_EVENTO[e] }))}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <NumberField
          label="Convidados"
          value={input.convidados}
          onChange={(n) =>
            onChange({
              ...input,
              convidados: n,
              confirmados: Math.min(input.confirmados, n),
              talvez: Math.min(input.talvez, Math.max(0, n - input.confirmados)),
              recusaram: Math.min(input.recusaram, Math.max(0, n - input.confirmados - input.talvez)),
            })
          }
        />
        <Segmented
          label="Antecedência do convite"
          value={input.antecedencia}
          onChange={(v) => set("antecedencia", v)}
          options={ANTECEDENCIAS.map((a) => ({ value: a, label: NOME_ANTECEDENCIA[a] }))}
        />
      </div>
      <Toggle
        label="Já pedi confirmação de presença"
        checked={input.usaConfirmacao}
        onChange={(v) => set("usaConfirmacao", v)}
        hint="Informe as respostas e a previsão passa a usar o status de cada convidado"
      />
      {input.usaConfirmacao && (
        <div className="space-y-2">
          <div className={grade}>
            <NumberField
              label="Confirmaram"
              value={input.confirmados}
              max={input.convidados - input.talvez - input.recusaram}
              onChange={(n) => set("confirmados", n)}
            />
            <NumberField
              label="Disseram talvez"
              value={input.talvez}
              max={input.convidados - input.confirmados - input.recusaram}
              onChange={(n) => set("talvez", n)}
            />
            <NumberField
              label="Não vão"
              value={input.recusaram}
              max={input.convidados - input.confirmados - input.talvez}
              onChange={(n) => set("recusaram", n)}
            />
          </div>
          <p className="text-xs text-ink-muted">
            Ainda sem resposta: <strong className="font-semibold text-ink">{restantes}</strong>
          </p>
        </div>
      )}
    </div>
  );
}
