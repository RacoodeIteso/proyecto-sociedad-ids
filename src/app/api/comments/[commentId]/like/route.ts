import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../../route.helpers";
import { LikeController } from "../../../../../controllers/like.controller";

interface Context {
  params: Promise<{ commentId: string }>;
}

export async function POST(request: NextRequest, context: Context) {
  const { commentId } = await context.params;

  return withDatabase(
    withAuthenticatedUser((_currentRequest, db, user) =>
      LikeController.likeComment(db, String(user.id), commentId)
    )
  )(request);
}

export async function DELETE(request: NextRequest, context: Context) {
  const { commentId } = await context.params;

  return withDatabase(
    withAuthenticatedUser((_currentRequest, db, user) =>
      LikeController.unlikeComment(db, String(user.id), commentId)
    )
  )(request);
}
