# Plataforma de cursos y plantillas con pago — Diseño (v1)

- Fecha: 2026-10-18
- Estado: borrador para revisión de Pablo
- Alcance: vender cursos escritos (leídos en el sitio) y plantillas descargables, con pago
  online vía Mercado Pago, entrega automática y panel de ventas.

## 1. Contexto y motivación

PEGM-web es el sitio profesional de Pablo (ingeniero civil metalúrgico): portada, CV,
proyectos/casos, laboratorio interactivo, panel de administración propio y contacto. Existe
una referencia de mercado en el rubro "academia personal" (gonzalopez.cl: módulos vendidos
como productos en CLP, sesiones en vivo). La idea validada es la misma, pero ejecutada al
estándar SOTA y sobre la plataforma propia — no un clon de Wix.

Objetivo: agregar la capa de venta (catálogo → pago → acceso → entrega) de forma robusta,
medible y accesible, sin comprometer la estética ni el stack actual.

## 2. Decisiones tomadas

| # | Decisión | Respuesta |
|---|---|---|
| 1 | Productos | Cursos escritos + plantillas (digitales); sin carrito (compra directa por producto) |
| 2 | Acceso del alumno | Enlace mágico por correo (sin cuentas en v1) |
| 3 | Pago | Mercado Pago Checkout Pro (hospedado) |
| 4 | Entrega | Curso se lee en el sitio (privado) + plantillas descargables |
| 5 | Producción | Despliegue a Vercel + Turso como parte del proyecto; aún sin dominio |
| 6 | Estándar | SOTA: excelencia de ejecución en lo elegido; features fuera de v1 quedan en v2 |

## 3. Principios SOTA

1. **Lo elegido, ejecutado a excelencia**: mejor 6 flujos perfectos que 12 a medias.
2. **Cero confianza en el cliente**: montos solo desde la base de datos; toda transición de
   pago decide en el servidor.
3. **Pagos a prueba de balas**: webhook firmado, idempotente, con máquina de estados
   explícita, registro de eventos y reintento manual desde el panel. Nunca un pago aprobado
   sin acceso entregado.
4. **Calidad medible**: gates del repo + axe-core (accesibilidad) sobre sitio y área de
   alumno + E2E del flujo completo con Mercado Pago simulado.

## 4. Arquitectura general

```
Comprador
  └─ /cursos ──► server action "Comprar"
                   ├─ crea purchase (pending) en Turso
                   └─ crea preferencia en MP ──► Checkout Pro (hospedado)
                                                    │  pago
                   ┌────────────────────────────────┤
                   ▼                                ▼
        /cursos/gracias (re-verifica        /api/mp/webhook (firma + API
        estado del pago server-side)        como fuente de verdad)
                   │                                │
                   └──────────► purchases ◄─────────┘  (máquina de estados)
                                   │ approved
                                   ├─ genera token de acceso (hasheado en BD)
                                   └─ correo con enlace (Resend + React Email)

Alumno
  └─ /acceso/<token> ──► cookie firmada (1 año) ──► /acceso (biblioteca)
        ├─ /acceso/cursos/<slug>  (lector: TOC, KaTeX, progreso local)
        └─ /api/descargas/<id>    (verifica acceso y sirve la plantilla)

Panel (/admin)
  ├─ /admin/cursos, /admin/plantillas   (CRUD + lecciones)
  └─ /admin/ventas  (estado, métricas, reenviar acceso, revocar, export)
```

Componentes: Next.js 16 (App Router, server actions, route handlers), Turso + Drizzle,
Mercado Pago Checkout Pro, Resend + React Email, Vercel.

## 5. Modelo de datos (5 tablas nuevas)

- `courses`: id, slug único, título, resumen, `landing_md` (ficha de venta), precio CLP,
  estado (draft/published), orden, creado/actualizado.
- `lessons`: id, curso, slug, título, `content_md`, orden, creado/actualizado.
  (Los "módulos" son cursos; las lecciones son sus capítulos ordenables.)
- `templates`: id, slug único, título, `description_md`, precio CLP, `file_name`
  (ruta relativa a la carpeta privada de plantillas, fuera de `public/`), estado,
  creado/actualizado.
