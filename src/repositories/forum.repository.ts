import type { SupabaseClient } from "@supabase/supabase-js";
import { ContentType } from "../types/enums";

export class ForumRepository {
  static async findGeneralForumId(
    db: SupabaseClient,
    title: string
  ) {
    return db
      .from("Blog")
      .select("id")
      .eq("title", title)
      .maybeSingle();
  }

  /**
   * A general forum is a hidden Blog plus its Forum row.
   * The Blog is inserted first because Forum references it.
   */
  static async createGeneralForum(
    db: SupabaseClient,
    input: {
      id: string;
      title: string;
      content: string;
      now: string;
    }
  ): Promise<{ error: unknown }> {
    const blog = await db.from("Blog").insert({
      id: input.id,
      title: input.title,
      content: input.content,
      creationDate: input.now,
      isVisible: false,
      publicationType: ContentType.BLOG,
      eventStartDate: input.now,
      eventEndDate: input.now,
    });

    if (blog.error) {
      return { error: blog.error };
    }

    const forum = await db.from("Forum").insert({
      blogId: input.id,
      lastActivityDate: input.now,
    });

    return { error: forum.error };
  }

  static async updateActivity(
    db: SupabaseClient,
    blogId: string,
    lastActivityDate: string
  ) {
    return db
      .from("Forum")
      .update({ lastActivityDate })
      .eq("blogId", blogId);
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
