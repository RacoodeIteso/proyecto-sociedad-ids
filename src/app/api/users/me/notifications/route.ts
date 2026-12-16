import { withDatabase } from "../../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../../route.helpers";
import { UserController } from "../../../../../controllers/user.controller";

export const PATCH = withDatabase(
  withAuthenticatedUser((request, db, user) =>
    UserController.updateNotificationPreference(
      request,
      db,
      String(user.id)
    )
  )
);
