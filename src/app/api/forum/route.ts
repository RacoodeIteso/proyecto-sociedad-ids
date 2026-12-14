import { type NextRequest, NextResponse } from "next/server";
import { withDatabase } from "../../../middlewares/database.middleware";
import { authenticateRequest } from "../../../middlewares/auth.middleware";
import { CommentRepository } from "../../../repositories/comment.repository";

const GENERAL_FORUM_TITLE = "__RACOODE_GENERAL_FORUM__";

type DbClient = Parameters<typeof CommentRepository.findByForum>[0];

interface ForumCommentRecord {
  id: string | number;
  authorId: string | number;
  isHiddenByAuthor?: boolean;
  [key: string]: unknown;
}

async function ensureGeneralForumId(db: DbClient): Promise<string | null> {
  const { data: existingForum } = await db
    .from("Blog")
    .select("id")
    .eq("title", GENERAL_FORUM_TITLE)
    .maybeSingle();

  if (existingForum?.id) {
    return String(existingForum.id);
  }

  const blogId = crypto.randomUUID();
  const now = new Date().toISOString();

  const { error: blogErr } = await db.from("Blog").insert({
    id: blogId,
    title: GENERAL_FORUM_TITLE,
    content: "Foro general de la comunidad Racoode",
    creationDate: now,
    isVisible: false,
    publicationType: "BLOG",
    eventStartDate: now,
    eventEndDate: now,
  });

  if (blogErr) return null;

  const { error: forumErr } = await db.from("Forum").insert({
    blogId,
    lastActivityDate: now,
  });

  if (forumErr) return null;

  return blogId;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy function, split it before adding features
async function resolveAuthenticatedUserId(
  request: NextRequest,
  db: DbClient
): Promise<{ userId: string } | { error: string; status: number }> {
  // 1. JWT propio del backend
  const localAuth = authenticateRequest(request);
  if (localAuth.authenticated && localAuth.user?.id) {
    return { userId: String(localAuth.user.id) };
  }

  // 2. Token de sesión de Supabase Auth
  const authHeader = request.headers.get("authorization");
  const rawToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : request.cookies.get("token")?.value || null;

  if (rawToken && rawToken !== "undefined" && rawToken !== "null") {
    const { data: supaAuth, error: supaErr } = await db.auth.getUser(rawToken);
    if (!supaErr && supaAuth?.user) {
      const supaUser = supaAuth.user;

      const { data: dbUserById } = await db
        .from("User")
        .select("id")
        .eq("id", supaUser.id)
        .maybeSingle();

      if (dbUserById?.id) {
        return { userId: String(dbUserById.id) };
      }

      if (supaUser.email) {
        const { data: dbUserByEmail } = await db
          .from("User")
          .select("id")
          .eq("email", supaUser.email)
          .maybeSingle();

        if (dbUserByEmail?.id) {
          return { userId: String(dbUserByEmail.id) };
        }
      }
    }
  }

  return {
    error: "Debes iniciar sesión con una cuenta válida para realizar esta acción.",
    status: 401,
  };
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy function, split it before adding features
export const GET = withDatabase(async (request: NextRequest, db) => {
  const forumId = await ensureGeneralForumId(db);
  if (!forumId) {
    return NextResponse.json(
      {
        success: false,
        error: "No se pudo inicializar el foro en la base de datos.",
      },
      { status: 500 }
    );
  }

  const commentsResult = await CommentRepository.findByForum(db, forumId);
  if (commentsResult.error) {
    return NextResponse.json(
      { success: false, error: commentsResult.error.message },
      { status: 500 }
    );
  }

  const rawComments = ((commentsResult.data || []) as ForumCommentRecord[]).filter(
    (c) => !c.isHiddenByAuthor
  );

  // Resolver usuario actual para traer sus likes reales desde la tabla Like
  const authResult = await resolveAuthenticatedUserId(request, db);

  const likedCommentIds = new Set<string>();
  if (!("error" in authResult) && rawComments.length > 0) {
    const commentIds = rawComments.map((c) => String(c.id));
    const { data: userLikes } = await db
      .from("Like")
      .select("commentId")
      .eq("userId", authResult.userId)
      .in("commentId", commentIds);

    if (Array.isArray(userLikes)) {
      for (const row of userLikes) {
        if (row?.commentId) likedCommentIds.add(String(row.commentId));
      }
    }
  }

  const authorIds = Array.from(
    new Set(rawComments.map((c) => String(c.authorId)).filter(Boolean))
  );

  const usersMap = new Map<
    string,
    { username?: string; name?: string }
  >();

  if (authorIds.length > 0) {
    const { data: users } = await db
      .from("User")
      .select("id, username, name")
      .in("id", authorIds);

    if (Array.isArray(users)) {
      for (const u of users) {
        usersMap.set(String(u.id), u);
      }
    }
  }

  const enriched = rawComments.map((c) => {
    const author = usersMap.get(String(c.authorId));
    const authorName =
      author?.username ||
      author?.name ||
      `Usuario_${String(c.authorId).slice(0, 6)}`;

    const authorSeed = author?.username || author?.name || authorName;

    return {
      ...c,
      authorName,
      authorSeed,
      liked: likedCommentIds.has(String(c.id)),
    };
  });

  return NextResponse.json({
    success: true,
    forumId,
    data: enriched,
  });
});

export const POST = withDatabase(async (request: NextRequest, db) => {
  const body = await request.json().catch(() => null);

  const authResult = await resolveAuthenticatedUserId(request, db);
  if ("error" in authResult) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status }
    );
  }

  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const parentCommentId =
    typeof body?.parentCommentId === "string" && body.parentCommentId.trim()
      ? body.parentCommentId.trim()
      : null;

  if (!content || content.length > 250) {
    return NextResponse.json(
      {
        success: false,
        error: "El comentario debe tener entre 1 y 250 caracteres.",
      },
      { status: 400 }
    );
  }

  const forumId =
    typeof body?.forumId === "string" && body.forumId.trim()
      ? body.forumId.trim()
      : await ensureGeneralForumId(db);

  if (!forumId) {
    return NextResponse.json(
      {
        success: false,
        error: "No se encontró el foro activo en la base de datos.",
      },
      { status: 500 }
    );
  }

  const created = await CommentRepository.create(db, {
    id: crypto.randomUUID(),
    content,
    authorId: authResult.userId,
    forumId,
    parentCommentId,
  });

  if (created.error) {
    return NextResponse.json(
      { success: false, error: created.error.message },
      { status: 500 }
    );
  }

  await db
    .from("Forum")
    .update({ lastActivityDate: new Date().toISOString() })
    .eq("blogId", forumId);

  return NextResponse.json(
    { success: true, data: created.data },
    { status: 201 }
  );
});

