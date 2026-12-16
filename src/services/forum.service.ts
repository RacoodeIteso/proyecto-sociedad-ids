import type { SupabaseClient } from "@supabase/supabase-js";
import { CommentRepository } from "../repositories/comment.repository";
import { ForumRepository } from "../repositories/forum.repository";
import { LikeRepository } from "../repositories/like.repository";
import { UserRepository } from "../repositories/user.repository";
import { LikeService } from "./like.service";

const GENERAL_FORUM_TITLE = "__RACOODE_GENERAL_FORUM__";
const GENERAL_FORUM_CONTENT =
  "Foro general de la comunidad Racoode";

interface ForumCommentRecord {
  id: string | number;
  authorId: string | number;
  [key: string]: unknown;
}

interface ForumUserRecord {
  id: string | number;
  username?: string;
  name?: string;
}

export class ForumService {
  static async ensureGeneralForumId(
    db: SupabaseClient
  ): Promise<string | null> {
    const existing =
      await ForumRepository.findGeneralForumId(
        db,
        GENERAL_FORUM_TITLE
      );

    if (existing.data?.id) {
      return String(existing.data.id);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const created =
      await ForumRepository.createGeneralForum(db, {
        id,
        title: GENERAL_FORUM_TITLE,
        content: GENERAL_FORUM_CONTENT,
        now,
      });

    return created.error ? null : id;
  }

  static async listComments(
    db: SupabaseClient,
    userId?: string
  ) {
    const forumId =
      await ForumService.ensureGeneralForumId(db);

    if (!forumId) {
      return {
        forumId: null,
        data: [],
        error: new Error(
          "No se pudo inicializar el foro en la base de datos."
        ),
      };
    }

    const comments =
      await CommentRepository.findByForum(db, forumId);

    if (comments.error) {
      return {
        forumId,
        data: [],
        error: comments.error,
      };
    }

    const rawComments = (comments.data ??
      []) as ForumCommentRecord[];
    const commentIds = rawComments.map((comment) =>
      String(comment.id)
    );
    const authorIds = Array.from(
      new Set(
        rawComments
          .map((comment) => String(comment.authorId))
          .filter(Boolean)
      )
    );

    const [likes, users] = await Promise.all([
      userId && commentIds.length > 0
        ? LikeRepository.findLikedCommentIds(
            db,
            userId,
            commentIds
          )
        : Promise.resolve({ data: [] as unknown[] }),
      authorIds.length > 0
        ? UserRepository.findByIds(db, authorIds)
        : Promise.resolve({ data: [] as unknown[] }),
    ]);

    const likedIds = new Set(
      (likes.data ?? []).map((like) =>
        String(
          (like as { commentId: string | number })
            .commentId
        )
      )
    );

    const usersById = new Map(
      (users.data ?? []).map((user) => {
        const record = user as ForumUserRecord;
        return [String(record.id), record];
      })
    );

    const data = rawComments.map((comment) => {
      const author = usersById.get(
        String(comment.authorId)
      );
      const authorName =
        author?.username ||
        author?.name ||
        `Usuario_${String(comment.authorId).slice(0, 6)}`;
      const authorSeed =
        author?.username || author?.name || authorName;

      return {
        ...comment,
        authorName,
        authorSeed,
        liked: likedIds.has(String(comment.id)),
      };
    });

    return { forumId, data, error: null };
  }

  static async addComment(
    db: SupabaseClient,
    input: {
      authorId: string;
      content: string;
      forumId?: string;
      parentCommentId: string | null;
    }
  ) {
    const forumId =
      input.forumId ??
      (await ForumService.ensureGeneralForumId(db));

    if (!forumId) {
      return {
        data: null,
        error: new Error(
          "No se encontró el foro activo en la base de datos."
        ),
      };
    }

    const created = await CommentRepository.create(db, {
      id: crypto.randomUUID(),
      content: input.content,
      authorId: input.authorId,
      forumId,
      parentCommentId: input.parentCommentId,
    });

    if (!created.error) {
      await ForumRepository.updateActivity(
        db,
        forumId,
        new Date().toISOString()
      );
    }

    return created;
  }

  static async toggleCommentLike(
    db: SupabaseClient,
    userId: string,
    commentId: string
  ) {
    const existing =
      await LikeRepository.findCommentLike(
        db,
        userId,
        commentId
      );

    if (existing.error) {
      return {
        liked: false,
        error: existing.error,
        notFound: false,
      };
    }

    if (existing.data?.id) {
      const removed =
        await LikeRepository.deleteCommentLike(
          db,
          userId,
          commentId
        );

      return {
        liked: false,
        error: removed.error,
        notFound: false,
      };
    }

    const created = await LikeService.likeComment(
      db,
      userId,
      commentId
    );

    return {
      liked: true,
      error: created.error,
      notFound: created.notFound,
    };
  }

  static async cleanupExpired(db: SupabaseClient) {
    return ForumRepository.deleteExpiredForums(db);
  }
}
