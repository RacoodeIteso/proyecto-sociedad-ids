import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../../route.helpers";
import { CommentController } from "../../../../../controllers/comment.controller";

interface Context {
  params: Promise<{ commentId: string }>;
}

export async function POST(
  request: NextRequest,
  context: Context
) {
  const { commentId } = await context.params;

  return withDatabase(
    withAuthenticatedUser((currentRequest, db, user) =>
      CommentController.addReply(
        currentRequest,
        db,
        String(user.id),
        commentId
      )
    )
  )(request);
}
