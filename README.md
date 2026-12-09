# Mi Estudio Digital · demo para estudios jurídicos

Demo de **GSP Consultora Integral**. Muestra cómo sería el servicio para un abogado: la web de su estudio, con un portal de clientes, y la app de gestión con la que trabaja. Todos los datos son ficticios.

La explicación comercial del servicio (planes, funciones, prueba de 15 días, preguntas frecuentes) va en la web de GSP, que enlaza a esta demo.

## Cómo se plantea el producto

- **Una web por estudio:** cada abogado tiene su propia página, con su logo, sus colores y su dominio. Desde esa web sus clientes ingresan al portal.
- **Una sola app de gestión para todos los abogados:** cada abogado ingresa con su usuario y ve solo sus clientes, expedientes, agenda y documentos.
- **Conexión:** lo que el abogado carga y decide compartir en la app aparece en el portal de clientes de su web.

## Qué contiene la demo

- **Barra de demostración (arriba, en todas las pantallas):** es lo único de GSP. Tiene «Recorrido guiado», «Entrar como cliente», «Probar la app del abogado», «Probalo con tu marca» y «Consultar por WhatsApp» (WhatsApp de Santiago Garobi, definido en `COMMERCIAL_WHATSAPP` de `app.js`).
- **Web del estudio de muestra (portada):** «Moreno & Leiva Abogados», estudio ficticio. Secciones: inicio, áreas de práctica, cómo trabajamos, equipo, franja del portal de clientes, contacto y pie de página. La web no tiene acceso a la app del abogado, porque en el servicio la app se instala aparte. El formulario de contacto no envía ni guarda nada: muestra un aviso.
- **Portal de clientes (`#portal`): conectado de verdad con la app oficial.** Dentro de la web del estudio y con su marca. El cliente entra con el usuario que le dio su abogado y ve sus expedientes reales: estado, avance, próximo paso, y solo las novedades y documentos que el abogado marcó como visibles en la app. Para probarlo: **valentina.demo** / **demo1234** o «Entrar como Valentina». Si un cliente real entra con contraseña provisoria, el portal le pide elegir una nueva. La conexión está en `portal-conectado.js`, que se copia tal cual a la web de cada estudio.
- **App del abogado (`#app`):** ya no hay una copia simulada. Esa pantalla explica la app y abre la **app oficial** (gestion.gspconsultoraintegral.com.ar) con la cuenta de demostración **abogado.demo** / **demo1234**. Lo que se comparte ahí aparece en el portal de esta web al instante. Las direcciones viejas (`#panel`, `#expedientes`, etc.) llevan a esta pantalla.
- **Probalo con tu marca:** ventana para cambiar nombre del estudio, presentación, color, logo PNG/JPG/WebP (hasta 180 KB), correo y WhatsApp del estudio. Cambia cómo se ven la web y el portal, solo en este navegador. «Restablecer demo» vuelve a la marca de ejemplo.
- **Asistente del estudio (botón «¿Tenés una consulta?», abajo a la derecha, en la web y el portal):** chat de **demostración con respuestas preparadas**, no es una inteligencia artificial. Reconoce la pregunta por palabras clave, con o sin tildes y con sinónimos (`assistant.js`). Responde sobre horarios, ubicación, turnos, costos, temas del estudio (laboral, ART, familia, sucesiones, daños, consumidor, contratos), urgencias, el portal y un glosario de unos 25 términos judiciales. En el portal conoce el expediente del cliente: estado, próximo paso, documentos, datos del juzgado y qué significa la última novedad, usando solo lo que el abogado compartió. Si no tiene respuesta, o la pregunta la tiene que contestar el abogado («¿voy a ganar?»), ofrece contactarlo: en la web, WhatsApp del estudio o formulario; en el portal, «Escribirle a mi abogado».
- **Chat con inteligencia artificial (opcional):** en `index.html` hay un bloque marcado «CHAT CON INTELIGENCIA ARTIFICIAL» con `<template id="ia-chat"></template>`. Si se pega ahí el código para insertar de un servicio de chat con IA (Chatbase, Tidio, Botpress u otro), la página lo carga sola: en la web del estudio responde la IA, y en el portal el asistente del expediente pasa abajo a la izquierda («Consultas sobre mi expediente»). Si el bloque está vacío, funciona el asistente con respuestas preparadas. La guía y el texto para entrenar la IA están en el documento «IA del estudio: guía y entrenamiento», que se entrega aparte del sitio.
- **Mensajes cliente ↔ abogado:** en el portal, dentro del expediente, «Mensajes con tu abogado». Lo que escribe el cliente le llega al abogado en la app oficial, y la respuesta vuelve al portal. También se llega desde el asistente con «Escribirle a mi abogado». La cuenta demo trae una conversación de ejemplo.
- **Recorrido guiado:** cuatro pasos: web del estudio, app del abogado (abre la app oficial), portal del cliente y «Probalo con tu marca».

