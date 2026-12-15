# Voltio + Casa Marea — Express + MongoDB

Las dos tiendas se sirven desde **una sola aplicación Node/Express** y comparten una base de datos MongoDB, pero usan colecciones separadas.

## Estructura real

- `server.js`: API, validación, autenticación y conexión MongoDB.
- `public/voltio.html`: tienda Voltio.
- `public/casa-marea.html`: tienda Casa Marea.
- `package.json`: dependencias y comandos.

## Colecciones MongoDB

La base indicada en `MONGO_URI` usa estas colecciones (Mongoose pluraliza los modelos):

| Colección | Contenido real |
|---|---|
| `voltiodatas` | Un documento `main` con el mapa de imágenes de productos de Voltio. |
| `voltioorders` | Folio, fecha, entrega a domicilio, total, nombre, teléfono, dirección, método de pago y artículos `{name, qty, price}`. |
| `casastores` | Configuración visible de Casa Marea, categorías, productos, cupones, favoritos y contador de favoritos. |
| `casaorders` | Folio, fecha, cliente, contacto, datos de entrega, artículos, subtotal/descuento/envío, cupón, notas, estado y hash del teléfono para seguimiento. |

No se crean tablas SQL: MongoDB utiliza colecciones y documentos. Los campos de catálogo conservan la estructura que consume el HTML actual para evitar romper las funciones de edición.

## Ejecutar localmente

1. Instala Node.js 18 o superior.
2. Abre una terminal en esta carpeta y ejecuta `npm install`.
3. Copia `.env.example` a `.env`.
4. En `.env`, coloca tu URI de MongoDB y una contraseña de administrador de al menos 12 caracteres.
5. En MongoDB Atlas agrega la IP desde la que se conectará el servidor en **Network Access**. Para pruebas puedes permitir `0.0.0.0/0`, pero es más seguro restringirla cuando sea posible.
6. Ejecuta `npm start`.
7. Abre `http://localhost:3000/` (Voltio) o `http://localhost:3000/casa-marea.html` (Casa Marea).

`GET /api/health` permite comprobar que Express responde y muestra si MongoDB está conectado.

## Administración y privacidad

- Casa Marea usa `ADMIN_PASSWORD` del servidor; el inicio de sesión devuelve un token temporal.
- Las rutas de lectura administrativa y cambios del catálogo/pedidos están protegidas.
- La ruta pública de estado de Casa Marea no devuelve pedidos ni datos personales.
- El seguimiento público de Casa Marea requiere folio y teléfono, y solo devuelve estado y resumen limitado.
- Voltio guarda pedidos en MongoDB. Sus datos personales no se exponen en la ruta pública; la consulta administrativa de pedidos requiere token.
- Los carritos y preferencias visuales siguen en el navegador. Las imágenes y pedidos de Voltio, así como el catálogo y pedidos de Casa Marea, sí se guardan en MongoDB.
- No se almacenan números de tarjeta ni CVV. No uses estos formularios para recopilar datos de tarjetas.
- El endpoint de imágenes de Voltio permanece público porque el editor de imágenes existente no tiene inicio de sesión; protégelo antes de abrir la tienda al público si no quieres que visitantes puedan cambiar imágenes.

## Hosting gratuito recomendado

**Render (Node Web Service) + MongoDB Atlas Free** es la opción más sencilla para este proyecto:

1. Sube esta carpeta a un repositorio privado de GitHub.
2. En Render crea **New → Web Service** y conecta el repositorio.
3. Configura:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
4. En Environment agrega `MONGO_URI` y `ADMIN_PASSWORD` como variables secretas. No subas `.env` a GitHub.
5. En MongoDB Atlas crea un clúster Free, crea usuario de base de datos y copia el URI en `MONGO_URI`.
6. Render asignará una URL `https://...onrender.com`. Ambas páginas estarán en ese mismo dominio:
   - `/voltio.html`
   - `/casa-marea.html`

Render Free duerme el servicio tras 15 minutos sin tráfico y el primer acceso posterior puede tardar alrededor de un minuto. El sistema de archivos local de Render es efímero; por eso los datos persistentes se guardan en Atlas y no en archivos locales. Atlas Free ofrece 512 MB y límites de operaciones, así que sirve para pruebas o una tienda pequeña, no como garantía de producción.

## Antes de publicar

- Cambia `ADMIN_PASSWORD` por una contraseña única y fuerte.
- Restringe Network Access de Atlas cuando conozcas la IP de salida o la configuración adecuada del hosting.
- Prueba ambos flujos de pedido y seguimiento con pedidos de prueba.
- Haz exportaciones de respaldo periódicas de MongoDB.
- No publiques secretos ni datos reales de clientes en capturas o repositorios.
