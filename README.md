This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

## Correr con Docker (obligatorio si no tienes Linux)

Si trabajas en macOS o Windows, levanta el proyecto con la imagen Docker en vez
de instalar Node localmente. También es el artefacto que se despliega en
Kubernetes.

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" \
  -t sociedad-ids:latest .
docker run -d -p 3000:3000 --env-file .env -e ENTORNO=PRODUCTION -e HOSTNAME=0.0.0.0 sociedad-ids:latest
```

Pasos completos, variables de entorno, publicación de la imagen y notas para
Kubernetes: **[docs/docker.md](docs/docker.md)**.

## Tests

- `npm test` runs every unit test.
- `npm run test:changed` runs only the tests affected by the files you edited
  (uncommitted changes vs `HEAD`); untouched tests are not run. Against a base
  branch use `npx vitest run --changed=origin/master`.
- `npm run test:coverage` runs everything and enforces the coverage gate.

CI (`.github/workflows/tests.yml`) follows the same split: pull requests run only
the tests affected by the changed files, pushes run the full suite with coverage.
Every run publishes a summary in the job's Summary tab with the pass/fail result,
the test files that ran and the ones skipped because nothing they import changed.

### Orden del proyecto
```
mi-proyecto/
├── public/                 # Archivos estáticos
├── src/                    # Todo el código fuente vive aquí
│   ├── app/                # OBLIGATORIO: Rutas y vistas de Next.js
│   │   ├── layout.tsx
│   │   ├── page.tsx        # Vista Home (Frontend)
│   │   └── api/            # Tus endpoints HTTP
│   │       └── users/
│   │           └── route.ts # Punto de entrada que llama al Controller
│   ├── controllers/        # Controladores que manejan la petición/respuesta
│   │   └── user.controller.ts
│   ├── services/           # Lógica de negocio pura
│   │   └── user.service.ts
│   ├── repositories/       # Consultas directas a la Base de Datos
│   │   └── user.repository.ts
│   ├── dtos/               # Objetos de transferencia de datos / Validaciones
│   ├── factories/          # Creación de clientes (base de datos, almacenamiento)
│   ├── lib/                # Inicialización de clientes (DB, Auth, etc.)
│   ├── logger/             # Configuración de logs
│   ├── middlewares/        # Autenticación, errores y conexión a la base de datos
│   ├── types/              # Interfaces y tipos globales de TypeScript
│   ├── utils/              # Funciones helper puras
│   └── constants.ts        # Constantes compartidas
├── next.config.ts
├── package.json
└── tsconfig.json
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
67 (Not merge)