## Publicación

El código está en GitHub (este repositorio) y Cloudflare publica el dominio miestudiodigital.gspconsultoraintegral.com.ar desde la rama `main`: lo que se guarda en `main` queda publicado en uno o dos minutos. Los archivos de la página van sueltos en la raíz.

En cada versión nueva, cambiar el número `?v=` de los estilos y de `app.js` en `index.html` y el nombre de la caché en `sw.js`, para que los navegadores no usen copias viejas.

## Datos y fechas

Los expedientes del portal vienen de la app oficial (cuenta de demostración, que vuelve a los datos de ejemplo todos los días). La marca de prueba se guarda solo en `localStorage` bajo la clave `mi-estudio-digital:demo-comercial:v2`. Los archivos adjuntos se guardan en IndexedDB del navegador. Se importan datos de versiones anteriores del mismo origen; si tenían el estudio «Estudio Jurídico Modelo», pasa a «Moreno & Leiva Abogados».

Los vencimientos, actuaciones y documentos de ejemplo se trasladan al día en que se abre la demo, para que la agenda siempre muestre próximos vencimientos. Lo que la persona carga o edita conserva sus fechas. El día de referencia se guarda en `datesAnchor` (ver `data.js`).

Las direcciones de versiones anteriores (`#web-muestra`, `#recorrido`, `#configuracion`, `#contacto`, etc.) redirigen a la sección equivalente.

## Uso y límites

Esta versión es **solo una demo**, no una aplicación multiusuario ni un sistema de gestión jurídica productivo:

- Los ingresos con usuario y contraseña (abogado y clientes) son una **simulación local**, no autenticación segura: las credenciales ficticias están en el código o en el almacenamiento del navegador.
- Las asignaciones de expedientes solo filtran la interfaz, no protegen los datos frente a quien inspeccione el código o el almacenamiento.
- No se sincronizan datos entre navegadores o dispositivos.
- No hay envío automático de notificaciones, correos o mensajes, ni integración con sistemas judiciales.
- La vista inspirada en MEV **no consulta, copia ni sincroniza** actuaciones con el sistema de la Suprema Corte.
- No introducir datos personales, actuaciones, contraseñas o documentación reales.

Para comercializarlo con datos reales hay que agregar cuentas por estudio y por cliente, control de permisos en servidor, base de datos separada por estudio y cifrada, auditoría, respaldos, almacenamiento privado de archivos, correo y dominio por estudio.

## Archivos

- `index.html`: estructura de la página (barra de demo, contenido y ventanas).
- `app.js`: pantallas y comportamiento.
- `data.js`: datos ficticios iniciales, abogado de muestra, fechas relativas y migración de datos anteriores.
- `assistant.js`: preguntas y respuestas del asistente del estudio.
- `demo-files.js`: archivos adjuntos guardados en el navegador.
- `*.css`: estilos. `connected-demo.css` contiene la barra de demo, la web del estudio, el portal, el ingreso a la app y los ajustes de la v19.
- `motion.js` y `motion.css`: animaciones. `polish.css`: pulido de diseño (v28). `icons.js`: íconos dibujados.
- `manifest.webmanifest`, `icon.svg` y `sw.js`: instalación como app (caché `mi-estudio-digital-demo-v28`).
- `robots.txt` y `sitemap.xml`: indexación del sitio.
- `CNAME`: dominio de la página. `.nojekyll`: indica que se publique tal cual.

## Cambios de la versión 28

Revisión con las skills impeccable, taste-skill y emil-design-eng.

- Animaciones: se quita la aparición de cada bloque al bajar; quedan la entrada de la portada y un solo momento en «Cómo trabajamos» (una línea une los pasos y los números se encienden en orden). En la app, entradas más cortas (200-280 ms) y los números del resumen cuentan solo la primera vez de la sesión. Los botones responden al apretarlos.
- Áreas de práctica en lista a dos columnas con filetes, en lugar de seis tarjetas iguales.
- Sin etiquetas en mayúsculas encima de los títulos.
- Íconos dibujados en la app en lugar de símbolos de teclado.
- Más contraste en los textos de sección, sin palabras sueltas al final de los párrafos, colores del estudio al seleccionar texto y al navegar con teclado.
- Celular: el menú del estudio ocupa dos líneas (marca y portal arriba, secciones deslizables abajo) y la barra de demo indica que se desliza.

