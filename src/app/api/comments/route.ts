import { withDatabase } from "../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../route.helpers";
import { CommentController } from "../../../controllers/comment.controller";

export const POST = withDatabase(
  withAuthenticatedUser((request, db, user) =>
    CommentController.publishComment(
      request,
      db,
      String(user.id)
    )
  )
);
