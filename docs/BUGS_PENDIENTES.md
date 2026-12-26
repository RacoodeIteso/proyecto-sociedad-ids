# Revisión de seguridad — bugs corregidos y pendientes

- **Rama:** `ci/biome-pipelines`
- **Fecha:** 2026-12-14
- **Skill instalada:** [`elementalsouls/Claude-BugHunter`](https://github.com/elementalsouls/Claude-BugHunter) (85 skills + 16 comandos)
  - `~/.claude/skills/` (OpenCode y Claude Code la leen de ahí)
  - `~/.hermes/skills/`
  - La sesión actual de OpenCode no la carga hasta reiniciar; el análisis se hizo con sus criterios (`hunt-auth-bypass`, `hunt-idor`, `triage-validation`).
- **Alcance:** revisión defensiva del propio repositorio (rutas, controladores, middlewares, servicios, SQL).
- **Verificación ejecutada:** `tsc --noEmit` ✅, `vitest run` ✅ (22 tests), `biome ci` ✅ sin errores nuevos, `ast-grep` ✅.
  No se probó contra una base real (sin credenciales de Supabase); la validación fue estática + tests unitarios.

---

## 1. Bugs corregidos

| # | Severidad | Bug | Archivos |
|---|-----------|-----|----------|
| 1 | **Crítica** | El login solo pedía correo: **cualquiera entraba como cualquier usuario (incluido admin)**. El frontend ya enviaba `password`, pero el backend la ignoraba. Ahora se guarda `passwordHash` (scrypt + salt + `timingSafeEqual`) y se verifica. | `src/utils/password.ts` (nuevo), `api/auth/login`, `api/auth/register` |
| 2 | **Alta** | IDOR en notificaciones: `GET /api/notifications?userId=<otro>` devolvía notificaciones ajenas. Ahora usa siempre el usuario del JWT. | `api/notifications/route.ts`, `notification.controller.ts` |
| 3 | **Alta** | Suplantación en el foro: `resolveAuthenticatedUserId` confiaba en `authorId`/`authorEmail` del body. Cualquiera publicaba o daba likes como otra persona. Se eliminó el respaldo. | `api/forum/route.ts` |
| 4 | **Alta** | API de archivos **sin autenticación**: listar bucket, firmar descarga de cualquier clave, subir y borrar. Ahora: listar/borrar = admin, subir/descargar = autenticado. | `api/files/route.ts`, `api/files/upload/route.ts` |
| 5 | **Media** | Fuga de PII en el foro: `authorSeed` usaba el **email** del autor. Ahora usa `username`/`name`. | `api/forum/route.ts` |
| 6 | **Media** | `POST /api/comments/:id/reply` sin `reply` publicaba un comentario raíz (rompía el hilo). Ahora responde 400. | `api/comments/[commentId]/reply/route.ts` |
| 7 | **Media** | `POST /api/auth/logout` no existía (404) y la cookie `token` seguía válida 24 h. Ruta creada y cookie invalidada. | `api/auth/logout/route.ts` (nuevo) |
| 8 | **Baja** | `ensureGeneralForumId` tomaba **cualquier** foro existente como "foro general". Ahora busca por título. | `api/forum/route.ts` |
| 9 | **Baja** | Registro/login sensibles a mayúsculas, sin validar email, duplicados devolvían 500. Ahora email normalizado y validado, contraseña mínima de 8 y duplicados → 409. | `api/auth/login`, `api/auth/register` |
| 10 | **Baja** | Cookie de sesión sin `Secure` en producción. | login/register/logout |
| 11 | — | Migración y seed de contraseñas: `BDshards/password_auth.sql` (nuevo), `create_tables.sql`, `seed_dummy_data.sql`. | `BDshards/` |
| 12 | **Alta** | **Borrado destructivo de contenido**: `DELETE /api/blog/:id`, `DELETE /api/calendar/:id` y `DELETE /api/comments/:id` eliminaban filas (y el cleanup borraba foros expirados). Ahora **solo ocultan**: `Blog.isVisible = false` y `Comment.isHiddenByAuthor = true`; los foros expirados también se ocultan. | `blog.repository.ts`, `comment.repository.ts`, `forum.repository.ts`, `blog.service.ts`, `comment.service.ts`, `models/Comment.ts` |
| 13 | Media | `Comment.deleteComment()` ponía `isHiddenByAuthor = false` (lo "publicaba" en vez de borrarlo). Corregido a `true`. | `models/Comment.ts` |

**Test añadido:** `tests/unit/password.test.ts` (hash/verify, salts distintos, hashes malformados) y `tests/unit/soft_delete.test.ts` (blog/comentario/foro expirado se ocultan y no se borran).

### 1.1 Consultas destructivas restantes (revisión solicitada)

| Ubicación | Tipo | Decisión |
|-----------|------|----------|
| `api/forum` PATCH (unlike) y `LikeRepository.delete*` | Quitar un like | **Intencional**: es estado, no contenido. Se mantiene. |
| `api/files` DELETE (admin) | Borrar objeto de R2 | **Intencional** (gestión de archivos), pero es destructivo e irreversible. Pendiente de validación de producto. |
| `UserRepository.delete`, `NotificationRepository.delete`, `CalendarRepository.delete` | DELETE de filas | **Sin rutas que los llamen** hoy. No se cambiaron porque no tienen columna de visibilidad; si se exponen, deben migrarse a soft delete o borrado de cuenta explícito. |
| `ForumRepository.delete` | Eliminaba la fila `Forum` | Convertido a ocultar el `Blog` asociado. |

`grep` final: no queda ningún `.delete()` de contenido accesible por HTTP.

---

## 2. Requiere acción de despliegue / validación (no se puede cerrar desde el código)

### 2.1 Bloqueante: aplicar la migración SQL

`api/auth/login` y `api/auth/register` ya leen/escriben `"passwordHash"`. **Antes de desplegar**, ejecutar contra Supabase:

```sql
ALTER TABLE public."User" ADD COLUMN IF NOT EXISTS "passwordHash" TEXT;
```

o el archivo completo `BDshards/password_auth.sql`.

### 2.1b Columnas de soft delete

El ocultamiento depende de columnas que pueden no existir en la base real (el `.sql` las declara, pero la instancia de Supabase pudo crearse antes):

```sql
ALTER TABLE public."Blog" ADD COLUMN IF NOT EXISTS "isVisible" BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public."Comment" ADD COLUMN IF NOT EXISTS "isHiddenByAuthor" BOOLEAN NOT NULL DEFAULT FALSE;
```

Archivo completo: `BDshards/soft_delete.sql`. **Si falta `isVisible`, ocultar/borrar un post, el listado y el cleanup de foros fallarán en tiempo de ejecución** (no en los tests, que usan stubs).

- **Cuentas existentes sin hash quedan bloqueadas** (login responde genérico). Hay que asignarles contraseña (re-registro o flujo de reset).
- Los usuarios demo del seed quedan con contraseña **`Password123!`** (Ana admin, Bruno, Carla).
- El `UPDATE ... lower(email)` de la migración **falla si existen dos cuentas que solo difieren en mayúsculas**. Revisar antes; el login ahora compara en minúsculas.

### 2.2 Proveedores externos (`externalAuthProvider = google/github`)

El seed marca usuarios como `google`/`github`, pero no hay SSO implementado. Con el login por contraseña ya no pueden entrar hasta que se cablee el proveedor o se les asigne contraseña. **Decisión de producto.** El candidato más probable es Microsoft Entra ID restringido a cuentas institucionales; implica abstraer la autenticación actual. Ver `docs/FEATURES_PROXIMAS.md`.

### 2.3 Sin rate limiting ni bloqueo de fuerza bruta

`/api/auth/login`, `/api/auth/register` y `/api/calendar/:id/request-info` (envía correo vía Resend) no tienen límite de intentos, CAPTCHA ni lockout. **Validar** si el WAF/hosting lo cubre; si no, añadir rate limit en `proxy.ts` o en el borde. El login y el registro ahora no revelan si el correo existe en el mensaje de error, pero el **registro sigue devolviendo 409** ("ya registrado"), lo que permite enumeración. Es un trade-off de UX.

### 2.4 Sin reset de contraseña ni verificación de correo

Se puede registrar cualquier email sin verificarlo (suplantación/squatting) y no hay "olvidé mi contraseña". **Producto + proveedor de correo.**

### 2.5 Sesión sin revocación ni refresh

El JWT viaja solo en cookie `httpOnly` (ya no se guarda ni se envía como `Bearer` desde el frontend). Aun así dura 24 h sin refresh ni blacklist: el logout borra la cookie, pero un token copiado sigue siendo válido hasta expirar, y los cambios de rol no se reflejan hasta renovar sesión. Tampoco hay CSP ni cabeceras de seguridad en `next.config.ts`. **Recomendación:** definir expiración corta + refresh/revocación al migrar de proveedor de auth.

### 2.6 CSRF

La cookie es `SameSite=Lax` y las mutaciones son `POST` con JSON, lo que hoy frena el CSRF de formularios. **Si se cambia a `SameSite=None`** (p. ej. para un frontend en otro dominio) hay que añadir token CSRF o `Origin` check. Validar el despliegue real.

### 2.7 `SECRET` de JWT sin validar al arranque

`config.service.ts` usa `process.env.SECRET!`. Si falta, `jwt.sign` lanza 500 en login/registro en vez de fallar al iniciar. Añadir validación de variables de entorno al arranque (fallar rápido).

---

## 3. Bugs menores / deuda detectados y no corregidos

| Severidad | Hallazgo | Por qué no se corrigió |
|-----------|----------|------------------------|
| Media | `databaseError()` devuelve `error.message` y `error.code` crudos de Postgres al cliente (fuga de esquema/consultas). | Requiere mapear errores por caso; riesgo de romper mensajes que el frontend muestra. |
| Media | **Auth acoplada a JWT/contraseña local** (`externalAuthProvider` sin uso, login/register emiten JWT directo, sin SSO institucional). Posible migración a MicrosoftAuth. | Decisión de producto; propuesta en `docs/FEATURES_PROXIMAS.md`. |
| Media | **Cobertura de rendimiento insuficiente**: k6 solo prueba `/` y `/landingpage`; faltan módulos autenticados y prueba de capacidad con sesiones. | Requiere staging con DB; plan resumido en `docs/pruebas-rendimiento-k6.md`. |
| Media | El `likeCount` de comentarios depende del trigger `sync_like_count` de `Like`; `/api/forum` PATCH además hace `count` + `update` manual (redundante y con condición de carrera). | Hay dos mecanismos para lo mismo; decidir si se confía solo en el trigger. |
| Media | `parentCommentId` no se valida contra `forumId`: se puede responder a un comentario de otro foro. | Regla de integridad a definir; requiere consulta extra. |
| Baja | `changeUsername` no valida longitud ni unicidad; violar el `UNIQUE` devuelve 500 en vez de 409. | Necesita definir reglas de username. |
| Baja | Un admin puede quitarse el rol o degradar al último admin y dejar el sistema sin administradores. | Regla de negocio; validar con producto. |
| Baja | `GET /api/blog` lista posts visibles sin filtrar `expirationDate` (los foros se limpian aparte). | Puede ser intencional; confirmar. |
| Baja | `GET /api/blog/[postId]` exige sesión, pero el listado es público. | Inconsistencia de producto; confirmar si el detalle debe ser público. |
| Baja | `registerView` hace lectura + escritura (`viewCount + 1`) sin atomicidad; un usuario autenticado puede inflar vistas. | Cambio a RPC/`increment` de Supabase; requiere tocar SQL. |
| Baja | `GET /api/forum` ya no acepta `userId`/`userEmail`: los "likes" solo se marcan si llega JWT válido. La UI sigue mandando esos query params (inofensivo). | Limpiar frontend si se quiere; no es bug funcional. |
| Baja | Subida de archivos: `fileType` lo elige el cliente → se puede firmar un upload `image/svg+xml`/`text/html`. Si el bucket se sirve público e inline, hay **XSS almacenado**. Tampoco se restringe el prefijo de la clave (se puede sobrescribir la clave de otro si se conoce). | Requiere definir convención de claves (`uploads/users/<id>/…`), allowlist de MIME y política del bucket. |
| Baja | No hay logging/auditoría de fallos de login pese a existir la tabla `AccessLog`. | Producto/observabilidad. |
| Info | `verifyToken` acepta el token del header `Bearer`, cookie y query (`extractToken`); el query string queda en logs/proxies. | No se usa en las rutas actuales; eliminar `extractToken` si no se necesita. |

---

## 4. Cómo validar los fixes

1. Ejecutar la migración (`BDshards/password_auth.sql`).
2. `npm run typecheck && npm run test`.
3. Manual:
   - Login con correo sin contraseña → 401 (antes entraba).
   - Login con contraseña incorrecta → 401 genérico.
   - Registro con contraseña < 8 → 400.
   - `GET /api/notifications?userId=<otro>` con sesión propia → devuelve solo las propias.
   - `POST /api/forum` sin JWT mandando `authorId` ajeno → 401.
   - `GET /api/files` sin sesión → 401; con sesión de usuario normal → 403.
   - `GET /api/forum` no debe incluir emails en `authorSeed`.
   - `POST /api/auth/logout` → 200 y cookie `token` eliminada.
   - `DELETE /api/blog/:id` y `DELETE /api/calendar/:id` → el registro sigue en `Blog` con `isVisible = false`.
   - `DELETE /api/comments/:id` → el registro sigue en `Comment` con `isHiddenByAuthor = true`.
   - Un foro con `expirationDate` vencido desaparece del listado pero sigue en `Blog` con `isVisible = false`.
