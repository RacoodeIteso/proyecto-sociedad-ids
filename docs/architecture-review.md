# Revisión de arquitectura y flujos

- **Rama:** `ci/biome-pipelines` · **PR:** #18
- **Fecha:** 2026-12-14
- **Método:** grafo de graphify (`graphify-out/`, 1096 nodos), inventario estático del repo y tres agentes locales `Liquid-Fusion-VL-2B` sobre un dossier condensado; cada hallazgo de los agentes se verificó aquí con `grep`/lectura directa. El anexo indica qué acertaron y qué inventaron.
- **Alcance:** estructura Next.js 16, capas del README, código innecesario y pasos duplicados frente a Supabase. No se cambiaron flujos ni se aplicaron migraciones.

## Veredicto de estructura (Next.js 16)

La estructura es la correcta para App Router:

- `src/app/api/<recurso>/route.ts` son entradas HTTP delgadas que delegan en controladores (13–99 líneas en 27 de 28 rutas).
- `src/app/(frontend)/` agrupa vistas y componentes; `layout`, páginas y componentes están donde Next 16 los espera.
- `src/proxy.ts` es el nombre oficial desde Next 16 (el antiguo `middleware.ts`). Está bien ubicado y su matcher es válido; el README está desactualizado al exigir `src/middleware.ts`.

Excepciones reales:

| Archivo | Problema |
|---|---|
| `src/app/api/forum/route.ts` (342 líneas) | Hace de ruta, controlador y repositorio: crea el foro general (`insert` en `Blog` y `Forum`), resuelve identidad consultando `User` y filtra comentarios. Es el punto más frágil del repo. |
| `src/app/api/comments/[commentId]/hide/route.ts` | Importa `CommentRepository` directamente desde la ruta; no pasa por controlador/servicio. |
| `src/controllers/user.controller.ts` | `getProfile` ejecuta la consulta a `User` dentro del controlador; el resto de controladores usan servicio/repositorio. |

## Código innecesario o duplicado

1. **Doble verificación en `GET /api/users/me`**: `withAuthenticatedUser` ya valida el JWT y luego la ruta vuelve a llamar `authenticateRequest` (`src/app/api/users/me/route.ts`). El resto de rutas usa el patrón correcto (p. ej. `api/notifications/route.ts`).
2. **`express`** está en `dependencies` y no se importa en ningún archivo del repo. Son ~2 MB de instalación sin uso.
3. **`GET /api/auth`** (`src/app/api/auth/route.ts`) solo devuelve `hasPermission`; no tiene consumidor en el frontend. La lógica es un `role === ADMINISTRATOR` repartido en ruta → controlador → servicio (`auth.controller.ts`, `auth.service.ts`).
4. **Dos mecanismos de sesión en el cliente**: el login devuelve el JWT en el body y también lo pone en cookie `httpOnly`; el frontend guarda el token en `localStorage` (`AuthSlider.jsx:58`, `lib/api.js:5`). El token en JavaScript anula la protección de `httpOnly` y multiplica los puntos de lectura.
5. **README desactualizado**: exige `src/middleware.ts`; en Next 16 el archivo correcto es `src/proxy.ts` (ya existe).

## Pasos repetidos por request

`withDatabase` (`src/middlewares/database.middleware.ts`) envuelve **26 rutas** y en cada una ejecuta `database.checkConnection()`, que hace `select id from "Blog" limit 1` (`factories/database.factory.ts`). El cliente ya está memoizado, así que el chequeo solo añade **un round trip por request** para detectar una caída que la propia consulta del controlador ya detectaría.

Si se confirma el flujo con `POST /api/auth/login`:

1. `checkConnection` → `select id from Blog limit 1` (extra).
2. `select ... from User where email = ?` (necesario).
3. `scrypt` + `timingSafeEqual` (correcto, pero lo hace GoTrue si se usa Supabase Auth).
4. `jwt.sign` HS256 (correcto, pero lo emite GoTrue).
5. Cookie `token` + token en el body (duplicado).

En `GET /api/forum`, además:

1. `checkConnection` (extra).
2. `authenticateRequest` (CPU, sin red).
3. Si falla, `db.auth.getUser(token)` → red a Supabase Auth y hasta **2 consultas extra** a `User` (por id y por email).
4. `ensureGeneralForumId` → 1 `select` y, si no existe, 2 `insert`.
5. `CommentRepository.findByForum`.

## Supabase: qué se está reimplementando

