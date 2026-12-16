import { withDatabase } from "../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../route.helpers";
import { ForumController } from "../../../controllers/forum.controller";

export const GET = withDatabase((request, db) =>
  ForumController.listComments(request, db)
);

export const POST = withDatabase(
  withAuthenticatedUser((request, db, user) =>
    ForumController.addComment(
      request,
      db,
      String(user.id)
    )
  )
);

export const PATCH = withDatabase(
  withAuthenticatedUser((request, db, user) =>
    ForumController.toggleCommentLike(
      request,
      db,
      String(user.id)
    )
  )
);
