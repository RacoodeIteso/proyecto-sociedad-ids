import { type NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCommentInput } from "../dtos/crud.dto";
import {
  type AuthenticatedUser,
} from "../middlewares/auth.middleware";
import { authorizeCommentHide } from "../middlewares/comment-authorization.middleware";
import { CommentService } from "../services/comment.service";
import {
  badRequest,
  databaseError,
  notFound,
  readBody,
} from "./controller.helpers";

function withAuthor(
  value: unknown,
  authorId: string
): unknown {
  return typeof value === "object" && value !== null
    ? { ...value, authorId }
    : value;
}

export class CommentController {
  static async publishComment(
    request: NextRequest,
    db: SupabaseClient,
    userId: string
  ) {
    const body = await readBody<unknown>(request);
    const rawComment =
      typeof body === "object" &&
      body !== null &&
      "comment" in body
        ? (body as { comment: unknown }).comment
        : body;
    const input = parseCommentInput(
      withAuthor(rawComment, userId)
    );
    if (!input) return badRequest("Invalid comment data.");

    const result =
      await CommentService.publishComment(db, input);
    if (result.error) {
      return databaseError(
        result.error,
        "Could not publish the comment."
      );
    }
    return NextResponse.json(
      { success: true, data: result.data },
      { status: 201 }
    );
  }

  static async hideComment(
    db: SupabaseClient,
    commentId: string,
    user: AuthenticatedUser
  ) {
    const comment = await CommentService.findById(
      db,
      commentId
    );

    if (comment.error) {
      return databaseError(
        comment.error,
        "Could not find the comment."
      );
    }
    if (!comment.data) {
      return notFound("Comment not found.");
    }

    const denied = authorizeCommentHide(
      user,
      comment.data.authorId
    );
    if (denied) return denied;

    const result = await CommentService.hideComment(
      db,
      commentId
    );
    if (result.error) {
      return databaseError(
        result.error,
        "Could not hide the comment."
      );
    }
    return NextResponse.json({
      success: true,
      data: result.data,
    });
  }

  static async displayComment(
    db: SupabaseClient,
    commentId: string
  ) {
    const result = await CommentService.displayComment(
      db,
      commentId
    );
    if (result.error) {
      return databaseError(
        result.error,
        "Could not find the comment."
      );
    }
    if (!result.data) {
      return notFound("Comment not found.");
    }
    return NextResponse.json({
      success: true,
      data: result.data,
    });
  }

  static async deleteComment(
    db: SupabaseClient,
    commentId: string
  ) {
    const result =
      await CommentService.deleteComment(db, commentId);
    if (result.error) {
      return databaseError(
        result.error,
        "Could not delete the comment."
      );
    }
    return NextResponse.json({ success: true });
  }

  static async addReply(
    request: NextRequest,
    db: SupabaseClient,
    userId: string,
    parentCommentId: string
  ) {
    const body = await readBody<unknown>(request);
    const rawReply =
      typeof body === "object" &&
      body !== null &&
      "reply" in body
        ? (body as { reply: unknown }).reply
        : body;
    const input = parseCommentInput(
      withAuthor(rawReply, userId)
    );
    if (!input) {
      return badRequest(
        "El cuerpo debe incluir una respuesta válida."
      );
    }

    const result = await CommentService.addReply(db, {
      ...input,
      parentCommentId,
    });
    if (result.error) {
      return databaseError(
        result.error,
        "Could not add the reply."
      );
    }
    return NextResponse.json(
      { success: true, data: result.data },
      { status: 201 }
    );
  }
}
