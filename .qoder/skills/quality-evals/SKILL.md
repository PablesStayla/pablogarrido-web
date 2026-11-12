---
name: quality-evals
description: Estrategia de pruebas, criterios de aceptación, regresión y evaluaciones reproducibles de software y agentes IA.
---

# Quality Engineering y Evals

## Cuándo usarla
Correcciones importantes, nuevas funciones, cambios de arquitectura,
autorización, datos o comportamiento del asistente IA.

## Selección de pruebas
- Unitarias: funciones puras, validaciones y lógica de dominio.
- Integración: persistencia, Server Actions y contratos entre capas.
- E2E: flujos de usuario, autenticación, navegación y límites web/admin.
- Seguridad: autorización, abuso, filtración y entradas no confiables.
- Evals IA: retrieval, fidelidad, citas, robustez y regresiones.

## Procedimiento
1. Convertir requisitos en criterios observables.
2. Añadir primero una prueba que falle por la causa esperada cuando sea viable.
3. Usar fixtures sintéticos y aislados; nunca producción.
4. Evitar tests frágiles y mocks que oculten el contrato real.
5. Ejecutar gates pertinentes y registrar comandos y resultados reales.
6. No saltar pruebas para conseguir un estado verde.
7. Reportar lo no ejecutado como no ejecutado, nunca como aprobado.

## Evals de agentes
- Leer evals/README.md y la tarea específica antes de ejecutar.
- Validar que la aceptación falle sobre la base pristine.
- Usar pnpm evals:run validate, baseline y run según corresponda.
- No comparar modelos con prompts, datos o presupuestos distintos sin declararlo.
- No generalizar a partir de pocas corridas.

## Gates base
pnpm lint, pnpm test, pnpm run type-check, pnpm docs:check y
pnpm run check:agents. Añadir build, E2E, check:split, check:secrets
y auditoría de dependencias cuando el alcance lo requiera.

## Entrega
Alcance, pruebas ejecutadas, evidencia, fallos, limitaciones, riesgos y pendientes.


> Qoder project-native copy. Canonical portable source: `.agents/skills/quality-evals/SKILL.md`. Keep both copies synchronized when changing this Skill.
