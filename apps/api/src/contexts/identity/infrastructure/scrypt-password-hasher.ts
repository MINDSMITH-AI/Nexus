import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { PasswordHasher } from "../application/ports.js";

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
// N=2^15, r=8, p=1 needs ~32 MiB; the default maxmem is exactly 32 MiB, so raise it.
const PARAMS = { N: 32768, r: 8, p: 1 } as const;
const MAX_MEM = 64 * 1024 * 1024;

const derive = (password: string, salt: Buffer, o: ScryptOptions): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, { ...o, maxmem: MAX_MEM }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

/** Encoded as `scrypt$N$r$p$salt$hash` (base64url), so parameters can be raised later and old hashes still verify. */
@Injectable()
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const key = await derive(password, salt, PARAMS);
    return [
      "scrypt",
      PARAMS.N,
      PARAMS.r,
      PARAMS.p,
      salt.toString("base64url"),
      key.toString("base64url"),
    ].join("$");
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    const [scheme, n, r, p, salt, hash] = encoded.split("$");
    if (scheme !== "scrypt" || !n || !r || !p || !salt || !hash) return false;
    const expected = Buffer.from(hash, "base64url");
    if (expected.length !== KEY_LENGTH) return false;
    try {
      const actual = await derive(password, Buffer.from(salt, "base64url"), {
        N: Number(n),
        r: Number(r),
        p: Number(p),
      });
      return timingSafeEqual(actual, expected);
    } catch {
      return false; // parameters outside what scrypt accepts: treat as a non-matching hash
    }
  }
}
