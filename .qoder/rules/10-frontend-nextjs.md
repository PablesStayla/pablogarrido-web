# Frontend y Next.js

Aplica a `apps/web`, `apps/admin`, componentes, estilos y rutas Next.js.

- Lee `AGENTS.md` y la Skill `nextjs-app-router`; verifica la versión instalada y consulta la documentación local de Next.js antes de usar APIs.
- Server Components por defecto; añade Client Components solo cuando la interacción lo requiera.
- Mantén separación estricta entre web pública y administración. No importes código privado del admin en web.
- Valida autenticación, autorización y entradas en servidor; ocultar controles en UI no es seguridad.
- Conserva accesibilidad por teclado, foco visible, contraste, responsive, estados vacíos/error/carga y metadatos SEO.
- Evita valores no deterministas durante el primer render cliente.
- Verifica cambios visuales en desktop y móvil y añade pruebas apropiadas.
