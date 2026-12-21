"use client";

import { MAX_DIETARY_CHARS } from "@/lib/dietary";

/**
 * Restrições alimentares do grupo (opção "perguntar restrição alimentar").
 * Um campo só por convite, para quem confirma e quem vai com ele.
 */
export function DietaryField({
  id,
  value,
  onChange,
  disabled,
  withCompanions,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** O convite pode levar acompanhantes: o texto pede as deles também. */
  withCompanions: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">
        Restrição alimentar <span className="font-normal normal-case">(opcional)</span>
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={MAX_DIETARY_CHARS}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ex.: vegetariana, sem glúten, alergia a camarão"
        className="mt-1.5 w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-guava"
      />
      <p className="mt-1 text-xs text-ink-muted">
        {withCompanions
          ? "Sua e de quem vai com você. O organizador repassa ao buffet."
          : "O organizador repassa ao buffet."}
      </p>
    </div>
  );
}
