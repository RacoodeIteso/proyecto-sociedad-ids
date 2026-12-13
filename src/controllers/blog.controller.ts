import { type NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBlogInput } from "../dtos/crud.dto";
import { BlogService } from "../services/blog.service";
import { ForumService } from "../services/forum.service";
import { NotificationService } from "../services/notification.service";
import { MAX_IMAGES_PER_PUBLICATION } from "../middlewares/media.middleware";
import {
  badRequest,
  databaseError,
  notFound,
  readBody,
} from "./controller.helpers";

export class BlogController {
  static async publishPost(request: NextRequest, db: SupabaseClient) {
    const body = await readBody<unknown>(request);
    const input = parseBlogInput(
      typeof body === "object" && body !== null && "blogData" in body
        ? (body as { blogData: unknown }).blogData
        : body
    );
    if (!input) return badRequest("Invalid blog data.");
    if ((input.imageUrls?.length ?? 0) > MAX_IMAGES_PER_PUBLICATION)
      return badRequest(`Máximo ${MAX_IMAGES_PER_PUBLICATION} imágenes por publicación.`);

    const result = await BlogService.publishPost(db, input);
    if (result.error) return databaseError(result.error, "Could not publish the post.");

    // Best effort: notify subscribed users about the new publication.
    // ast-grep-ignore: no-empty-catch
    try {
      await NotificationService.notifyNewPublication(db, result.data);
    } catch {
      // Publishing must not fail because notifications failed.
    }

    return NextResponse.json({ success: true, data: result.data }, { status: 201 });
  }

  static async editPost(
    request: NextRequest,
    db: SupabaseClient,
    postId: string
  ) {
    const body = await readBody<unknown>(request);
    const input = parseBlogInput(body);
    if (!input) return badRequest("Invalid blog data.");
    if ((input.imageUrls?.length ?? 0) > MAX_IMAGES_PER_PUBLICATION)
      return badRequest(`Máximo ${MAX_IMAGES_PER_PUBLICATION} imágenes por publicación.`);

    const result = await BlogService.editPost(db, postId, input);
    if (result.error) return databaseError(result.error, "Could not edit the post.");
    if (!result.data) return notFound("Post not found.");
    return NextResponse.json({ success: true, data: result.data });
  }

  static async displayPost(
    _request: NextRequest,
    db: SupabaseClient,
    postId: string
  ) {
    const result = await BlogService.displayPost(db, postId);
    if (result.error) return databaseError(result.error, "Could not find the post.");
    if (!result.data) return notFound("Post not found.");
    return NextResponse.json({ success: true, data: result.data });
  }

  static async deletePost(
    _request: NextRequest,
    db: SupabaseClient,
    postId: string
  ) {
    const result = await BlogService.deletePost(db, postId);
    if (result.error) return databaseError(result.error, "Could not delete the post.");
    return NextResponse.json({ success: true });
  }

  static async hidePost(
    _request: NextRequest,
    db: SupabaseClient,
    postId: string
  ) {
    const result = await BlogService.hidePost(db, postId);
    if (result.error) return databaseError(result.error, "Could not hide the post.");
    if (!result.data) return notFound("Post not found.");
    return NextResponse.json({ success: true, data: result.data });
  }

  static async registerView(
    _request: NextRequest,
    db: SupabaseClient,
    postId: string
  ) {
    const result = await BlogService.registerView(db, postId);
    if (result.error) return databaseError(result.error, "Could not register the view.");
    if (!result.data) return notFound("Post not found.");
    return NextResponse.json({ success: true, data: result.data });
  }

  static async listPosts(_request: NextRequest, db: SupabaseClient) {
    // Best effort: forum posts expire at the end of their semester.
    // ast-grep-ignore: no-empty-catch
    try {
      await ForumService.cleanupExpired(db);
    } catch {
      // Listing must not fail because cleanup failed.
    }

    const result = await BlogService.listVisiblePosts(db);
    if (result.error) return databaseError(result.error, "Could not fetch blog posts.");
    return NextResponse.json({ success: true, data: result.data ?? [] });
  }
}
