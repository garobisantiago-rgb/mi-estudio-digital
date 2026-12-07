# Mi Estudio Digital · demo comercial

Site independiente de **GSP Consultora Integral**. La estética se inspira en las pautas visuales de GSP (azul profundo, acentos dorados y verde agua), pero no comparte sus usuarios, fuentes, expedientes ni datos.

## Recorridos de demostración

- **Inicio:** página comercial con servicios, dominio/correos, planes y recorrido de prueba de 15 días.
- **Web de muestra:** sitio institucional ficticio con áreas de práctica y contacto de ejemplo. Refleja el nombre, la presentación, el logo y el color que se configuren en Personalización.
- **Panel jurídico:** indicadores, expedientes ficticios, agenda, contactos y repositorio documental de ejemplo.
- **Expedientes:** alta/edición de ficha, movimientos, documentos de texto, tareas marcables, oficios y peritos.
- **Vista judicial para abogados:** consulta detallada inspirada en la organización de la Mesa de Entradas Virtual (MEV): carátula, número de causa, receptoría, organismo, departamento judicial, fechas, actuaciones cronológicas desplegables y elección de qué movimientos comparte el estudio con cada cliente. Todos los registros son ficticios y se cargan manualmente. Enlace a la MEV oficial para consulta externa separada.
- **Clientes:** el abogado puede crear usuarios ficticios y elegir qué expedientes aparecen en cada portal de ejemplo.
- **Portal de clientes:** ingreso rápido con el perfil de Valentina o inicio ilustrativo con usuario **valentina.demo** y contraseña **demo1234**; muestra solo las causas asignadas y los movimientos/documentos compartidos.
- **Prueba de 15 días:** simulador local del contador y guía para recorrer funciones.
- **Recorrido guiado:** asistente interactivo de seis pasos que acompaña por la web de muestra, el panel, un expediente, permisos, portal del cliente e identidad; no valida tareas ni realiza gestiones reales.
- **Personalización:** cambio de nombre, texto, color y logo PNG/JPG/WebP (hasta 180 KB) en el propio navegador, con vista previa y datos de contacto de ejemplo.
- **Contacto:** formulario de dos pasos con motivo de consulta, nombre, apellido, correo, teléfono, estudio, localidad y mensaje. Permite revisar y copiar el mensaje o abrir el chat de Santiago Garobi en WhatsApp. La persona confirma el envío dentro de WhatsApp. El sitio no almacena consultas.

La información demostrativa se guarda solo en `localStorage` bajo la clave `mi-estudio-digital:demo-comercial:v2`. Se importan datos de demostración anteriores del mismo origen cuando corresponde.

## Uso y límites

Esta versión es **solo una demo comercial**, no una aplicación multiusuario ni un sistema de gestión jurídica productivo:

- El formulario de usuario/contraseña es una **simulación local**, no autenticación segura: los datos y credenciales ficticios se encuentran en el código o almacenamiento del navegador.
- Las asignaciones de expedientes solo filtran la interfaz de prueba, no protegen los datos frente a quien inspeccione el código o el almacenamiento.
- No se sincronizan datos entre navegadores o dispositivos.
- Los documentos precargados se descargan como muestras TXT. Los PDF, Word e imágenes adjuntados se guardan y descargan desde el mismo navegador.
- El contador de 15 días se ejecuta localmente, no suspende accesos y no crea cuentas.
- No hay envío automático de notificaciones, correos, mensajes o integración con sistemas judiciales.
- La vista inspirada en MEV **no consulta, copia ni sincroniza** actuaciones con el sistema de la Suprema Corte. No automatiza el acceso a la MEV ni reemplaza a esa plataforma.
- El correo y WhatsApp de «Personalización» son datos ficticios de la web de muestra y se guardan solo en el navegador. El contacto comercial de la portada usa el WhatsApp de Santiago Garobi configurado en el proyecto.
- No introducir datos personales, actuaciones, contraseñas o documentación reales.

Para comercializarlo con datos reales hay que agregar cuentas por estudio, control de permisos en servidor, persistencia aislada y cifrada, auditoría, respaldos, almacenamiento privado de archivos, correo, dominio y vencimientos de prueba administrados en servidor.

## Archivos

`dist/index.html`, `dist/app.js`, `dist/data.js`, `dist/style.css` contienen la app estática. `dist/robots.txt` y `dist/sitemap.xml` ayudan a descubrir la página institucional; las rutas internas son fragmentos (`#`) y no figuran como URLs públicas separadas en el sitemap. `dist/manifest.webmanifest`, `dist/icon.svg` y `dist/sw.js` aportan soporte PWA básico.
