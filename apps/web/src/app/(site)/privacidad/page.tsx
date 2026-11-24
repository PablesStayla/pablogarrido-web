import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { ANALYTICS_RETENTION_DAYS } from "@/lib/purge-analytics";
import { buildPageMetadata } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  path: "/privacidad",
  title: "Privacidad y Medición Anónima",
  description:
    "Qué se mide en el sitio de Pablo Garrido, qué no se guarda y por qué no hay banner de cookies: analítica anónima y respetuosa con DNT/GPC.",
});

export default async function PrivacidadPage() {
  const settings = await getSettings();
  return (
    <article className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">Privacidad</p>
      <h1 className="mt-3 font-serif text-4xl">Privacidad.</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Este sitio mide audiencia de forma anónima y sin cookies. No hay banner de consentimiento
        porque no hay nada que consentir: no identificamos personas. Esta página resume qué se mide,
        cómo y por qué.
      </p>

      <h2 className="mt-10 font-serif text-2xl">Qué se mide</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>
          Páginas visitadas y navegación entre ellas (vista, scroll, segundos en primer plano).
        </li>
        <li>Secciones del sitio que alcanzas (por ejemplo, contacto o proyectos).</li>
        <li>Acciones: clic en correo, descarga del CV, perfiles externos, envío del formulario.</li>
        <li>
          Métricas de rendimiento agregadas (LCP, INP, CLS, TTFB, FCP) y errores de JavaScript.
        </li>
      </ul>

      <h2 className="mt-10 font-serif text-2xl">Qué no se guarda</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>
          Ni tu dirección IP ni tu navegador (User-Agent): solo alimentan el hash anónimo en
          memoria.
        </li>
        <li>Nombres, correos ni contenido de formularios o mensajes.</li>
        <li>Identificadores persistentes: nada te sigue entre días ni entre sesiones.</li>
        <li>
          Cookies de medición de ningún tipo; el almacenamiento del navegador no se usa para
          identificarte.
        </li>
      </ul>

      <h2 className="mt-10 font-serif text-2xl">Cómo es anónima la medición</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        El servidor calcula, en memoria y solo durante cada petición, un hash diario: una clave
        rotatoria (que cambia a medianoche, hora de Chile) derivada de la IP y el navegador. El hash
        permite contar las visitas del día y nada más — no puede relacionarse con el día siguiente
        ni con ninguna persona. El identificador de sesión es efímero, vive 30 minutos y se separa
        por pestaña. Los eventos se borran automáticamente a los {ANALYTICS_RETENTION_DAYS} días.
      </p>

      <h2 className="mt-10 font-serif text-2xl">Señales que respeto</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Si tu navegador envía Do Not Track o Global Privacy Control, no se registra nada. Los
        bloqueadores de analítica también funcionan: reducen la cobertura y no pasa nada. Tampoco se
        mide a administradores autenticados ni a los bots conocidos.
      </p>

      <h2 className="mt-10 font-serif text-2xl">Quién aloja los datos</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        El sitio corre en Vercel y los eventos agregados viven en una base de datos PostgreSQL
        alojada en Supabase. No se comparten ni se venden; solo yo los leo para entender qué
        contenido resulta útil.
      </p>

      <h2 className="mt-10 font-serif text-2xl">Limitaciones honestas</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Como los datos son anónimos, no puedo responder solicitudes sobre "tus" datos: no existe
        forma de saber qué pertenecía a quién. Si tienes dudas sobre esta página o el sitio,
        escríbeme a{" "}
        <a className="text-accent underline underline-offset-4" href={`mailto:${settings.email}`}>
          {settings.email}
        </a>
        .
      </p>
    </article>
  );
}
