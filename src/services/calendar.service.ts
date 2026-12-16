import type { SupabaseClient } from "@supabase/supabase-js";
import { BlogService } from "./blog.service";

export class CalendarService {
  static async displayEvents(db: SupabaseClient) {
    return BlogService.displayEvents(db);
  }
}
