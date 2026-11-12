# Preparación de release

Prepara una verificación previa a integrar o publicar cambios. No despliegues ni hagas merge.

1. Verifica rama, base, diff, commits y archivos sensibles.
2. Ejecuta según el alcance: `pnpm lint`, `pnpm test`, `pnpm type-check`, `pnpm docs:check`, `pnpm check:agents`, `pnpm check:split`, `pnpm check:secrets`, `pnpm build`, `pnpm test:e2e`.
3. Comprueba migraciones, variables de entorno, documentación, CV/descargables y separación de despliegues web/admin si aplica.
4. Solicita revisión independiente de seguridad y calidad.
5. Confirma CI remoto; diferencia checks verdes, pendientes y fallidos.
6. Entrega checklist de release, riesgos residuales, rollback y acciones que requieren aprobación.

Nunca marques como verde una prueba no ejecutada ni despliegues automáticamente.
