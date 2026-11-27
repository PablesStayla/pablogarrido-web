import { Fragment } from "react";
import type { Headline } from "@/lib/i18n/es";

export function HeadlineBlock({ headline }: { headline: Headline }) {
  return (
    <>
      {headline.lines.map((line) => (
        <Fragment key={line}>
          {line}
          <br />
        </Fragment>
      ))}
      {headline.accent ? <em>{headline.accent}</em> : null}
    </>
  );
}

/** Separa «título · detalle» en dos líneas, sin punto medio visible. */
export function MetaParts({ text }: { text: string }) {
  return text.split(" · ").map((part) => (
    <span key={part} className="block">
      {part}
    </span>
  ));
}
