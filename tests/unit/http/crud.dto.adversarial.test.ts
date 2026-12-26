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

describe("DTO adversarial inputs", () => {
  it("rejects non-object and array-shaped blog payloads", () => {
    expect(parseBlogInput([validBlog])).toBeNull();
    expect(parseBlogInput(42)).toBeNull();
    expect(parseBlogInput(undefined)).toBeNull();
  });

  it("rejects wrong-typed required fields (objects, arrays, numbers)", () => {
    for (const field of ["title", "content", "eventStartDate"]) {
      expect(parseBlogInput({ ...validBlog, [field]: { x: 1 } }), field)
        .toBeNull();
      expect(parseBlogInput({ ...validBlog, [field]: [field] }), field)
        .toBeNull();
      expect(parseBlogInput({ ...validBlog, [field]: 123 }), field)
        .toBeNull();
    }
  });

  it("drops non-string imageUrls entries instead of trusting them", () => {
    const parsed = parseBlogInput({
      ...validBlog,
      imageUrls: ["ok.png", { onerror: "alert(1)" }, null, 7],
    });
    expect(parsed?.imageUrls).toEqual(["ok.png"]);
  });

  it("does not pollute Object.prototype via __proto__ keys", () => {
    const payload = JSON.parse(
      '{"__proto__":{"polluted":true},"title":"T","content":"C","eventStartDate":"2026-01-01","eventEndDate":"2026-01-02","publicationType":"EVENT"}',
    ) as unknown;
    parseBlogInput(payload);
    parseCommentInput(payload);
    expect(
      ({} as Record<string, unknown>).polluted,
    ).toBeUndefined();
  });

  it("rejects comments with wrong-typed or missing ids", () => {
    expect(
      parseCommentInput({ content: "c", authorId: 9, forumId: "f" }),
    ).toBeNull();
    expect(
      parseCommentInput({
        content: "c",
        authorId: "u",
        forumId: "f",
        parentCommentId: { evil: true },
      }),
    ).toBeNull();
  });
});