La hipótesis "Supabase ahorra varios pasos que se repiten" es **correcta en autenticación y sesión**, con una condición: hay que activar RLS. Hoy el repo mantiene dos sistemas de auth a medias.

| Pieza hecha a mano | Ya lo da Supabase | Evidencia |
|---|---|---|
| Hash de contraseña (`scrypt` + salt) y columna `passwordHash` | GoTrue (`auth.users`, hash y política de contraseñas) | `src/utils/password.ts`, `BDshards/password_auth.sql` |
| Emisión/verificación de JWT (`jsonwebtoken`, HS256, issuer) | GoTrue emite access/refresh tokens | `src/utils/jwt_generator.ts` |
| Cookie `token` + logout manual | `@supabase/ssr` sincroniza cookies; `signOut()` las invalida | `src/app/api/auth/logout/route.ts` |
| Middleware propio de auth | `supabase.auth.getUser()` / `getClaims()` | `src/middlewares/auth.middleware.ts` |
| Refresco de sesión en `proxy.ts` | Correcto, pero **no hay sesiones de Supabase** porque el registro/login son propios: hoy es trabajo muerto que construye un cliente en cada request | `src/proxy.ts`, `supabase.middleware.ts` |
| Fallback de auth dual en el foro | Un solo mecanismo (`getUser`) | `src/app/api/forum/route.ts:61-93` |
| Autorización en cada endpoint | RLS en Postgres | **No hay `ENABLE ROW LEVEL SECURITY` ni políticas en `BDshards/*.sql`** |

Consecuencia crítica: la app usa la llave **publishable/anon** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, pública por diseño) para el cliente de servidor. Si las tablas no tienen RLS, cualquiera puede leer y escribir el PostgREST directamente sin pasar por las rutas de Next. Las validaciones de auth del código no protegen los datos en ese escenario. Hay que confirmar el estado en el dashboard y versionar `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + políticas en `BDshards/`.

Recomendación: elegir **un** sistema. Si se adopta Supabase Auth, se eliminan `passwordHash`, `password.ts`, `jwt_generator.ts`, el middleware propio y el logout manual; el perfil de dominio (`User`) se sincroniza con un trigger o se conserva la tabla y se une por `auth.uid()`. Si se conserva el JWT propio, hay que borrar `supabase.middleware.ts`, el `proxy.ts` y el fallback del foro, y usar una llave de servidor con RLS o `service_role` solo en servidor.

## Prioridad sugerida

| P | Cambio | Costo |
|---|---|---|
| P0 | Activar RLS + políticas en todas las tablas; confirmar que la llave usada en servidor no permite escritura anónima | SQL + pruebas contra el proyecto |
| P0 | Dejar de devolver el JWT en el body y de guardarlo en `localStorage`; usar solo la cookie | ~30 líneas + tests |
| P1 | Un solo flujo de auth (decidir Supabase Auth vs JWT propio) y borrar el camino muerto | Medio; toca login/registro/foro/settings |
| P1 | Quitar `checkConnection` por request; moverlo a readiness/arranque | 3 líneas |
| P2 | Extraer la lógica del foro a controlador/servicio/repositorio y la ruta `hide` a un controlador | ~1 archivo grande |
| P2 | Eliminar `express`; corregir README (`proxy.ts`); quitar la doble verificación de `users/me`; retirar `GET /api/auth` si no se usa | Bajo |

## Anexo: validación con agentes locales

Se intentó validar con tres ejecuciones del agente local `Liquid-Fusion-VL-2B` sobre tres dossieres recortados (estructura, flujos y Supabase). Resultado real:

| Agente | Resultado | Calidad |
|---|---|---|
| Flujos (login y foro) | Completó. Confirmó que `verifyPassword`, `generateJWT`, la cookie manual y el middleware propio duplican Supabase Auth, y que las consultas del foro sí deben quedarse. | Útil como corroboración; una imprecisión: dijo que `proxy.ts` llama `getUser(rawToken)` cuando en realidad llama `getUser()`. |
| Estructura | Completó, pero casi todo inventado: que `api/files/` "no es App Router", que `lib/*` está muerto, que hay rutas duplicadas, que importar `NextRequest` está deprecado y que la CSP no se aplica. | Inutilizable; solo acertó que `hide/route.ts` importa el repositorio. |
| Supabase | No respondió (fallo del shell en segundo plano). | Sin datos. |

Por eso todos los hallazgos de este documento se verificaron de forma directa leyendo los archivos citados; ninguno depende de la salida del agente. La lección práctica: el modelo local de 2B sirve para resumir un dossier acotado, no para auditar el repo completo a ciegas.
