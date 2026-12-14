import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../middlewares/database.middleware";
import {
  withAdministrator,
  withAuthenticatedUser,
} from "../../route.helpers";
import { CommentController } from "../../../../controllers/comment.controller";

interface Context {
  params: Promise<{ commentId: string }>;
}

export async function GET(
  request: NextRequest,
  context: Context
) {
  const { commentId } = await context.params;

  return withDatabase(
    withAuthenticatedUser((_currentRequest, db) =>
      CommentController.displayComment(db, commentId)
    )
  )(request);
}

export async function DELETE(
  request: NextRequest,
  context: Context
) {
  const { commentId } = await context.params;

  return withDatabase(
    withAdministrator((_currentRequest, db) =>
      CommentController.deleteComment(db, commentId)
    )
  )(request);
}
