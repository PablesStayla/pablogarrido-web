# Auditoría de seguridad

Realiza una auditoría de seguridad focalizada y no destructiva.

- Lee `AGENTS.md` y la Skill `security-review`.
- Revisa autenticación, autorización, sesiones, validación Zod, Server Actions, endpoints, rate limits, SQL, dependencias, secretos, logs, PII, RAG/prompt injection, MCP y permisos de agentes.
- Prioriza por severidad, explotabilidad y exposición.
- Usa datos y entornos de prueba; no ataques sistemas externos ni producción.
- Ejecuta `pnpm check:secrets` y auditorías configuradas cuando sea seguro.
- Reporta evidencia exacta, alcance, limitaciones y remediaciones.
- No cambies código, credenciales, infraestructura ni permisos durante la auditoría.
