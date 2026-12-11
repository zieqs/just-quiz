import { describe, expect, it } from "vitest";
import { extractApiErrors } from "~/utils/apiErrors";

describe("extractApiErrors", () => {
  it("returns the error list from an API response", () => {
    const error = { data: { errors: ["Email is required."] } };

    expect(extractApiErrors(error, "fallback")).toEqual(["Email is required."]);
  });

  it("reads a nested error list", () => {
    const error = { data: { data: { errors: ["This username is already taken."] } } };

    expect(extractApiErrors(error, "fallback")).toEqual(["This username is already taken."]);
  });

  it("falls back to the generic message when there is no usable list", () => {
    const errors = [null, undefined, {}, { data: {} }, { data: { errors: [] } }, { data: { errors: "nope" } }];

    for (const error of errors) {
      expect(extractApiErrors(error, "Something went wrong.")).toEqual(["Something went wrong."]);
    }
  });
});
