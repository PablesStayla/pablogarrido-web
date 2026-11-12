---
name: system-architecture
description: Evalúa arquitectura, límites entre aplicaciones, dependencias y decisiones técnicas del repositorio.
---

# Arquitectura del sistema

## Cuándo usarla
Cambios de estructura, responsabilidades, dependencias, persistencia compartida,
infraestructura o decisiones de stack.

## Reconocimiento
- Mapear los flujos reales de datos, autorización, despliegue y dependencias.
- Considerar las dos apps Next.js: apps/web y apps/admin.
- Comprobar qué contratos son compartidos y quién es dueño de cada uno.
- Revisar ADR existentes y la versión real del stack antes de proponer cambios.

## Procedimiento
1. Separar hechos observados, supuestos y propuestas.
2. Identificar consumidores, riesgos de compatibilidad y límites afectados.
3. Comparar la opción mínima con alternativas de mayor complejidad.
4. Preferir monolito modular y cambios incrementales.
5. Registrar decisiones duraderas en un ADR: contexto, alternativas,
   decisión, consecuencias, riesgos y reversión.
6. Definir pruebas que demuestren que los límites existentes se conservan.

## Entrega
Arquitectura actual/propuesta, opciones descartadas, impacto, coste operativo,
criterios verificables y estrategia de rollback.

No rediseñar por moda ni añadir infraestructura sin necesidad demostrable.


> Qoder project-native copy. Canonical portable source: `.agents/skills/system-architecture/SKILL.md`. Keep both copies synchronized when changing this Skill.
