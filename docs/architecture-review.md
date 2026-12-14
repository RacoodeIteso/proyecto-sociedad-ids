# Revisión de arquitectura y flujos

- **Rama:** `ci/biome-pipelines` · **PR:** #18
- **Fecha:** 2026-12-14
- **Método:** grafo de graphify (`graphify-out/`, 1096 nodos), inventario estático del repo y tres agentes locales `Liquid-Fusion-VL-2B` sobre un dossier condensado; cada hallazgo de los agentes se verificó aquí con `grep`/lectura directa. El anexo indica qué acertaron y qué inventaron.
- **Alcance:** estructura Next.js 16, capas del README, código innecesario y pasos duplicados frente a Supabase. La sección "Cambios aplicados" registra el refactor posterior a la revisión.

## Veredicto de estructura (Next.js 16)

La estructura es la correcta para App Router:

- `src/app/api/<recurso>/route.ts` son entradas HTTP delgadas que delegan en controladores.
- `src/app/(frontend)/` agrupa vistas y componentes; `layout`, páginas y componentes están donde Next 16 los espera.
- No hay `middleware.ts` ni `proxy.ts`: la app no usa sesiones de Supabase, así que se eliminó el refresco de sesión que no tenía consumidor.

## Cambios aplicados en este refactor

1. **Foro**: `src/app/api/forum/route.ts` pasó de 342 líneas a 27; la lógica vive en `ForumController`, `ForumService` y `ForumRepository`. Se eliminó la identidad enviada por el cliente y el fallback `db.auth.getUser`.
2. **Comentarios**: `api/comments/*` usan `CommentController`/`CommentService`/`CommentRepository`; `hide` ya no importa el repositorio desde la ruta.
3. **Usuarios**: `getProfile` consulta por `UserService`; `users/me`, `username`, `seed` y `notifications` ya no repiten `authenticateRequest`.
4. **Un solo mecanismo de auth**: se conservó el JWT propio con cookie `httpOnly`. Se eliminaron `proxy.ts`, `supabase.middleware.ts`, `@supabase/ssr` y la doble sesión. El token ya no se devuelve en el body ni se guarda en `localStorage`.
5. **Modelos**: `src/models/` se eliminó. Eran clases/entidades sin uso que duplicaban las tablas; los tipos que sobreviven son `src/types/*`. `FileObject` pasó a `src/types/file.types.ts`.
6. **Código muerto**: se eliminaron `express`, `GET /api/auth`, `auth.controller`, `auth.service`, `validation.middleware`, `media.middleware`, `lib/connect.ts` y los métodos de servicio/repositorio sin consumidor (`CalendarService` CRUD, `BlogService.publish`, `NotificationService.markAsRead`).
7. **Menos round trips**: `withDatabase` ya no ejecuta `checkConnection()` en cada request; el cliente Supabase se memoiza y los errores de conexión los reporta la consulta del controlador.
8. **Frontend**: `apiFetch` solo envía cookies (`credentials: "include"`); se quitó el `Authorization: Bearer` y el `parseJwt` duplicado en `Navbar` y en el foro.
9. **README**: árbol de carpetas actualizado (sin `models/`, `routes/` ni `middleware.ts`).

## Riesgo pendiente: RLS

La app usa la llave **publishable/anon** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, pública por diseño) para el cliente de servidor. **No hay `ENABLE ROW LEVEL SECURITY` ni políticas en `BDshards/*.sql`.** Si las tablas no tienen RLS, cualquiera puede leer y escribir el PostgREST directamente sin pasar por las rutas de Next. Hay que confirmar el estado en el dashboard y versionar `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + políticas en `BDshards/`.

## Prioridad restante

| P | Cambio | Estado |
|---|---|---|
| P0 | Activar RLS + políticas en todas las tablas; confirmar que la llave usada en servidor no permite escritura anónima | Pendiente |
| P1 | Decidir si se migra a Supabase Auth (hoy se conserva el JWT propio) | Decisión de producto |
| P2 | Extraer la lógica restante de rutas a controladores/servicios | Hecho en foro y comentarios |

## Anexo: validación con agentes locales

Se intentó validar con tres ejecuciones del agente local `Liquid-Fusion-VL-2B` sobre tres dossieres recortados (estructura, flujos y Supabase). Resultado real:

| Agente | Resultado | Calidad |
|---|---|---|
| Flujos (login y foro) | Completó. Confirmó que `verifyPassword`, `generateJWT`, la cookie manual y el middleware propio duplican Supabase Auth, y que las consultas del foro sí deben quedarse. | Útil como corroboración; una imprecisión: dijo que `proxy.ts` llama `getUser(rawToken)` cuando en realidad llama `getUser()`. |
| Estructura | Completó, pero casi todo inventado: que `api/files/` "no es App Router", que `lib/*` está muerto, que hay rutas duplicadas, que importar `NextRequest` está deprecado y que la CSP no se aplica. | Inutilizable; solo acertó que `hide/route.ts` importa el repositorio. |
| Supabase | No respondió (fallo del shell en segundo plano). | Sin datos. |

Por eso todos los hallazgos de este documento se verificaron de forma directa leyendo los archivos citados; ninguno depende de la salida del agente. La lección práctica: el modelo local de 2B sirve para resumir un dossier acotado, no para auditar el repo completo a ciegas.