- `purchases`: id, producto (`course`|`template` + id), nombre y email del comprador,
  `amount_clp` (int, CLP sin decimales), estado (`pending`/`approved`/`rejected`/
  `refunded`/`cancelled`), origen (`mp`/`manual`), `mp_preference_id`, `mp_payment_id`
  (único cuando existe), `access_token_hash` (único), `access_revoked_at`,
  `access_email_sent_at`, creado/actualizado.
- `payment_events`: id, `mp_payment_id`, acción/tópico, payload crudo, firma válida
  (bool), procesado ok, error, recibido en. — Alimenta diagnóstico y reintentos del panel.

Se reutilizan: helper de auditoría existente (`src/lib/audit.ts`), rate limiting
(`src/lib/rate-limit.ts`), validación Zod y patrón de migraciones/seed idempotentes.
1 compra = 1 producto (sin carrito). Un pack futuro se vende como un producto pack.

## 6. Flujos detallados

### 6.1 Compra
1. Ficha del producto → "Comprar" (server action).
2. La action valida producto publicado, toma el precio de la BD, crea `purchase` pending y
   una preferencia MP (`external_reference` = id de compra, `notification_url` al webhook,
   `back_urls` a la página de gracias, moneda CLP).
3. Redirect a Checkout Pro. El comprador paga con tarjeta o transferencia.

### 6.2 Webhook (fuente de verdad)
1. `POST /api/mp/webhook`: se valida `x-signature` (secreto del panel MP) y se responde
   rápido; el procesamiento es idempotente.
2. Se consulta el pago en la API de MP (nunca se confía solo en el payload).
3. Se registra `payment_events` y se aplica la transición: `pending → approved`,
   `pending → rejected/cancelled`, `approved → refunded`. Los eventos tardíos no retroceden
   el estado.
4. En `approved`: generar token (32 bytes aleatorios; SHA-256 a la BD), enviar correo de
   acceso, marcar `access_email_sent_at`.
5. En `pending` por primera vez: correo "estamos esperando la confirmación de tu pago".

### 6.3 Acceso y entrega
- `/acceso/<token>`: busca por hash; si es válido y no revocado, deja una cookie firmada
  (jose, httpOnly, 1 año) y redirige a `/acceso` (el token no queda en el historial).
- `/acceso`: biblioteca con los productos comprados (cursos para leer, plantillas para
  descargar). El correo original siempre sirve para volver a entrar (o desde otro
  dispositivo).
- Lector de curso: TOC pegajoso, orden de lecciones, **fórmulas con KaTeX**, progreso local
  (localStorage, sin cuentas), print/PDF-friendly.
- `/api/descargas/<template_id>`: valida cookie + posesión y sirve el archivo con
  `Content-Disposition: attachment`. Las plantillas viven fuera de `public/`.

### 6.4 Panel de ventas
- Lista con estado, monto, comprador y fecha; métricas simples (ingresos por mes, ventas
  por producto); export CSV para emisión de boletas.
- Acciones: reenviar correo de acceso (mismo token si no está revocado), revocar acceso
  (rota el hash y anula la cookie), otorgar acceso manual (origen `manual`, para testers o
  cortesías), reintentar procesamiento de un `payment_event` fallido.

## 7. Superficies y rutas

| Superficie | Rutas |
|---|---|
| Público | `/cursos` (catálogo), `/cursos/[slug]` (ficha de venta + temario), `/cursos/gracias` |
| Área privada | `/acceso/[token]`, `/acceso`, `/acceso/cursos/[slug]` |
| API | `/api/mp/webhook`, `/api/descargas/[id]` |
| Panel | `/admin/cursos`, `/admin/plantillas`, `/admin/ventas` (patrón de CRUD existente) |

## 8. Emails (Resend + React Email)

- "Tu acceso": enlace mágico + resumen de compra. "Pago pendiente de confirmación":
  tranquilidad para transferencias. Reenvíos desde el panel.
- Remitente de marca (p. ej. `cursos@<dominio>`). **Restricción**: Resend exige dominio
  verificado para enviar a terceros; sin dominio solo se puede enviar al correo propio.
  Por eso el dominio es **prerrequisito para abrir ventas reales** (ver §13).

## 9. SEO/GEO y accesibilidad

- Schema.org `Course`/`Offer`/`FAQPage` + OG dinámico por curso (patrón existente en el
  repo), sitemap con cursos publicados, `llms.txt` ampliado.
- El gate de accesibilidad (axe-core, ya diseñado y aparcado) se implementa aquí y cubre el
  sitio y el área de alumno: sin violations serious/critical como condición de CI.

