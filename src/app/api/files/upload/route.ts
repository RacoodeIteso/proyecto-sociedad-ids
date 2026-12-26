import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../route.helpers";
import { FileController } from "../../../../controllers/file.controller";

const fileController = new FileController();

export async function POST(request: NextRequest) {
  return withDatabase(
    withAuthenticatedUser((currentRequest) =>
      fileController.upload(currentRequest)
    )
  )(request);
}
