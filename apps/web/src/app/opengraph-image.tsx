import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/data";
import { FRAUNCES_600 } from "./og-font";

/**
 * Imagen Open Graph del sitio (1200×630), generada dinámicamente desde los
 * ajustes de la base de datos con la misma identidad visual del sitio:
 * papel cálido, serif Fraunces y acento cobre.
 *
 * - Se genera bajo demanda: la web y el panel son despliegues separados.
 * - Evita conexiones a PostgreSQL durante el build de Vercel.
 * - La fuente va embebida (ver ./og-font.ts) porque satori no soporta woff2.
 */

export const dynamic = "force-dynamic";
export const alt = "Presentación del sitio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const settings = await getSettings();

  return new ImageResponse(
    <div
      style={{
        ...size,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#faf7f0",
        padding: "72px 80px",
        backgroundImage:
          "linear-gradient(135deg, rgba(180,113,82,0.06) 0%, rgba(180,113,82,0) 45%)",
      }}
    >
      {/* encabezado */}
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 44, height: 4, backgroundColor: "#a8542a" }} />
        <div
          style={{
            fontSize: 26,
            letterSpacing: 6,
            color: "#a8542a",
            textTransform: "uppercase",
          }}
        >
          {settings.title}
        </div>
      </div>

      {/* nombre + tagline */}
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Fraunces",
            fontSize: 106,
            color: "#1c1917",
            lineHeight: 1,
          }}
        >
          {settings.name}
          <span style={{ color: "#a8542a" }}>.</span>
        </div>
        <div style={{ fontSize: 30, color: "#57534e", lineHeight: 1.4, maxWidth: 900 }}>
          {settings.tagline.slice(0, 150) + (settings.tagline.length > 150 ? "…" : "")}
        </div>
      </div>

      {/* pie */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "1px solid #e3dccf",
          paddingTop: 28,
          fontSize: 25,
          color: "#57534e",
        }}
      >
        <div style={{ display: "flex", gap: 32 }}>
          <div>{settings.location}</div>
          <div>{settings.email}</div>
        </div>
        <div
          style={{
            backgroundColor: "rgba(180,113,82,0.12)",
            color: "#a8542a",
            padding: "10px 24px",
            borderRadius: 999,
            fontSize: 23,
          }}
        >
          {settings.availability}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Fraunces", data: FRAUNCES_600, weight: 600, style: "normal" }],
    },
  );
}
