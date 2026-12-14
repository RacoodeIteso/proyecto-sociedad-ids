import type { SupabaseClient } from "@supabase/supabase-js";
export class CalendarRepository {
  static async findActive(
    db: SupabaseClient,
    today: string = new Date()
      .toISOString()
      .slice(0, 10)
  ) {
    return db
      .from("Calendar")
      .select("*")
      .lte("semesterStartDate", today)
      .gte("semesterEndDate", today)
      .order("semesterEndDate", {
        ascending: true,
      })
      .limit(1)
      .maybeSingle();
  }
}
