import { withDatabase } from "../../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../../route.helpers";
import { UserController } from "../../../../../controllers/user.controller";

export const PATCH = withDatabase(
  withAuthenticatedUser((request, db, user) =>
    UserController.changeUsername(request, db, String(user.id))
  )
);
