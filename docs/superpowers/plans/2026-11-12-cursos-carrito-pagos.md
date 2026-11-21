# Carrito y pagos con Mercado Pago — Plan de implementación

- Fecha: 2026-11-12
- Estado: aprobado por Pablo (carrito + pago + ventas; cursos y plantillas; Mercado Pago)
- Spec base: `docs/superpowers/specs/2026-10-18-cursos-pagos-design.md` (v1 decía
  «sin carrito»; esta fase lo sustituye por carrito multi-producto).

## Goal

Vender cursos y plantillas publicados desde el sitio público con un carrito
persistente, checkout hospedado de Mercado Pago, confirmación verificada en el
servidor y un panel de ventas en `/admin/ventas`. La entrega de acceso al alumno
(enlace mágico, biblioteca, lector, descargas) queda para la fase siguiente.

## Decisiones

1. Carrito en el cliente (`localStorage`), sin cuentas. Solo viajan `tipo + id`;
   los precios y la disponibilidad se leen siempre de la base de datos.
2. Un `purchase` por checkout con N `purchase_items` (snapshot de título y precio).
3. Checkout Pro hospedado: los datos de tarjeta nunca tocan el servidor.
4. Webhook firmado + consulta del pago a la API de MP como fuente de verdad;
   idempotente por `mp_payment_id` y con `payment_events` para diagnóstico.
5. Enlace público de la compra con token aleatorio; en BD solo su SHA-256.
6. Sin credenciales (`MP_ACCESS_TOKEN` vacío) el checkout falla con un mensaje
   claro y no crea compras: el resto del sitio sigue funcionando.

## Modelo de datos (migración 0008)

- `purchases`: comprador, monto CLP, estado (`pending|approved|rejected|cancelled|refunded`),
  origen (`mp|manual`), `mp_preference_id`, `mp_payment_id` único, `public_token_hash` único.
- `purchase_items`: compra, producto (`course|template` + id), slug, título y precio
  unitario congelados al momento de comprar.
- `payment_events`: pago, tópico, payload recortado, firma válida, procesado, error.

## Flujos

1. Ficha/catálogo → «Añadir al carrito» → `/carrito` → datos del comprador →
   server action: valida y tarifica desde BD, crea compra + preferencia MP →
   redirección a Checkout Pro.
2. MP → `POST /api/mp/webhook`: valida `x-signature`, consulta el pago, aplica la
   máquina de estados y registra el evento. Nunca se confía en el payload.
3. Vuelta a `/cursos/gracias?purchase=<token>`: estado verificado en servidor.
4. `/admin/ventas`: métricas, listado, filtros y reintento de confirmación.

## Archivos principales

- `src/db/schema.ts`, `drizzle/0008_carrito_compras.sql`, `drizzle/meta/_journal.json`
- `src/lib/cart.ts`, `src/lib/purchases.ts`, `src/lib/mercadopago.ts`,
  `src/lib/purchases-process.ts` (+ pruebas)
- `src/lib/validation.ts` (esquema de checkout), `src/lib/data.ts` (lecturas públicas
  y admin de compras/plantillas)
- `src/components/cart/*`, `src/components/site-header.tsx`, `src/components/icons.tsx`
- `apps/web/src/app/(site)/cursos/*`, `apps/web/src/app/api/mp/webhook/route.ts`
- `apps/admin/src/app/admin/(panel)/ventas/page.tsx`, `src/components/admin/nav.ts`
- `.env.example`, `AGENTS.md`, E2E de cursos.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Precio manipulado en el cliente | Precio siempre desde BD; el carrito solo envía ids |
| Webhook falso o repetido | Firma HMAC + consulta a MP + idempotencia por pago |
| Compra sin preferencia por caída de MP | La compra queda `cancelled` y se informa el error |
| Pago aprobado sin entrega | Fuera de alcance: la fase de acceso parte de `approved` |
| Sin credenciales en CI | Checkout devuelve error de configuración; pruebas con fetch simulado |
