import { describe, expect, it } from "vitest";
import { parseBlogInput, parseCommentInput } from "../../../src/dtos/crud.dto";
import { ContentType } from "../../../src/types/enums";

const validBlog = {
  title: "Charla",
  content: "Contenido",
  eventStartDate: "2026-01-01",
  eventEndDate: "2026-01-02",
  publicationType: ContentType.EVENT,
};

describe("parseBlogInput", () => {
  it("accepts a minimal valid blog and normalizes optional fields", () => {
    const parsed = parseBlogInput({
      ...validBlog,
      location: null,
      imageUrls: ["a.png", "", 42, "b.png"],
      isVisible: "yes",
    });

    expect(parsed?.title).toBe("Charla");
    expect(parsed?.location).toBeNull();
    expect(parsed?.imageUrls).toEqual(["a.png", "b.png"]);
    expect(parsed?.isVisible).toBeUndefined();
  });

  it.each([
    ["null", null],
    ["string", "blog"],
    ["missing title", { ...validBlog, title: "  " }],
    ["missing content", { ...validBlog, content: "" }],
    ["invalid publicationType", { ...validBlog, publicationType: "POST" }],
    [
      "numeric optional field",
      { ...validBlog, location: 123 },
    ],
  ])("rejects %s", (_label, input) => {
    expect(parseBlogInput(input)).toBeNull();
  });
});

describe("parseCommentInput", () => {
  it("accepts a valid comment and keeps a null parent", () => {
    expect(
      parseCommentInput({
        content: "Hola",
        authorId: "u1",
        forumId: "f1",
        parentCommentId: null,
      }),
    ).toMatchObject({ content: "Hola", parentCommentId: null });
  });

  it.each([
    ["null", null],
    [
      "missing content",
      { content: "", authorId: "u1", forumId: "f1" },
    ],
    [
      "missing authorId",
      { content: "Hola", forumId: "f1" },
    ],
    [
      "blank forumId",
      { content: "Hola", authorId: "u1", forumId: " " },
    ],
  ])("rejects %s", (_label, input) => {
    expect(parseCommentInput(input)).toBeNull();
  });
});
