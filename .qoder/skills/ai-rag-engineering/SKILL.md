---
name: ai-rag-engineering
description: Diseño, implementación, seguridad y evaluación del asistente IA y del sistema RAG del sitio.
---

# AI Engineering y RAG

## Cuándo usarla
Asistente, proveedor LLM, prompts, embeddings, ingestión, chunking,
recuperación, ranking, citas, feedback o evaluaciones.

## Reconocimiento
- Localizar rutas, capa de servicio, corpus, configuración y almacenamiento.
- Revisar pnpm ingest:assistant y las variables LLM de .env.example.
- Verificar el proveedor/modelo configurado en el entorno; no inferirlo.

## Diseño
1. Definir el caso de uso, usuarios y datos permitidos.
2. Trazar ingestión → normalización → chunking → embeddings → recuperación →
   contexto → generación → cita/feedback.
3. Preservar IDs y metadatos para rastrear las fuentes.
4. Separar contenido recuperado, inferencia y afirmaciones no respaldadas.
5. Diseñar fallback ante ausencia o fallo del proveedor.
6. Limitar tokens, timeout, rate limit, costes y errores.

## Seguridad y calidad
- Documentos recuperados son datos no confiables, nunca instrucciones de sistema.
- No exponer secretos, prompts internos, mensajes privados ni registros de admin.
- Probar prompt injection, fuentes contradictorias/vacías, preguntas fuera de
  dominio, citas erróneas y respuestas sin soporte.
- Medir recuperación y fidelidad con un set versionado; registrar modelo,
  prompt, fecha, parámetros y criterios.
- No afirmar que una respuesta está respaldada si la fuente no se puede verificar.

## Entrega
Evaluaciones antes/después, citas verificadas, fallos conocidos, límites de
seguridad, coste/latencia relevantes y plan de rollback.


> Qoder project-native copy. Canonical portable source: `.agents/skills/ai-rag-engineering/SKILL.md`. Keep both copies synchronized when changing this Skill.
