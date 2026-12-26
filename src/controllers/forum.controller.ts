import { type NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticateRequest } from "../middlewares/auth.middleware";
import { ForumService } from "../services/forum.service";
import {
  badRequest,
  databaseError,
  notFound,
  readBody,
} from "./controller.helpers";

interface CommentBody {
  content?: unknown;
  forumId?: unknown;
  parentCommentId?: unknown;
  commentId?: unknown;
}

export class ForumController {
  static async listComments(
    request: NextRequest,
    db: SupabaseClient
  ) {
    const auth = authenticateRequest(request);
    const userId = auth.authenticated
      ? String(auth.user.id)
      : undefined;

    const result = await ForumService.listComments(
      db,
      userId
    );

    if (result.error) {
      return databaseError(
        result.error,
        "No se pudieron cargar los comentarios."
      );
    }

    return NextResponse.json({
      success: true,
      forumId: result.forumId,
      data: result.data,
    });
  }

  static async addComment(
    request: NextRequest,
    db: SupabaseClient,
    userId: string
  ) {
    const body = await readBody<CommentBody>(request);
    const content =
      typeof body?.content === "string"
        ? body.content.trim()
        : "";

    if (!content || content.length > 250) {
      return badRequest(
        "El comentario debe tener entre 1 y 250 caracteres."
      );
    }

    const forumId =
      typeof body?.forumId === "string" &&
      body.forumId.trim()
        ? body.forumId.trim()
        : undefined;
    const parentCommentId =
      typeof body?.parentCommentId === "string" &&
      body.parentCommentId.trim()
        ? body.parentCommentId.trim()
        : null;

    const result = await ForumService.addComment(db, {
      authorId: userId,
      content,
      forumId,
      parentCommentId,
    });

    if (result.error) {
      return databaseError(
        result.error,
        "No se pudo guardar el comentario."
      );
    }

    return NextResponse.json(
      { success: true, data: result.data },
      { status: 201 }
    );
  }

  static async toggleCommentLike(
    request: NextRequest,
    db: SupabaseClient,
    userId: string
  ) {
    const body = await readBody<CommentBody>(request);
    const commentId =
      typeof body?.commentId === "string"
        ? body.commentId.trim()
        : "";

    if (!commentId) {
      return badRequest("commentId es requerido.");
    }

    const result = await ForumService.toggleCommentLike(
      db,
      userId,
      commentId
    );

    if (result.notFound) {
      return notFound("Comment not found.");
    }

    if (result.error) {
      return databaseError(
        result.error,
        "No se pudo guardar el like."
      );
    }

    return NextResponse.json({
      success: true,
      liked: result.liked,
    });
  }
}
