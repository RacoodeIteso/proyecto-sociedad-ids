import { NextResponse } from "next/server";
import {
  type AuthenticatedUser,
  isAdministratorRole,
} from "./auth.middleware";

/**
 * Allows hiding a comment to its author or to an administrator.
 */
export function authorizeCommentHide(
  authenticatedUser: AuthenticatedUser,
  commentAuthorId: string | number
): NextResponse | null {
  const isOwner =
    String(authenticatedUser.id) === String(commentAuthorId);

  if (isOwner || isAdministratorRole(authenticatedUser.role)) {
    return null;
  }

  return NextResponse.json(
    {
      error: "Forbidden",
      message:
        "Solo el autor del comentario o un administrador puede ocultarlo.",
    },
    { status: 403 }
  );
}
