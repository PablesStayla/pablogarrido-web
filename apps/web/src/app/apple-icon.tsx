import { ImageResponse } from "next/og";

/**
 * Icono para «Añadir a pantalla de inicio» en iOS (180×180 PNG).
 *
 * iOS no usa el favicon SVG: aplica su propia máscara redondeada y rellena de
 * negro la transparencia. Por eso este icono es un cuadrado lleno, sin esquinas
 * propias, con el mismo monograma «PG» en trazos que `icon.svg` y el avatar del
 * asistente. Es estático: Next lo genera una vez en el build.
 */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const MONOGRAM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" fill="#0f1a2e"/>
<g transform="translate(-8.35 -4) scale(1.5)" fill="none" stroke="#f8f9fb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M10.5 16.5 V31.5 M10.5 16.5 h4 a4 4 0 0 1 0 8 h-4"/>
<path d="M34.8 18.7 A7.5 7.5 0 1 0 37 24 H31.5"/>
<circle cx="41.4" cy="27.6" r="2.4" fill="#f06a6e" stroke="none"/>
</g>
</svg>`;

const MONOGRAM_SRC = `data:image/svg+xml;base64,${Buffer.from(MONOGRAM_SVG).toString("base64")}`;

export default function AppleIcon() {
  return new ImageResponse(
    // biome-ignore lint/performance/noImgElement: satori solo admite <img>, no next/image.
    <img src={MONOGRAM_SRC} width={size.width} height={size.height} alt="" />,
    size,
  );
}
