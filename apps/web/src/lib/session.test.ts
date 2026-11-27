import { beforeAll, describe, expect, it } from "vitest";
import { checkPassword, createSessionToken, verifySessionToken } from "./session";

beforeAll(() => {
  process.env.APP_PASSWORD = "correct horse";
});

describe("session tokens", () => {
  it("accepts a token it created", async () => {
    expect(await verifySessionToken(await createSessionToken())).toBe(true);
  });
  it("rejects a tampered or expired token", async () => {
    const token = await createSessionToken();
    const [, sig] = token.split(".");
    expect(await verifySessionToken(`${Date.now() + 1e12}.${sig}`)).toBe(false);
    expect(await verifySessionToken(token, Date.now() + 1e12)).toBe(false);
    expect(await verifySessionToken(undefined)).toBe(false);
  });
  it("checks the password", () => {
    expect(checkPassword("correct horse")).toBe(true);
    expect(checkPassword("wrong")).toBe(false);
  });
});
