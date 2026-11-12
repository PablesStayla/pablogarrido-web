# Hooks locales de Qoder

Los hooks de Qoder IDE se registran en `~/.qoder/settings.json` (Windows: `%USERPROFILE%\.qoder\settings.json`). El repositorio no puede activar esta configuración local automáticamente.

Para activar el bloqueo preventivo de comandos destructivos:

1. Instala `jq` y confirma que `bash` puede ejecutar el script desde la raíz del repo.
2. Copia el bloque siguiente dentro de la propiedad `hooks` de tu configuración existente. No reemplaces otros ajustes.
3. Ajusta la ruta absoluta del repositorio en `command` si tu instalación de Qoder no expande variables de entorno.
4. Reinicia Qoder y prueba con un comando inocuo. Verifica el bloqueo solo en un entorno de prueba.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "bash C:/RUTA/AL/REPO/.qoder/hooks/block-dangerous-commands.sh"
          }
        ]
      }
    ]
  }
}
```

El hook falla de forma cerrada si falta `jq`, y bloquea patrones obvios de borrado, DDL destructivo, force-push, reset duro y despliegue Vercel a producción. No es un sandbox ni un análisis semántico: comandos indirectos, scripts y variantes pueden eludirlo. Mantén la política de aprobación de terminal en Ask/confirmación y revisa cada comando sensible.
