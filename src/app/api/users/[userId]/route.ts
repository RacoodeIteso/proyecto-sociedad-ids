import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../middlewares/database.middleware";
import { withAdministrator } from "../../route.helpers";
import { UserController } from "../../../../controllers/user.controller";

interface Context {
  params: Promise<{ userId: string }>;
}

export async function GET(request: NextRequest, context: Context) {
  const { userId } = await context.params;

  return withDatabase(
    withAdministrator((_currentRequest, db) =>
      UserController.getUserForManagement(db, userId)
    )
  )(request);
}

export async function PATCH(request: NextRequest, context: Context) {
  const { userId } = await context.params;

  return withDatabase(
    withAdministrator((currentRequest, db) =>
      UserController.changeRole(currentRequest, db, userId)
    )
  )(request);
}
