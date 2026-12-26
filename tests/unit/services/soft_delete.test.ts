import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BlogRepository,
  type BlogRepositoryPort,
} from "../../../src/repositories/blog.repository";
import { CommentRepository } from "../../../src/repositories/comment.repository";
import { ForumRepository } from "../../../src/repositories/forum.repository";
import { BlogService } from "../../../src/services/blog.service";
import { CommentService } from "../../../src/services/comment.service";

const db = {} as SupabaseClient;

function recordingDb() {
  const calls: Array<[string, unknown?]> = [];
  const result = { data: [], error: null };
  const builder: Record<string, unknown> = {};

  for (const method of ["from", "update", "delete", "eq", "not", "lte"]) {
    builder[method] = (argument?: unknown) => {
      calls.push([method, argument]);
      return builder;
    };
  }

  builder.select = (argument?: unknown) => {
    calls.push(["select", argument]);
    return Promise.resolve(result);
  };

  return { builder, calls };
}

describe("soft delete", () => {
  const originalRepository = BlogService.repository;

  afterEach(() => {
    BlogService.repository = originalRepository;
    vi.restoreAllMocks();
  });

  it("hides a blog instead of deleting it", async () => {
    const setVisibility = vi
      .fn()
      .mockResolvedValue({ data: null, error: null });
    BlogService.repository = {
      ...originalRepository,
      setVisibility,
    } as BlogRepositoryPort;

    await BlogService.deletePost(db, "blog-1");

    expect(setVisibility).toHaveBeenCalledWith(db, "blog-1", false);
  });

  it("hides a comment instead of deleting it", async () => {
    const update = vi.spyOn(CommentRepository, "update").mockResolvedValue(
      { data: null, error: null } as never
    );

    await CommentService.deleteComment(db, "comment-1");

    expect(update).toHaveBeenCalledWith(db, "comment-1", {
      isHiddenByAuthor: true,
    });
  });

  it("hides expired forums instead of deleting them", async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const client = createClient("http://localhost", "test-key");
    const { builder, calls } = recordingDb();
    vi.spyOn(client, "from").mockReturnValue(builder as never);

    await ForumRepository.deleteExpiredForums(client, "2026-12-31");

    expect(calls).toContainEqual([
      "update",
      { isVisible: false },
    ]);
    expect(calls.some(([method]) => method === "delete")).toBe(false);
  });

  it("keeps no hard-delete methods on content repositories", () => {
    expect("delete" in BlogRepository).toBe(false);
    expect("delete" in CommentRepository).toBe(false);
  });
});
