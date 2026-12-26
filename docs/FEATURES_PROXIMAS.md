# Features próximas

- **Fecha:** 2026-12-23 · **Estado:** ideas/deuda de producto, sin implementar.
- Ver también `docs/BUGS_PENDIENTES.md` y `docs/pruebas-rendimiento-k6.md`.

## Autenticación desacoplada y posible Microsoft Auth institucional

### Estado actual (verificado en código)

- **Auth propia, no Supabase Auth.** Login/registro (`src/app/api/auth/*`) verifican contraseña con scrypt (`src/utils/password.ts`), emiten un JWT HS256 firmado con `SECRET` (`src/utils/jwt_generator.ts`, 24 h) y lo ponen en cookie `httpOnly` `token`.
- **Supabase se usa solo como base de datos** (cliente con publishable key en `src/factories/database.factory.ts`). No hay `signInWith...`, sesiones de Supabase ni middleware de Supabase.
- **Validación centralizada a medias.** `src/middlewares/auth.middleware.ts` valida el JWT (cookie o `Authorization: Bearer`) y expone `authenticateRequest` / `requireAdministrator`; las rutas la consumen vía `withAuthenticatedUser` / `withAdministrator` en `src/app/api/route.helpers.ts`. Pero login y registro llaman directamente a `generateJWT`, y `verifyToken` es específico de JWT.
- **Sin SSO implementado.** `User.externalAuthProvider` existe y el seed trae `google`/`github`, pero ningún flujo OAuth/Microsoft lo usa; login/register escriben `local`. Esas cuentas demo no pueden iniciar sesión hasta asignarles contraseña o cablear el proveedor.
- **Rol en el token.** El JWT lleva `role` (`REGULAR_USER`/`ADMINISTRATOR`) y no se revisa contra la base en cada request; no hay refresh ni revocación (logout solo borra la cookie).

### Problema

La app está acoplada a "email + contraseña local → JWT propio". Si se migra a **Microsoft Entra ID (MicrosoftAuth)** para admitir solo cuentas institucionales, o a Supabase Auth, habría que tocar login, middleware, guards, frontend y pruebas a la vez. Tampoco existe regla de dominio/tenant permitido ni mapeo de grupos/claims a roles.

### Propuesta

1. **Una sola interfaz de autenticación** (por ejemplo `AuthProvider`: obtener usuario autenticado de un request, iniciar sesión/callback, cerrar sesión/revocar). `auth.middleware.ts` y `route.helpers.ts` quedan como fachada; las rutas no saben si detrás hay JWT local, Supabase Auth o Microsoft.
2. **Adaptador local actual** como implementación inicial que conserve el comportamiento y los tests existentes.
3. **Adaptador Microsoft Entra ID** (OIDC): restringir tenant o dominio institucional, mapear claims/grupos a `UserType`, aprovisionar/actualizar el usuario en `User` y enlazar la identidad externa (`externalAuthProvider`, id/email).
4. **Sesión única**: cookie `httpOnly` gestionada en un solo lugar; decidir expiración, refresh y revocación según el proveedor.
5. **Frontend**: hoy guarda `currentUser` en `localStorage` para UI (sin token); adaptarlo al flujo OAuth si cambia el login. El token nunca va en `localStorage`.

### Decisiones pendientes de producto

- ¿Microsoft Entra ID, Supabase Auth o mantener JWT local? ¿Se conserva login local para desarrollo/admin o se elimina?
- ¿Qué dominio/tenant se permite exactamente (solo `@iteso.mx` u otros)?
- ¿Cómo se asignan roles: grupos de Entra ID, lista de administradores o criterio manual?
- ¿Qué pasa con usuarios existentes y cuentas seed `google`/`github`: migración, vinculación por correo o bloqueo?
- ¿Hace falta refresh/revocación o basta expiración corta?
- ¿Habrá tenant/app de prueba de Microsoft para desarrollo y CI?

### Impacto en pruebas al implementarlo

Actualizar `tests/unit/jwt_generator.test.ts`, `password.test.ts`, propiedad de JWT, flujos k6 de login (`docs/pruebas-rendimiento-k6.md`) y cualquier E2E de login/registro.
