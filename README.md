# Luz-Hoy ☀️

App personal de Luz: objetivos, tareas, fechas límite y foco diario.
Funciona en cualquier aparato **sin necesidad de tener el Mac encendido**.

## Dónde vive

| Parte | Dirección |
|---|---|
| App (GitHub Pages) | https://FernandoCalderon2023.github.io/Luz-Hoy/ |
| App + nube (Vercel) | https://luz-hoy.vercel.app (se crea al conectar Vercel) |

## Cómo funciona la sincronización

- Cada aparato guarda su copia local automáticamente (funciona sin internet).
- La **nube en Vercel** (`/api/data`) mezcla las copias de todos los aparatos.
- Desde GitHub Pages, la nube se configura una sola vez en
  **☁️ Conexión en la nube** pegando la dirección de Vercel.
- Desde Vercel, ya viene conectada sola (mismo origen).
- Opcional: define `SYNC_TOKEN` en Vercel y pon la misma clave en la app
  para que nadie más pueda leer ni escribir tu nube.

## Desarrollo local

```sh
node server.mjs
# abre http://localhost:8765
```

## Conectar Vercel (una sola vez)

1. Entra a [vercel.com/new](https://vercel.com/new) e importa el repositorio `Luz-Hoy`.
2. Despliega (sin cambiar nada).
3. En el proyecto: **Storage → Create → KV** y conéctalo al proyecto.
   Esto crea solo las variables `KV_REST_API_*` y la nube empieza a guardar de verdad.
4. (Opcional) En **Settings → Environment Variables** añade `SYNC_TOKEN`
   con una clave secreta, y pon la misma clave en la app.
5. Abre tu dirección `https://luz-hoy....vercel.app` y pégala también en
   **☁️ Conexión en la nube** si usas la versión de GitHub Pages.
