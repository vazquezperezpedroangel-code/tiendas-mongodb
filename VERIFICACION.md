# Revisión realizada

- Se revisó la estructura del ZIP y los dos HTML completos junto con `server.js`, `package.json` y la configuración de ejemplo.
- Se mantuvieron las dos páginas y sus nombres; ambas se sirven desde el mismo Express.
- Se añadieron modelos Mongoose para los datos que efectivamente consume cada página.
- Se separó la lectura pública de los pedidos y se protegieron las rutas administrativas con token.
- Casa Marea ahora autentica contra `ADMIN_PASSWORD` del servidor; los pedidos se guardan y su estado se actualiza en MongoDB.
- El inventario de Casa Marea se ajusta al crear un pedido y se restaura al cancelarlo.
- Se añadió seguimiento remoto de pedidos de Casa Marea mediante folio y teléfono.
- Se añadió `/api/health` para comprobación del servicio.

## Comprobaciones ejecutadas

- `node --check server.js`: correcto.
- Sintaxis JavaScript de los bloques `<script>` de `voltio.html`: correcta.
- Sintaxis JavaScript de los bloques `<script>` de `casa-marea.html`: correcta.
- Se contrastaron las rutas `/api` usadas por los HTML con las rutas declaradas en `server.js`.

## Lo que no se puede certificar desde este entorno

No se proporcionaron credenciales ni una instancia MongoDB conectable, así que no se pudo ejecutar una compra real contra Atlas ni comprobar escrituras/lecturas con una base de datos activa. Antes de publicar, configura `.env` y ejecuta pedidos de prueba en ambas tiendas. El ZIP no contiene credenciales ni datos reales de clientes.
