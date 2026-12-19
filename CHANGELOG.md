# Registro de cambios

Cambios de **OpenCode Desktop Usage Bar**, de la versión más reciente a la más antigua. La v1.2.1 fue la primera publicación en GitHub; las versiones anteriores corresponden al desarrollo local.

## Sin publicar

- Se añadió este registro de cambios y un enlace desde el README.

## [1.2.1](https://github.com/Jairobbp98/opencode-desktop-usage-bar/releases/tag/v1.2.1)

### Cambios

- El contador y el panel de Git incorporan iconos de repositorio, rama y remoto. Un check verde indica que no hay cambios pendientes y un punto ámbar indica que sí los hay.
- Primera publicación en GitHub, con un README ilustrado y un ZIP listo para instalar en Windows.

## 1.2.0

### Novedades

- Si la carpeta del chat no pertenece a un repositorio, la barra comprueba sus carpetas hijas directas. Detecta, por ejemplo, `api/` y `web/`, pero omite repositorios más profundos como `api/otro/`.
- Cuando hay varios repositorios, un contador abre la lista con la rama y el estado de cada uno. Cada fila da acceso a los detalles del repositorio.

## 1.1.0

### Novedades

- La barra muestra la rama Git del chat activo y un punto cuando hay cambios pendientes. Al pulsarla se ven los detalles del repositorio, incluido el remoto cuando está disponible.
- El engranaje abre directamente **Ajustes → Usage Bar**, con intervalos de actualización de 1, 5, 10 o 15 minutos.
- Se añadió la opción de actualizar la cuota del proveedor al terminar una respuesta local, desactivada de forma predeterminada.
- Cada panel de cuota muestra la hora de la última consulta exitosa y ofrece un botón de recarga para ese proveedor.

## 1.0.0

### Novedades

- Primera versión local: barra inferior con el consumo de Codex, Claude y OpenCode Go.
- Los paneles de cuota muestran los periodos disponibles y sus reinicios. La barra se adapta al tema y al idioma de Desktop.
