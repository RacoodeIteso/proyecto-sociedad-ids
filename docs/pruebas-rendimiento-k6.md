# Pruebas de rendimiento k6 — qué falta

- **Fecha:** 2026-12-23 · **Estado:** propuesta, sin cambios en scripts ni workflows.
- **Hoy:** `smoke.js` pega a `/` y `/landingpage` (2 VUs, 30 s); `load.js` solo a `/` (10→20 VUs). Corren sin DB porque el CI local usa credenciales placeholder. Ninguna prueba toca los módulos con datos ni sesiones.

## 1. Pruebas que agregar

Todas las de esta tabla requieren **staging** con Supabase/R2 de prueba y datos sembrados (un entorno vacío o producción no sirve).

| Prueba | Qué mide | Flujos |
| --- | --- | --- |
| Públicos con DB | Listados sin sesión | `GET /api/blog`, `/api/calendar`, `/api/forum`; páginas `/blog`, `/forum`, `/calendar` |
| `auth-smoke.js` | Que el pool de sesiones y el flujo autenticado funcionan (1–2 VUs, 30–60 s) | `GET /api/users/me`, `/api/notifications`, `/api/users/me/likes`, `/api/forum` con token, detalle de post/comentario |
| `auth-load.js` | Carga sostenida realista (0→10→20→50 VUs, think time 1–3 s) | Mezcla de lecturas anteriores + escrituras livianas |
| `breakpoint.js` | Cuántas sesiones/VUs aguanta antes de degradarse | Escalones 10→25→50→100→200→400 VUs (calibrar) o `ramping-arrival-rate`, con `abortOnFail` |
| `soak.js` | Estabilidad y fugas (30–60 min) | Misma mezcla al 100 % de la capacidad encontrada |
| `login.js` | Capacidad del login aislada (scrypt + DB es CPU-bound) | Solo `POST /api/auth/login`, usuarios únicos |

Escrituras livianas permitidas en staging, con limpieza y datos únicos por iteración:

- `POST /api/forum` (`{ content, forumId?, parentCommentId? }`), `POST /api/comments/:id/reply`, `POST /api/comments` (`{ comment: { content, forumId } }`).
- Like/unlike en blog y comentarios (alternar evita 409 por duplicado): `POST`/`DELETE /api/blog/:postId/like`, `POST`/`DELETE /api/comments/:commentId/like`.
- `POST /api/blog/:postId/view` (incrementa contador).

Excluir del flujo masivo: `request-info` (envía correo real), archivos/R2 (costos), `register` (escribe usuarios), CRUD de administrador y notificaciones admin. Los endpoints públicos necesitan al menos un post/comentario visible.

## 2. Cómo obtener JWT y sesiones

El JWT actual es HS256 propio, firmado con `SECRET`, dura 24 h y viaja en cookie `httpOnly` o como `Authorization: Bearer <jwt>`. La API lo valida sin consultar sesión en base.

**Recomendado — login real en `setup()` con pool de usuarios:**

1. Sembrar N usuarios de prueba en staging (`N` ≥ VUs máximos), con `passwordHash` en formato `scrypt$salt$hash` (mismo esquema de `src/utils/password.ts`; los usuarios demo usan `Password123!`).
2. En `setup()`, hacer login de cada usuario con `POST /api/auth/login` y guardar el token (`res.cookies.token[0].value`). Usar `http.batch` y `setupTimeout` amplio si el pool es grande.
3. Devolver el array de tokens; cada VU usa uno distinto: `tokens[(__VU - 1) % tokens.length]` y lo envía en `Authorization: Bearer`.
4. Para escrituras, un usuario por VU y contenido único con `__VU`/`__ITER`.

Ventaja: token real y sin exponer `SECRET`. Si el pool es menor que los VUs, se reutilizan sesiones: válido porque el JWT es stateless, pero se miden VUs concurrentes, no usuarios distintos.

**Alternativa — acuñar JWT sin login (solo staging):** firmar tokens HS256 con `SECRET` y payload `{ id, email, name, role, iss: "racoode-api", exp }`, con `id` de usuarios sembrados reales. Se puede hacer en `setup()` con `k6/crypto` o con un script Node previo usando `jsonwebtoken`. Aísla la carga de módulos del costo de login; nunca commitear tokens ni `SECRET`.

**No recomendado como única opción:** reutilizar un solo token para todos los VUs. Sirve para leer (`users/me`, notificaciones, listados), pero no representa N sesiones y ensucia escrituras (likes repetidos, mismo autor).

## 3. Cómo saber cuántas sesiones aguanta

Capacidad = máximo nivel sostenido que cumple a la vez: errores < 2 % (0 % de 5xx/429), p95 < 1.5 s, p99 < 2.5 s y checks de negocio > 99 %. Reportar **VUs concurrentes + tokens distintos + RPS + cuello de botella**, no un número suelto.

1. Calentar 1–2 min y correr `auth-smoke.js` con 1 VU.
2. Subir por escalones de 2–3 min con `breakpoint.js`; cortar automáticamente si error > 5 % o p95 > 2.5 s (`abortOnFail`). Usar tags por flujo para ver qué endpoint se degrada.
3. Confirmar con `auth-load.js` 10–15 min al nivel encontrado; si falla, bajar un escalón. Luego `soak.js`.
4. Repetir 2 veces: la variación indica ruido de red/DB.

Los escalones son una hipótesis; la capacidad real depende del plan de Supabase, hosting, región y tamaño del dataset. Comparar `http_req_waiting` (servidor) vs `http_req_duration` (total) y contrastar `/` contra `/api/blog` para distinguir app/DB de red. El login saturado suele ser CPU de `scryptSync`; los listados, Supabase.

## 4. Entorno y CI

- Solo staging; nunca producción para escrituras/capacidad. Resetear datos entre corridas; R2/Resend apagados o mockeados.
- Mantener `smoke.js` y `load.js` para el CI local sin DB.
- Pruebas autenticadas por `workflow_dispatch`, schedule/nightly o manual; no en PRs de forks. Credenciales por secretos; tokens y `SECRET` nunca en logs, artefactos ni comentarios de PR.
- Agregar filas por flujo en el resumen y scripts `perf:*` en `package.json` al implementarlo.

## 5. Riesgos

Datos sucios (likes únicos, comentarios acumulados), costos externos (R2/Resend), ausencia de rate limiting en la app, tokens expirados si se reutiliza el pool entre días, y falsos positivos si solo se valida status 200 sin revisar `success`/datos esperados.