export const PATCH = withDatabase(async (request: NextRequest, db) => {
  const body = await request.json().catch(() => null);

  const authResult = await resolveAuthenticatedUserId(request, db);
  if ("error" in authResult) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status }
    );
  }

  const commentId =
    typeof body?.commentId === "string" ? body.commentId.trim() : "";

  if (!commentId) {
    return NextResponse.json(
      { success: false, error: "commentId es requerido." },
      { status: 400 }
    );
  }

  // Verificar si ya existe un registro en la tabla Like para este usuario y comentario
  const { data: existingLike } = await db
    .from("Like")
    .select("id")
    .eq("userId", authResult.userId)
    .eq("commentId", commentId)
    .maybeSingle();

  let liked = false;

  if (existingLike?.id) {
    const { error: deleteErr } = await db
      .from("Like")
      .delete()
      .eq("id", existingLike.id);

    if (deleteErr) {
      return NextResponse.json(
        { success: false, error: deleteErr.message },
        { status: 500 }
      );
    }
    liked = false;
  } else {
    const { error: insertErr } = await db.from("Like").insert({
      id: crypto.randomUUID(),
      userId: authResult.userId,
      blogId: null,
      commentId,
    });

    if (insertErr) {
      return NextResponse.json(
        { success: false, error: insertErr.message },
        { status: 500 }
      );
    }
    liked = true;
  }

  // Sincronizar Comment.likeCount con el conteo real de filas en Like
  const { count } = await db
    .from("Like")
    .select("id", { count: "exact", head: true })
    .eq("commentId", commentId);

  const likeCount = count ?? 0;

  await db
    .from("Comment")
    .update({ likeCount })
    .eq("id", commentId);

  return NextResponse.json({
    success: true,
    liked,
    likeCount,
  });
});