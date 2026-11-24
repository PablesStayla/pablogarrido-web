import { serializeJsonLd } from "@/lib/seo/structured-data";

/** Inserta un bloque JSON-LD de Schema.org de forma segura y compatible con CSP nonce. */
export function JsonLd({ data, nonce }: { data: unknown; nonce?: string }) {
  return (
    <script
      nonce={nonce}
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD de schema.org serializado escapando <, > y &
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
