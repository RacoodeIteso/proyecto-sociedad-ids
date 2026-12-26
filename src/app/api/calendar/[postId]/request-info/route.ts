import type { NextRequest } from "next/server";
import { withDatabase } from "../../../../../middlewares/database.middleware";
import { CalendarController } from "../../../../../controllers/calendar.controller";

interface Context {
  params: Promise<{ postId: string }>;
}

// Public: anyone can request an event's information by email.
export async function POST(request: NextRequest, context: Context) {
  const { postId } = await context.params;

  return withDatabase((currentRequest, db) =>
    CalendarController.requestEventInfo(currentRequest, db, postId)
  )(request);
}
