<div align="center">

# OpenCode Desktop Usage Bar

**Tu rama Git y tus cuotas de IA, en una sola línea.**

Plugin para OpenCode Desktop que reúne el estado de tus repositorios y el consumo de **Codex**, **Claude** y **OpenCode Go** en una barra inferior de 24 px.

[**Instalar**](#instalación) · [Descargar ZIP para Windows](https://github.com/Jairobbp98/opencode-desktop-usage-bar/releases/latest) · [Configuración](#configuración) · [Registro de cambios](CHANGELOG.md) · [Reportar un problema](https://github.com/Jairobbp98/opencode-desktop-usage-bar/issues)

<img src="docs/usage-bar.svg" width="840" alt="Vista ilustrada de Usage Bar: el contador de cuatro repositorios abre un panel con ramas y estados. A la derecha se ven los medidores de Codex, Claude y Go.">

<sub>Vista ilustrada con datos de ejemplo. La barra adopta el tema y el idioma de OpenCode Desktop.</sub>

</div>

## Qué puedes ver

| | En la barra | Al pulsar |
| :--- | :--- | :--- |
| **Git** | Rama activa y punto ámbar si hay cambios, o un contador cuando hay varios repositorios. | Rama, estado de cambios y remoto configurado cuando está disponible. |
| **Codex · Claude · Go** | Icono, medidor y porcentaje del primer periodo disponible. | Periodos de cuota, reinicios, hora de la última consulta y recarga individual. |
| **Ajustes** | Un engranaje al extremo derecho. | Acceso directo a **Ajustes → Usage Bar**. |

**¿API y web en repositorios separados?** Si la carpeta del chat no pertenece a un repositorio, Usage Bar comprueba sus hijos directos. Por ejemplo, detecta `proyecto/api` y `proyecto/web`, y omite `proyecto/api/otro`. Con un repositorio muestra su rama; con varios, verás `Git · 2 repos`; si no hay ninguno, el indicador Git se oculta. La búsqueda en hijos directos se realiza en proyectos locales.

## Instalación

**Requisitos:** OpenCode Desktop (Rune) estable. Para mostrar Git, `git` debe estar disponible en `PATH`. Cada indicador de cuota necesita su propia cuenta o conexión.

### Desde la terminal

Con la [CLI de OpenCode v2](https://opencode.ai/docs/#cli) instalada, ejecuta:

```sh
opencode plugin add github:Jairobbp98/opencode-desktop-usage-bar
```

Abre OpenCode Desktop y pulsa **Habilitar** si aparece el aviso de autorización. Puedes ver el plugin en **Ajustes → Extensiones → Plugins**.

Para actualizarlo, ejecuta `opencode plugin update github:Jairobbp98/opencode-desktop-usage-bar`.

### Instalación en Windows

Si prefieres instalarlo sin la CLI, usa el ZIP:

1. Descarga el ZIP de [la última versión](https://github.com/Jairobbp98/opencode-desktop-usage-bar/releases/latest).
2. Extráelo en `%APPDATA%\rune-opencode.stable\plugins\`. El archivo `plugin.toml` debe quedar aquí:
   ```text
   %APPDATA%\rune-opencode.stable\plugins\usage-bar\plugin.toml
   ```
3. Cierra y vuelve a abrir OpenCode Desktop. Si aparece el aviso de autorización, pulsa **Habilitar**. Puedes revisar su estado en **Ajustes → Extensiones → Plugins**.

Para actualizar, reemplaza los archivos de `usage-bar` con los del ZIP nuevo. Para desinstalar, elimina esa carpeta.

## Configuración

| Ajuste | Comportamiento |
| :--- | :--- |
| **Intervalo de consulta** | Elige 1, 5, 10 o 15 minutos. El valor inicial es 5. |
| **Actualizar al terminar una respuesta** | Opcional y desactivado inicialmente. Al terminar un turno local exitoso consulta solo al proveedor que respondió, como máximo una vez por minuto. |
| **Consumo o saldo restante** | Cambia el sentido del porcentaje y del medidor. |
| **Indicadores y avisos** | Elige proveedores visibles, medidores, tiempo hasta el reinicio y avisos por umbral. |

Un `—` indica que no hay datos. Abre el panel del proveedor para consultar el motivo o reintentar. Las cuotas pertenecen a la instalación local y siguen a la vista en chats de otros servidores.

## Cuentas y permisos

- **Codex** usa `codex app-server` y la cuenta activa de Codex CLI, que puede ser distinta de la cuenta de OpenCode.
- **Claude** usa la conexión OAuth de Anthropic configurada en OpenCode. El token se envía únicamente al endpoint de uso de Anthropic; una clave de API no proporciona esta cuota.
- **OpenCode Go** consulta el servicio local de OpenCode mediante `/api/experimental/usage/limits`.
- **Git** realiza consultas de solo lectura. Para chats en otro servidor, consulta la rama y el estado de la ubicación del chat mediante la API VCS del servidor. En repositorios locales, muestra el remoto sin credenciales ni parámetros de URL.

El plugin guarda las preferencias. No guarda credenciales ni el contenido de los chats.

## Desarrollo

En un clon del repositorio, ejecuta `node --test test.cjs`. Las pruebas simulan los servicios de Desktop y no requieren cuentas. También puedes abrir [`preview.html`](preview.html) en el navegador desde una copia local para probar el tema y el idioma con datos simulados.

Para instalar desde el código fuente, copia **el contenido** de `gui/` a la carpeta `usage-bar` indicada arriba, junto con `OPENCODE-LICENSE` y `RUNE-LICENSE`.

### Créditos

Los iconos de proveedores proceden de [OpenCode](https://github.com/anomalyco/opencode/tree/dev/packages/ui/src/assets/icons/provider) y los catálogos base de idioma de [OpenCode Rune](https://github.com/anomalyco/opencode-rune/tree/dev/crates/opencode-i18n/locales). Se incluyen sus avisos MIT en [`OPENCODE-LICENSE`](OPENCODE-LICENSE) y [`RUNE-LICENSE`](RUNE-LICENSE).
