import { createHash, randomBytes } from "node:crypto";

/** Token público de una compra: viaja en la URL de retorno; en BD solo el hash. */
export function createPurchaseToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashPurchaseToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
