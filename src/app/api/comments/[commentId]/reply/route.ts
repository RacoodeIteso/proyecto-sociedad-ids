import { NextRequest, NextResponse } from "next/server";
import { withDatabase } from "../../../../../middlewares/database.middleware";
import { withAuthenticatedUser } from "../../../route.helpers";
import { CommentController } from "../../../../../controllers/comment.controller";

interface Context {
  params: Promise<{ commentId: string }>;
}

export async function POST(request: NextRequest, context: Context) {
  const { commentId } = await context.params;

  return withDatabase(
    withAuthenticatedUser(async (currentRequest, db, user) => {
      const body = await currentRequest.json().catch(() => null);
      const reply =
        typeof body === "object" && body !== null && "reply" in body
          ? (body as { reply: Record<string, unknown> }).reply
          : (body as Record<string, unknown> | null);

      if (!reply) {
        return NextResponse.json(
          {
            success: false,
            message: "El cuerpo debe incluir una respuesta válida.",
          },
          { status: 400 }
        );
      }

      const payload = new NextRequest(currentRequest.url, {
        method: "POST",
        headers: currentRequest.headers,
        body: JSON.stringify({
          reply: {
            ...reply,
            authorId: String(user.id),
            parentCommentId: commentId,
          },
        }),
      });

      return CommentController.addReply(payload, db);
    })
  )(request);
}
