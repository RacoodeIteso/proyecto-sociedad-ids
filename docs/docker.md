# Correr el proyecto con Docker

Guía para levantar el proyecto con la imagen Docker. Es el camino obligatorio
para quien **no tiene Linux** (macOS, Windows) y el mismo artefacto que después
se despliega en Kubernetes.

## Por qué este paso es necesario para Kubernetes

Kubernetes no ejecuta código fuente: ejecuta **imágenes de contenedor**. Sin un
`Dockerfile` que produzca una imagen (y un registro del que `kubelet` pueda
hacer `pull`), no hay nada que levantar en un clúster. Por eso este paso sí se
hizo y no se omitió.

Lo que ya queda resuelto para el futuro clúster:

- La app es **sin estado**: la base de datos vive en Supabase y los archivos en
  Cloudflare R2 (ambos servicios externos). El contenedor solo necesita variables
  de entorno, así que escala con `replicas: N`.
- Salida `standalone` de Next.js: una sola imagen chica, sin `node_modules` de
  desarrollo ni `npm install` en el arranque.
- Corre como usuario **no root** (`nextjs`, uid 1001) y no escribe en el
  filesystem, lo que permite `readOnlyRootFilesystem: true`.
- Escucha en `0.0.0.0:3000` y responde healthchecks por HTTP (`/login`,
  `/landingpage`).

## Requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) en macOS o
  Windows, o Docker Engine en Linux. Verifica con `docker version`.
- Un archivo `.env` en la raíz. Si no lo tienes:
  `cp .template.env .env` y llena los valores.

## Paso 1 — Construir la imagen

`NEXT_PUBLIC_*` se incrusta en el bundle **al compilar**, por eso van como
`--build-arg` y no como variables de ejecución:

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$(grep '^NEXT_PUBLIC_SUPABASE_URL=' .env | cut -d= -f2-)" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$(grep '^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=' .env | cut -d= -f2-)" \
  -t sociedad-ids:latest .
```

La primera vez tarda unos minutos (instala dependencias y compila). Después usa
caché de capas.

> Si cambias `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
> tienes que reconstruir la imagen: cambiar el `.env` en el `docker run` no las
> actualiza.

## Paso 2 — Levantar el contenedor

```bash
docker run -d --name sociedad-ids -p 3000:3000 \
  --env-file .env \
  -e ENTORNO=PRODUCTION \
  -e HOSTNAME=0.0.0.0 \
  sociedad-ids:latest
```

- `--env-file .env` pasa las variables de ejecución (`SECRET`, `R2_*`,
  `RESEND_API_KEY`, etc.) sin tocar la imagen.
- `ENTORNO=PRODUCTION` es el nombre que lee `src/utils/config.service.ts`. El
  `.template.env` todavía trae `PRODUCTION='PRODUCTION'`, variable que el código
  no lee.
- Olvidar `HOSTNAME=0.0.0.0` hace que el servidor solo escuche dentro del
  contenedor y el puerto publicado dé `502`.

## Paso 3 — Verificar

```bash
docker logs -f sociedad-ids          # debe imprimir "Ready"
curl -I http://localhost:3000/login  # 200
```

Abre <http://localhost:3000/landingpage> en el navegador.

## Paso 4 — Apagar / reiniciar

```bash
docker stop sociedad-ids && docker rm sociedad-ids
```

Reiniciar sin reconstruir:

```bash
docker start sociedad-ids
```

## Variables de entorno

| Variable | Momento | Uso |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | build | Cliente Supabase (se incrusta en el bundle) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | build | Clave publishable de Supabase (se incrusta) |
| `SECRET` | runtime | Firma de los JWT de sesión |
| `ENTORNO` | runtime | `PRODUCTION` activa `HOST=0.0.0.0` |
| `HOST` | runtime | Host de escucha en desarrollo |
| `R2_*` | runtime | Cloudflare R2 (archivos) |
| `RESEND_API_KEY` / `EMAIL_FROM` | runtime | Correos de eventos (opcionales, se registran en log) |
| `PORT` | runtime | Puerto HTTP, por defecto `3000` |

## Compartir la imagen con otros usuarios

Para que alguien sin el repo solo haga `docker run`, publica la imagen en un
registro (GitHub Container Registry, Docker Hub, etc.):

```bash
docker tag sociedad-ids:latest ghcr.io/<org>/proyecto-sociedad-ids:latest
docker login ghcr.io
docker push ghcr.io/<org>/proyecto-sociedad-ids:latest
```

Quien la consuma necesita su propio `.env` (los secretos nunca van en la imagen):

```bash
docker run -d -p 3000:3000 --env-file .env -e ENTORNO=PRODUCTION \
  -e HOSTNAME=0.0.0.0 ghcr.io/<org>/proyecto-sociedad-ids:latest
```

## Notas de mantenimiento

- `.dockerignore` excluye `.env*`, `node_modules`, `.next`, `tests`, `docs` y
  artefactos. Si agregas una carpeta que el build necesita, ábrela ahí.
- El `Dockerfile` es multi-stage (`deps` → `build` → `runner`) y el runner solo
  copia `.next/standalone`, `.next/static` y `public`.
- La imagen no incluye el `.env`: los secretos entran en ejecución, lo que
  permite la misma imagen en local, staging y producción.

## Siguiente paso (Kubernetes, no incluido aquí)

Falta un `Deployment` + `Service` + `Ingress` que apunte a esta imagen, y un
`Secret` con las variables de runtime. Ese manifiesto no se creó porque todavía
no hay clúster destino ni dominio definidos; la imagen ya está lista para
consumirlo.
