# OpenCode Desktop Usage Bar

## Pruebas y carga

- Desde esta carpeta: `node --test test.cjs`. Para acotar: `node --test --test-name-pattern='Git|repositorios' test.cjs`. No hay dependencias que instalar ni paso de compilación; las pruebas simulan los servicios de Desktop sin cuentas reales.
- El manifiesto que carga Desktop es `gui/plugin.toml`, exportado como `./gui-experimental` en `package.json`. Su entrada `gui/init.js` registra la barra en `window.bottom`, los paneles y los ajustes mediante los módulos de Rune que proporciona el host.
- `preview.html` usa datos simulados y no ejecuta el plugin. Para verificar el comportamiento real en Windows, sigue el README: copia el **contenido** de `gui/` a `%APPDATA%\rune-opencode.stable\plugins\usage-bar\` y reinicia Desktop. Editar este clon no actualiza la instalación.

## Límites del plugin

- Las cuotas siempre son locales, incluso en chats remotos. `gui/providers.js` lee la cuenta de Codex CLI y las conexiones locales de OpenCode; `gui/git.js` usa el servidor de la conversación para Git remoto. La detección de repositorios hijos directos es solo local.
- Para textos nuevos, actualiza `gui/locales/en.json` y, cuando corresponda, `es.json`. Los demás idiomas tienen inglés de reserva; conserva los marcadores `{{variable}}`. `catalogs.ps1` sobrescribe los catálogos a partir de datos de Desktop y de fuentes remotas; no hace falta ejecutarlo para editar un texto.

## GitHub

- Cuando el usuario pida subir un cambio terminado, actualiza `CHANGELOG.md` en **Sin publicar** antes de hacer push e incluye la entrada en el PR. Si el cambio ya está documentado, evita duplicar la entrada.
- `main` está protegida: usa una rama y un PR. Para acciones de mantenimiento de este repositorio con `gh`, verifica que la sesión activa sea `Jairobbp98`; no cambies de cuenta para aprobar un PR propio.
