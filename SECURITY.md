# Política de Seguridad — PEGM-web

## Versiones soportadas

| Versión | Soportada | Notas |
|---------|-----------|-------|
| 2.1.x   | ✅ Sí     | Última versión estable |
| < 2.1   | ❌ No     | Sin parches de seguridad |

## Reportar una vulnerabilidad

Si descubres una vulnerabilidad de seguridad, por favor **no abras un issue público**. Envía un correo privado a:

**security@pablo-garrido.cl**

Incluye la siguiente información:
- Descripción de la vulnerabilidad
- Pasos para reproducirla
- Impacto potencial
- Versión afectada

Te responderemos en un plazo de 48 horas.

## Alcance

- Panel de administración (`/admin/*`)
- Autenticación y sesiones (`/lib/auth.ts`, `/lib/admin-session.ts`)
- Server Actions (`/lib/actions/`)
- API routes (`/app/api/`)
- Base de datos (`/db/`, `/drizzle/`)

## Recompensas

Este es un proyecto personal de portafolio. No ofrecemos recompensas económicas, pero sí reconocimiento público en el README si lo deseas.

## Agradecimientos

Gracias por ayudar a mantener este proyecto seguro.