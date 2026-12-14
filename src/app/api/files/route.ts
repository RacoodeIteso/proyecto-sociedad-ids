import type { NextRequest } from "next/server";
import { withDatabase } from "../../../middlewares/database.middleware";
import {
  withAdministrator,
  withAuthenticatedUser,
} from "../route.helpers";
import { FileController } from "../../../controllers/file.controller";

const fileController = new FileController();

export async function GET(request: NextRequest) {
  return withDatabase(
    withAdministrator((currentRequest) =>
      fileController.listFiles(currentRequest)
    )
  )(request);
}

export async function POST(request: NextRequest) {
  return withDatabase(
    withAuthenticatedUser((currentRequest) =>
      fileController.download(currentRequest)
    )
  )(request);
}

export async function DELETE(request: NextRequest) {
  return withDatabase(
    withAdministrator((currentRequest) =>
      fileController.deleteFile(currentRequest)
    )
  )(request);
}
