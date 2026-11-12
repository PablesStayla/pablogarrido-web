# MCP en Qoder — política y configuración

## Estado

No hay servidores MCP activos declarados para este repositorio. Esta es una decisión deliberada: no añadir conectores por acumulación ni versionar credenciales. Qoder permite configurar servidores STDIO y SSE/Streamable HTTP desde Settings → MCP y solicita confirmación antes de ejecutar herramientas, según su documentación oficial.

## Orden recomendado de incorporación

1. **GitHub**: solo si Qoder no dispone de integración suficiente. Utilizar el servidor oficial/mantenido por GitHub y autorizar con el flujo de autenticación vigente. Empezar con permisos de lectura; habilitar escritura únicamente si una tarea concreta lo requiere. Nunca usar PAT amplio ni guardarlo en el repo.
2. **Documentación técnica**: un servidor de búsqueda/fetch de documentación puede ser útil para Next.js, React, TypeScript, Drizzle y PostgreSQL. Preferir documentación oficial y fuentes versionadas.
3. **Browser**: no instalar un segundo navegador MCP por defecto; el proyecto ya usa Playwright. Usar navegador solo contra localhost o previews autorizadas.
4. **PostgreSQL**: no conectar a Supabase de producción. Si se justifica, usar exclusivamente una BD local desechable con datos sintéticos y credenciales read-only como punto de partida.
5. **GIS/QGIS**: incorporar solo cuando existan tareas de procesamiento espacial reales que no puedan resolverse con herramientas locales existentes.

## Configuración segura

1. En Qoder: Settings → MCP → My Servers → Add.
2. Usa únicamente la configuración publicada por el proveedor oficial del servidor. Verifica repositorio, propietario, mantenimiento, transporte, permisos y variables requeridas.
3. Introduce tokens en el gestor/configuración local de Qoder, nunca en `.qoder/`, `.env.example`, prompts, logs o commits.
4. Prueba primero una herramienta de lectura y revisa la solicitud de confirmación antes de cada llamada.
5. Desactiva el servidor cuando deje de ser necesario y revisa periódicamente los permisos concedidos.

## No hacer

- No conectar MCP a bases de datos, cuentas o paneles de producción.
- No permitir herramientas de shell arbitrarias ni ejecución remota sin aprobación.
- No instalar servidores abandonados o paquetes de nombre parecido sin verificar el publisher.
- No dar acceso de escritura global a GitHub ni a servicios externos.
- No confundir un archivo de ejemplo con un servidor realmente instalado/conectado.

## Referencia

Documentación oficial: https://docs.qoder.com/user-guide/chat/model-context-protocol
