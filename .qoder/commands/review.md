# Revisión técnica independiente

Revisa los cambios actuales sin modificarlos.

1. Lee `AGENTS.md`, el diff completo y las pruebas relacionadas.
2. Usa el agente `security-reviewer` para el análisis adversarial si está disponible y `qa-evaluation-engineer` para la cobertura.
3. Busca defectos funcionales, regresiones, fallos de autorización, exposición de secretos/PII, problemas de accesibilidad, rendimiento, límites web/admin y documentación obsoleta.
4. No inventes hallazgos. Cada hallazgo debe incluir severidad, archivo/línea, evidencia, escenario, impacto y corrección propuesta.
5. Distingue bloqueantes, no bloqueantes, dudas y áreas no verificadas.
6. Termina con una recomendación: aprobar, aprobar con observaciones o solicitar cambios.

No edites archivos ni declares pruebas ejecutadas si no las ejecutaste.
