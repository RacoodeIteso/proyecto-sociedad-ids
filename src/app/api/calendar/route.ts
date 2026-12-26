import type { NextRequest } from "next/server";
import { withDatabase } from "../../../middlewares/database.middleware";
import { withAdministrator } from "../route.helpers";
import { CalendarController } from "../../../controllers/calendar.controller";

// Published events are public.
export const GET = withDatabase((request: NextRequest, db) =>
  CalendarController.displayEvents(request, db)
);

export const POST = withDatabase(
  withAdministrator((request: NextRequest, db) =>
    CalendarController.registerEvent(request, db)
  )
);
