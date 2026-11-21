import type { PublicExperience } from "@/lib/data";

function ExperienceResponsibilities({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold tracking-[0.12em] text-ink uppercase print:text-black">
        Funciones y responsabilidades
      </h4>
      <ul className="space-y-1.5 pl-1">
        {items.map((resp) => (
          <li
            key={resp}
            className="flex items-start gap-2.5 text-sm text-muted print:text-slate-700"
          >
            <span
              aria-hidden
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70 print:bg-slate-600"
            />
            <span>{resp}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExperienceAchievements({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold tracking-[0.12em] text-accent uppercase print:text-slate-800">
        Resultados y contribuciones verificables
      </h4>
      <ul className="space-y-1.5 pl-1">
        {items.map((ach) => (
          <li key={ach} className="flex items-start gap-2.5 text-sm text-ink print:text-black">
            <span
              aria-hidden
              className="mt-0.5 text-xs font-semibold text-accent print:text-slate-800"
            >
              ✓
            </span>
            <span>{ach}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExperienceSkills({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="pt-1">
      <h4 className="mb-2 text-xs font-semibold tracking-[0.12em] text-muted uppercase print:text-slate-600">
        Herramientas aplicadas
      </h4>
      <div className="flex flex-wrap gap-1.5">
        {items.map((skill) => (
          <span
            key={skill}
            className="border border-line bg-surface/40 px-2 py-0.5 font-mono text-xs text-muted print:border-slate-300 print:text-slate-800"
          >
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
}

function ExperienceLegacyHighlights({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted print:text-slate-700">
      {items.map((highlight) => (
        <li key={highlight} className="flex gap-3">
          <span aria-hidden className="mt-[0.55rem] h-px w-4 shrink-0 bg-line print:bg-slate-400" />
          <span>{highlight}</span>
        </li>
      ))}
    </ul>
  );
}

function ExperienceItem({ item }: { item: PublicExperience }) {
  const hasStructured =
    Boolean(item.responsibilities?.length) ||
    Boolean(item.achievements?.length) ||
    Boolean(item.skillsUsed?.length);

  return (
    <article className="relative border-l border-line pl-8 print:break-inside-avoid print:border-slate-300 print:pl-6">
      <span
        aria-hidden
        className="absolute top-1.5 -left-[5px] h-2.5 w-2.5 rounded-full bg-accent print:bg-slate-700"
      />
      <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted uppercase print:text-slate-600">
        {item.period}
      </p>
      <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-ink print:text-black">
        {item.role}
      </h3>
      <p className="mt-1 text-sm font-medium text-accent print:text-slate-800">{item.company}</p>

      {hasStructured ? (
        <div className="mt-5 space-y-4">
          <ExperienceResponsibilities items={item.responsibilities ?? []} />
          <ExperienceAchievements items={item.achievements ?? []} />
          <ExperienceSkills items={item.skillsUsed ?? []} />
        </div>
      ) : (
        <ExperienceLegacyHighlights items={item.highlights} />
      )}
    </article>
  );
}

export function ExperienceTimeline({ items }: { items: PublicExperience[] }) {
  return (
    <div className="space-y-12">
      {items.map((item) => (
        <ExperienceItem key={item.id} item={item} />
      ))}
    </div>
  );
}
