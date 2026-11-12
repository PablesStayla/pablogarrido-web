# Backend, PostgreSQL y datos

Aplica a Server Actions, APIs, persistencia, Drizzle, Supabase y pipelines.

- Usa Zod en límites de entrada y comprueba sesión/rol en servidor.
- Usa consultas parametrizadas, contratos async existentes e índices/constraints justificados.
- Toda modificación de esquema requiere migración revisada, compatibilidad, pruebas con BD desechable y plan de rollback.
- Nunca ejecutes DDL, borrados, resets ni pruebas contra producción.
- Mantén secretos en variables de entorno; `.env.example` solo contiene placeholders.
- Minimiza y clasifica datos personales; no los copies a logs, fixtures, prompts o evals.
- Ejecuta `pnpm check:split` cuando cambien límites entre aplicaciones.
