import type { SupabaseClient } from "@supabase/supabase-js";
import type { ForumInput } from "../types/crud.types";
import { ContentType } from "../types/enums";

export class ForumRepository {
  static async create(
    db: SupabaseClient,
    forum: Required<ForumInput>
  ) {
    return db
      .from("Forum")
      .insert({
        blogId: forum.blogId,
        lastActivityDate:
          forum.lastActivityDate ?? null,
      })
      .select()
      .single();
  }

  static async findByBlogId(
    db: SupabaseClient,
    blogId: string
  ) {
    return db
      .from("Forum")
      .select("*")
      .eq("blogId", blogId)
      .maybeSingle();
  }

  static async updateActivity(
    db: SupabaseClient,
    blogId: string,
    lastActivityDate: string
  ) {
    return db
      .from("Forum")
      .update({ lastActivityDate })
      .eq("blogId", blogId)
      .select()
      .single();
  }

  static async delete(
    db: SupabaseClient,
    blogId: string
  ) {
    // Soft delete: the forum's publication is hidden, not removed.
    return db
      .from("Blog")
      .update({ isVisible: false })
      .eq("id", blogId)
      .select()
      .single();
  }

  static async deleteExpiredForums(
    db: SupabaseClient,
    today: string = new Date()
      .toISOString()
      .slice(0, 10)
  ) {
    // Soft delete: expired forums are hidden instead of deleted.
    return db
      .from("Blog")
      .update({ isVisible: false })
      .eq("publicationType", ContentType.FORUM)
      .not("expirationDate", "is", null)
      .lte("expirationDate", today)
      .select("id");
  }
}