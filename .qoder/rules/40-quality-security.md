# Calidad, seguridad y revisión

- Define criterios de aceptación observables antes de implementar.
- Añade pruebas para el comportamiento esperado, errores, permisos insuficientes y casos límite.
- Usa fixtures sintéticos y entornos aislados.
- Revisa secretos, autorización, validación, dependencias, exposición de datos y límites de confianza.
- La revisión independiente debe evaluar el diff y la evidencia, no confiar en el resumen del implementador.
- Ejecuta `pnpm lint`, `pnpm test`, `pnpm type-check`, `pnpm docs:check` y `pnpm check:agents` según el alcance; añade build/E2E/seguridad cuando corresponda.
- Reporta comando, resultado y lo que quedó sin ejecutar. No rebajes gates para obtener verde.