## Cambios de la versión 27

- Animaciones: la portada aparece de a partes y la foto hace un acercamiento suave; los bloques de la web aparecen al bajar; en la app y el portal las tarjetas entran escalonadas, los números del resumen cuentan y las barras de avance se llenan; las tarjetas se elevan al pasar el mouse; ventanas y avisos con entrada suave; el botón «Recorrido guiado» brilla tres veces al abrir.
- Solo se animan al entrar a una pantalla, no al volver a dibujarla. Sin animaciones si el equipo tiene activado «reducir movimiento».
- La demo pasa a publicarse desde GitHub con Cloudflare.

## Cambios de la versión 26

- Durante el recorrido guiado se oculta todo lo que agregue el chat de IA, aunque lo ponga fuera de su bloque.
- Los estilos y `app.js` se cargan con `?v=26` para que el navegador no use copias viejas después de subir una versión nueva (cambiar el número en cada versión).

## Cambios de la versión 25

- Durante el recorrido guiado se oculta el chat de IA, que tapaba el cuadro del recorrido; al salir vuelve a aparecer. Con la IA activa, el cuadro del recorrido se muestra abajo a la izquierda.

## Cambios de la versión 24

- Chat con IA activo: código de Elfsight AI Chatbot pegado en `<template id="ia-chat">` de `index.html`. Lo que sabe la IA y cómo responde se configura en la cuenta de Elfsight, no en este código. Para quitarlo, vaciar ese bloque.

## Cambios de la versión 23

- Lugar preparado en `index.html` para pegar el código de un chat con IA externo; la página lo activa sola y reubica el asistente del expediente.

## Cambios de la versión 22

- Asistente del estudio con respuestas preparadas, en la web y en el portal, que deriva al abogado cuando no sabe la respuesta.
- Mensajes del cliente al abogado, con bandeja en la app y respuesta visible en el portal.

Para el servicio real, un asistente con inteligencia artificial necesita un servidor intermedio (la clave de la IA no puede quedar en la página), tiene un costo por uso y debe limitarse a informar y derivar, sin dar asesoramiento legal ni mostrar datos de otros clientes.

## Cambios de la versión 21

- La web del estudio ya no tiene «Acceso profesionales»: a la app se entra solo desde la barra de demo («Probar la app del abogado»).
- La pantalla de ingreso a la app aclara que en el servicio la app se instala con un link.
- El paso 2 del recorrido guiado pasa a ser «Esta es la app que vas a instalar».

## Cambios de la versión 20

- Expediente de la clienta de prueba cargado completo, con la historia de una sucesión desde el inicio hasta la intimación a presentar inventario.
- Portal: cada novedad muestra tipo, título y detalle, de la más nueva a la más vieja. «Estado del trámite» suma juzgado, número de causa, avance y «Próximo paso».
- Campo «Próximo paso para el cliente» en la ficha del expediente de la app.
- Los TXT de muestra usan saltos de línea compatibles con Windows.

## Cambios de la versión 19

- La demo deja de tener una página comercial: la portada es la web del estudio ficticio «Moreno & Leiva Abogados», con equipo, cómo trabajamos, franja del portal y contacto.
- Nueva barra superior de demostración, con accesos de prueba, recorrido, «Probalo con tu marca» y WhatsApp.
- «Personalización» sale de la app y pasa a «Probalo con tu marca»; el color elegido ahora tiñe toda la web y el portal.
- La app de gestión deja de mostrar «Prueba de 15 días» y la marca de GSP; muestra el logo del estudio.
- Menos avisos repetidos en las pantallas (se mantienen en la barra, en los ingresos y en la carga de archivos).
- Redirección de direcciones antiguas.

## Versión 18

- Ingreso del abogado a la app de gestión y botón «Cerrar sesión».
- Portal de clientes con la identidad del estudio.
- Fechas de ejemplo relativas al día actual.
- Corrección de la descarga de documentos de muestra.
- Logo optimizado a 512 × 512 px.

## Conexión con la app oficial

- La dirección de la app está en `index.html`, en `<meta name="mi-estudio-digital-app">`.
- La app solo le responde a las webs cargadas en «Estudios» (campo «Web del estudio»). Esta demo está cargada en el estudio de demostración «Moreno & Leiva Abogados».
- Para la web de un estudio nuevo: copiar `portal-conectado.js`, poner el `<meta>` y cargar la dirección de la web en «Estudios» de la app.
