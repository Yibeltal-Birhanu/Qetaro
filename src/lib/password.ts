import { hash, verify } from "@node-rs/argon2";

const OPTIONS = {
  // OWASP-aligned Argon2id baseline; @node-rs/argon2 defaults to argon2id.
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(digest: string, password: string): Promise<boolean> {
  try {
    return await verify(digest, password);
  } catch {
    return false;
  }
}