## 10. Analítica de conversión

- Con el tracker propio ya existente: eventos `vista_ficha → click_comprar → pago_aprobado`
  (sin datos personales; respeta el consentimiento ya implementado).

## 11. Seguridad

- Checkout hospedado: los datos de tarjeta nunca tocan el servidor.
- Firma de webhook + consulta del pago a la API + idempotencia por `mp_payment_id`.
- Tokens de acceso: aleatorios de 32 bytes, hasheados en reposo, revocables.
- Montos: siempre desde la BD; nunca desde el cliente.
- Rate limit en creación de compras y descargas; CSP ajustada (form-action/connect a MP).
- Auditoría de acciones del panel (helper existente).

## 12. Pruebas

- Unitarias: máquina de estados de `purchases`, generación/verificación de tokens,
  formato CLP, validaciones Zod.
- Integración: webhook con fixtures firmados (firma inválida, repetido, approved,
  refunded), contra Turso de prueba.
- E2E: flujo completo con **MP simulado** (route local que imita preferencia y confirmación
  firmada) para CI; el sandbox real de MP queda como checklist manual de validación.
- Gate axe-core sobre catálogo, ficha y área de alumno.
- Tarea candidata para el harness de evals (compras como dominio nuevo).

## 13. Despliegue y operación

- Vercel conectado al repo, primero sobre el subdominio `*.vercel.app`; Turso de producción
  según DEPLOY.md. Variables nuevas: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`,
  `RESEND_API_KEY` (secrets solo en Vercel; `.env.example` documenta su existencia).
- Webhook: `https://<proyecto>.vercel.app/api/mp/webhook` registrado en el panel de MP.
- **Prerrequisito para venta real**: dominio propio (~10 USD/año) verificado en Resend
  (SPF/DKIM) — sin él no se pueden enviar accesos a alumnos. El subdominio Vercel sirve
  para probar todo el flujo con sandbox mientras tanto.
- Checklist de go-live: compra real de monto mínimo y devolución, acceso recibido en <2
  min, correo entregado, export de boletas probado, axe y gates verdes.

## 14. Legal y operativo (Chile)

- Páginas `/terminos` y `/reembolsos` (texto base a revisar por Pablo; SERNAC).
- El sistema registra cada venta; **las boletas las emite Pablo** con el export del panel
  (Mercado Pago entrega comprobante del pago, no boleta tributaria).

## 15. Alcance v1 / v2

- **v1**: lo descrito en este documento.
- **v2 explícito**: cuentas de alumno, packs multi-producto, cupones, sesiones en vivo con
  agenda y cupos (patrón de la referencia), reseñas de alumnos, certificados.

## 16. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Sandbox de MP con rarezas fuera de nuestro control | Tests con MP simulado; sandbox solo para validación manual; webhook con eventos y reintentos |
| Pagos por transferencia lentos | Estado pending visible + correo de espera + panel de seguimiento |
| Enlaces de acceso compartidos | Mitigado (cookie, tokens revocables), no eliminado — aceptado en v1 |
| Primer despliegue real del sitio | Preview de Vercel + checklist de producción ya existente en el repo |
| Sin dominio aún | Flujo completo probado con sandbox + subdominio Vercel; dominio como prerrequisito de venta |
| Reembolsos manuales en v1 | Documentado en /reembolsos; acción de revocación desde el panel |

## 17. Fases de implementación

1. Datos: migraciones + CRUD del panel (cursos, lecciones, plantillas).
2. Catálogo público + ficha de venta + SEO/schema/OG.
3. Integración MP: preferencias, webhook, eventos, pago simulado en tests.
4. Acceso: tokens, cookie, biblioteca, lector (KaTeX), descargas, emails.
5. Ventas: panel con métricas, reenvío, revocación, export, analítica de conversión.
6. Despliegue: Vercel + Turso prod + webhook MP + checklist go-live.
7. Cierre: docs vivas, gate axe-core, tarea evals candidata.

## 18. Criterios de éxito (v1)

- Compra de punta a punta en sandbox: pago aprobado → acceso por correo en <2 minutos.
- Cero pagos aprobados sin acceso entregado (garantizado por máquina de estados + reintentos).
- Gates del repo verdes con E2E del flujo completo y axe sin serious/critical.
- Panel capaz de operar el negocio (ver ventas, reenviar acceso, exportar boletas) sin tocar
  la base de datos a mano.
