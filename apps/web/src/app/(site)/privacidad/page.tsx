import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import {
  ANALYTICS_RETENTION_DAYS,
  MESSAGES_RETENTION_DAYS,
  PAYMENT_EVENTS_RETENTION_DAYS,
} from "@/lib/purge-analytics";
import { buildPageMetadata } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  path: "/privacidad",
  title: "Privacidad y Tratamiento de Datos",
  description:
    "Qué datos se recopilan en el sitio de Pablo Garrido (analítica anónima, contacto, compras y asistente IA), quién los aloja y cómo ejercer tus derechos.",
});

function Intro() {
  return (
    <>
      <p className="text-xs font-semibold text-accent">Privacidad</p>
      <h1 className="mt-3 font-serif text-4xl">Privacidad.</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Este sitio distingue con claridad entre la{" "}
        <strong className="font-medium text-ink">medición de audiencia</strong> (anónima y sin
        cookies de seguimiento) y los{" "}
        <strong className="font-medium text-ink">datos que entregas voluntariamente</strong> al
        escribir por el formulario de contacto, comprar un curso o usar el asistente. Esta página
        explica qué se guarda en cada caso, quién lo procesa y cómo pedir su eliminación.
      </p>
    </>
  );
}

function AnalyticsSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">1. Analítica anónima (sin cookies)</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Para entender qué contenido resulta útil se registran páginas visitadas, scroll, tiempo en
        primer plano, clics en acciones clave (correo, CV, perfiles, envío de formulario), métricas
        agregadas de rendimiento (LCP, INP, CLS, TTFB, FCP) y errores técnicos de JavaScript.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>
          <strong className="font-medium text-ink">Qué no se guarda en analítica:</strong> ni tu
          dirección IP ni tu navegador (User-Agent), ni nombres, correos o texto de formularios.
        </li>
        <li>
          <strong className="font-medium text-ink">Anonimización diaria:</strong> el servidor
          calcula en memoria un hash rotatorio diario (cambia a medianoche, hora de Chile) que no
          puede vincularse con el día siguiente ni con una persona.
        </li>
        <li>
          <strong className="font-medium text-ink">Retención y señales:</strong> los eventos se
          borran automáticamente a los {ANALYTICS_RETENTION_DAYS} días. Si tu navegador envía Do Not
          Track o Global Privacy Control, no se registra nada. Tampoco se mide a administradores ni
          a bots conocidos.
        </li>
      </ul>
    </>
  );
}

function ContactSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">2. Formulario de contacto</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Cuando envías un mensaje, guardamos tu nombre, correo electrónico y el contenido del mensaje
        únicamente para leerlo y responderte. Los mensajes se purgan automáticamente a los{" "}
        {MESSAGES_RETENTION_DAYS} días (24 meses), o antes si pides su eliminación. Para prevenir
        abuso, el límite de envíos usa un hash HMAC efímero de la IP (nunca se almacena tu IP en
        texto plano).
      </p>
    </>
  );
}

function PurchasesSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">3. Compras de cursos y plantillas</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Si adquieres un curso o plantilla, registramos tu nombre, correo electrónico, los productos
        seleccionados, el monto en CLP, el estado del pago y el identificador de operación devuelto
        por Mercado Pago para confirmar tu acceso. Los registros técnicos de webhooks de la pasarela
        se purgan automáticamente a los {PAYMENT_EVENTS_RETENTION_DAYS} días. Los datos de tarjeta o
        medio de pago son procesados íntegramente por Mercado Pago (Checkout Pro); este sitio nunca
        recibe ni almacena datos financieros de tu tarjeta.
      </p>
    </>
  );
}

function AssistantSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">4. Asistente interactivo</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        El historial del chat se guarda solo en la pestaña actual de tu navegador (
        <code>sessionStorage</code>) y desaparece al cerrarla. La telemetría interna no almacena el
        texto de tus preguntas ni datos personales. Cuando el proveedor de modelo de lenguaje está
        activo, tu consulta se envía a ese servicio exclusivamente para redactar la respuesta; evita
        ingresar información confidencial o sensible en el chat.
      </p>
    </>
  );
}

function StorageSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">5. Almacenamiento local del navegador</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        No usamos cookies de rastreo ni publicidad. El navegador guarda únicamente preferencias
        funcionales en <code>localStorage</code> (tema claro/oscuro, tamaño de texto, preferencia de
        movimiento reducido y productos en tu carrito) y estado temporal de pestaña en{" "}
        <code>sessionStorage</code> (sesión efímera de analítica de 30 minutos e hilo del
        asistente).
      </p>
    </>
  );
}

function ProvidersSection() {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">6. Proveedores que alojan o procesan datos</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>
          <strong className="font-medium text-ink">Vercel:</strong> alojamiento y ejecución del
          sitio web.
        </li>
        <li>
          <strong className="font-medium text-ink">Supabase (PostgreSQL):</strong> base de datos de
          contenido, analítica anónima, mensajes de contacto y registros de compra.
        </li>
        <li>
          <strong className="font-medium text-ink">Mercado Pago:</strong> pasarela de pago cuando
          inicias una compra.
        </li>
        <li>
          <strong className="font-medium text-ink">Proveedor de IA (LLM):</strong> solo cuando
          envías una pregunta al asistente interactivo.
        </li>
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Los datos no se venden ni se ceden a terceros con fines comerciales o publicitarios.
      </p>
    </>
  );
}

function RightsSection({ email }: { email: string }) {
  return (
    <>
      <h2 className="mt-10 font-serif text-2xl">7. Tus derechos y limitaciones honestas</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Para datos que te identifican (mensajes de contacto o registros de compra), puedes solicitar
        acceso, corrección o eliminación escribiendo a{" "}
        <a className="text-accent underline underline-offset-4" href={`mailto:${email}`}>
          {email}
        </a>
        . En el caso de compras ya concretadas, podemos conservar los datos mínimos exigidos para
        respaldo contable o tributario.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Respecto a la analítica anónima, al no identificar personas no existe forma técnica de
        localizar ni borrar eventos individuales; se eliminan automáticamente al cumplirse los{" "}
        {ANALYTICS_RETENTION_DAYS} días.
      </p>
    </>
  );
}

export default async function PrivacidadPage() {
  const settings = await getSettings();
  return (
    <article className="mx-auto max-w-3xl px-6 py-16">
      <Intro />
      <AnalyticsSection />
      <ContactSection />
      <PurchasesSection />
      <AssistantSection />
      <StorageSection />
      <ProvidersSection />
      <RightsSection email={settings.email} />
    </article>
  );
}
