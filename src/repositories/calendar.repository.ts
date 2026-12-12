import type { SupabaseClient } from "@supabase/supabase-js";
import type { CalendarInput } from "../types/crud.types";

export class CalendarRepository {
  static async create(
    db: SupabaseClient,
    calendar: Required<CalendarInput>
  ) {
    return db
      .from("Calendar")
      .insert(calendar)
      .select()
      .single();
  }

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

  static async findById(
    db: SupabaseClient,
    calendarId: string
  ) {
    return db
      .from("Calendar")
      .select("*")
      .eq("id", calendarId)
      .maybeSingle();
  }

  static async update(
    db: SupabaseClient,
    calendarId: string,
    changes: Partial<CalendarInput>
  ) {
    return db
      .from("Calendar")
      .update(changes)
      .eq("id", calendarId)
      .select()
      .single();
  }

  static async delete(
    db: SupabaseClient,
    calendarId: string
  ) {
    return db
      .from("Calendar")
      .delete()
      .eq("id", calendarId);
  }
}