import { withDatabase } from "../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../route.helpers";
import { UserController } from "../../../../controllers/user.controller";

export const GET = withDatabase(
  withAuthenticatedUser((_request, db, user) =>
    UserController.getProfile(db, String(user.id))
  )
);
