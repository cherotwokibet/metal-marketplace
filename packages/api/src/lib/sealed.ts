import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto"

/** Identity documents are encrypted before they reach storage, so a leaked file or bucket shows nothing. */
function key() {
  const secret = process.env.DOCUMENTS_KEY
  if (!secret && process.env.NODE_ENV === "production") throw new Error("Set DOCUMENTS_KEY before storing documents")
  return createHash("sha256").update(secret || "development-only").digest()
}

export function seal(plain: Buffer): Buffer {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(), iv)
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body])
}

export function unseal(sealed: Buffer): Buffer {
  const decipher = createDecipheriv("aes-256-gcm", key(), sealed.subarray(0, 12), { authTagLength: 16 })
  decipher.setAuthTag(sealed.subarray(12, 28))
  return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()])
}
