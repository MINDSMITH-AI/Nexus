import { describe, expect, it } from "vitest";
import { ScryptPasswordHasher } from "./scrypt-password-hasher.js";

const hasher = new ScryptPasswordHasher();
const FAKE = "fake test password";

describe("ScryptPasswordHasher", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const encoded = await hasher.hash(FAKE);
    expect(encoded).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(await hasher.verify(FAKE, encoded)).toBe(true);
    expect(await hasher.verify("other", encoded)).toBe(false);
  });

  it("salts: the same password hashes differently each time", async () => {
    expect(await hasher.hash(FAKE)).not.toBe(await hasher.hash(FAKE));
  });

  it.each(["", "garbage", "scrypt$1$2$3$a$b", "bcrypt$32768$8$1$AAAA$AAAA", "scrypt$0$0$0$AAAA$AAAA"])(
    "treats malformed hash %j as a non-match",
    async (encoded) => {
      expect(await hasher.verify(FAKE, encoded)).toBe(false);
    },
  );
});
