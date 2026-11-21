"use client";

import {
  ASSISTANT_ROLE_LIST,
  ASSISTANT_ROLES,
  type AssistantRole,
  type AssistantSpeed,
} from "@/lib/assistant/roles";

type Props = {
  role: AssistantRole;
  speed: AssistantSpeed;
  english: boolean;
  onRoleChange: (role: AssistantRole) => void;
  onSpeedChange: (speed: AssistantSpeed) => void;
};

const SPEED_OPTIONS: readonly {
  id: AssistantSpeed;
  labelEs: string;
  labelEn: string;
  titleEs: string;
  titleEn: string;
}[] = [
  {
    id: "standard",
    labelEs: "Estándar",
    labelEn: "Standard",
    titleEs: "Conversación general equilibrada (gemini-4-hydrogen)",
    titleEn: "Balanced general chat (gemini-4-hydrogen)",
  },
  {
    id: "fast",
    labelEs: "Rápido",
    labelEn: "Fast",
    titleEs: "Respuestas rápidas de baja latencia (gemini-3.1-flash-lite)",
    titleEn: "Fast low-latency responses (gemini-3.1-flash-lite)",
  },
];

export function AssistantControls({ role, speed, english, onRoleChange, onSpeedChange }: Props) {
  const activeRole = ASSISTANT_ROLES[role];
  const tagline = english ? activeRole.taglineEn : activeRole.taglineEs;

  return (
    <div className="flex flex-col gap-1.5 border-b border-line bg-surface/60 px-4 py-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <fieldset className="m-0 flex flex-wrap items-center gap-1 border-0 p-0">
          <legend className="sr-only">{english ? "Assistant role" : "Rol del asistente"}</legend>
          {ASSISTANT_ROLE_LIST.map((item) => {
            const active = item.id === role;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                title={english ? item.taglineEn : item.taglineEs}
                onClick={() => onRoleChange(item.id)}
                className={`border px-2 py-1 text-[10px] transition-colors ${
                  active
                    ? "border-accent bg-accent/10 font-semibold text-accent"
                    : "border-line bg-bg text-muted hover:border-ink/40 hover:text-ink"
                }`}
              >
                {english ? item.labelEn : item.labelEs}
              </button>
            );
          })}
        </fieldset>
        <fieldset className="m-0 flex items-center gap-1 border-0 p-0">
          <legend className="sr-only">{english ? "Response speed" : "Modo de respuesta"}</legend>
          {SPEED_OPTIONS.map((option) => {
            const active = option.id === speed;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                title={english ? option.titleEn : option.titleEs}
                onClick={() => onSpeedChange(option.id)}
                className={`border px-1.5 py-1 text-[10px] transition-colors ${
                  active
                    ? "border-ink bg-ink font-semibold text-bg"
                    : "border-line bg-bg text-muted hover:border-ink/40 hover:text-ink"
                }`}
              >
                {english ? option.labelEn : option.labelEs}
              </button>
            );
          })}
        </fieldset>
      </div>
      <p className="text-[10px] text-muted">{tagline}</p>
    </div>
  );
}
