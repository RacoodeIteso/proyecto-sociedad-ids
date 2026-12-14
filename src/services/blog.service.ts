import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BlogInput,
  BlogUpdateInput,
} from "../types/crud.types";
import { ContentType } from "../types/enums";
import {
  BlogRepository,
  type BlogRepositoryPort,
} from "../repositories/blog.repository";
import { CalendarRepository } from "../repositories/calendar.repository";
import { MAX_IMAGES_PER_PUBLICATION } from "../middlewares/media.middleware";

export class BlogService {
  static repository: BlogRepositoryPort = BlogRepository;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy function, split it before adding features
  static async publishPost(
    db: SupabaseClient,
    input: BlogInput
  ) {
    if (
      !input.title?.trim() ||
      !input.content?.trim()
    ) {
      throw new Error(
        "Title and content are required."
      );
    }

    if (
      (input.imageUrls?.length ?? 0) >
      MAX_IMAGES_PER_PUBLICATION
    ) {
      throw new Error(
        `A publication can contain at most ${MAX_IMAGES_PER_PUBLICATION} images.`
      );
    }

    let expirationDate = input.expirationDate ?? null;

    // Forum publications live until the end of the semester they were created in.
    if (
      input.publicationType === ContentType.FORUM &&
      !expirationDate
    ) {
      const calendar = await CalendarRepository.findActive(db);
      expirationDate =
        calendar.data?.semesterEndDate ?? null;
    }

    return BlogService.repository.create(db, {
      id: input.id ?? crypto.randomUUID(),
      title: input.title.trim(),
      content: input.content.trim(),
      creationDate:
        input.creationDate ??
        new Date().toISOString(),
      expirationDate,
      isVisible: input.isVisible ?? true,
      viewCount: 0,
      likeCount: 0,
      publicationType: input.publicationType,
      eventStartDate: input.eventStartDate,
      eventEndDate: input.eventEndDate,
      location: input.location ?? null,
      registrationUrl:
        input.registrationUrl ?? null,
      imageUrls: input.imageUrls ?? [],
      calendarId: input.calendarId ?? null,
      administratorId:
        input.administratorId ?? null,
    });
  }

  static async editPost(
    db: SupabaseClient,
    blogId: string,
    changes: BlogUpdateInput
  ) {
    if (
      changes.title !== undefined &&
      !changes.title.trim()
    ) {
      throw new Error("Title cannot be empty.");
    }

    if (
      changes.content !== undefined &&
      !changes.content.trim()
    ) {
      throw new Error("Content cannot be empty.");
    }

    if (
      (changes.imageUrls?.length ?? 0) >
      MAX_IMAGES_PER_PUBLICATION
    ) {
      throw new Error(
        `A publication can contain at most ${MAX_IMAGES_PER_PUBLICATION} images.`
      );
    }

    return BlogService.repository.update(db, blogId, {
      ...changes,
      title: changes.title?.trim(),
      content: changes.content?.trim(),
    });
  }

  static async displayPost(
    db: SupabaseClient,
    blogId: string
  ) {
    return BlogService.repository.findById(
      db,
      blogId,
      true
    );
  }

  static async displayEvents(
    db: SupabaseClient
  ) {
    return BlogService.repository.findVisible(
      db,
      ContentType.EVENT
    );
  }

  static async hidePost(
    db: SupabaseClient,
    blogId: string
  ) {
    return BlogService.repository.setVisibility(
      db,
      blogId,
      false
    );
  }

  static async publish(
    db: SupabaseClient,
    blogId: string
  ) {
    return BlogService.repository.setVisibility(
      db,
      blogId,
      true
    );
  }

  static async deletePost(
    db: SupabaseClient,
    blogId: string
  ) {
    // Soft delete: content is hidden, never removed from the database.
    return BlogService.repository.setVisibility(db, blogId, false);
  }

    static async registerView(
    db: SupabaseClient,
    blogId: string
  ) {
    const result =
      await BlogService.repository.findById(db, blogId);

    if (result.error || !result.data) {
      return result;
    }

    return BlogService.repository.updateViewCount(
      db,
      blogId,
      result.data.viewCount + 1
    );
  }

   static async listVisiblePosts(db: SupabaseClient) {
    return BlogService.repository.findVisible(db);
  }
}