# Instrucciones para Claude

## Diseño y animaciones
Para cualquier cambio visual en este proyecto, usá las skills instaladas en `.claude/skills/`:

- **taste-skill**: dirección de arte. Usala al diseñar o rediseñar secciones para que no parezca una plantilla genérica.
- **emil-design-eng** (Emil Kowalski): animaciones, transiciones y detalles de interfaz.
- **impeccable**: repaso y pulido del diseño (critique, audit, polish) antes de dar un cambio por terminado.

## Referencias de Figma
Si el usuario pasa un link de Figma, usá el servidor MCP `figma` (configurado en `.mcp.json`) para leer ese diseño y tomarlo como referencia antes de escribir código.

## Comprobar cómo se ve
Después de cambiar algo visual, abrí la página con **Playwright** (servidor MCP `playwright`, configurado en `.mcp.json`), sacá capturas en escritorio y en celular, y revisá la consola en busca de errores antes de terminar.
