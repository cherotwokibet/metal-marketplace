import { randomUUID } from "crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { invalid } from "./errors"
import { seal } from "./sealed"

const startsWith = (b: Buffer, sig: string, at = 0) => b.toString("latin1", at, at + sig.length) === sig

/** The type comes from the bytes. The name and type the browser sends are not trusted. */
export function sniff(b: Buffer): { mime: string; ext: string } | null {
  if (startsWith(b, "\xff\xd8\xff")) return { mime: "image/jpeg", ext: "jpg" }
  if (startsWith(b, "\x89PNG\r\n\x1a\n")) return { mime: "image/png", ext: "png" }
  if (startsWith(b, "RIFF") && startsWith(b, "WEBP", 8)) return { mime: "image/webp", ext: "webp" }
  if (startsWith(b, "%PDF-")) return { mime: "application/pdf", ext: "pdf" }
  return null
}

export async function storeFiles(
  container: MedusaContainer,
  files: { name: string; data: string }[],
  /** Private files are encrypted. Read them back with `unseal`. */
  { access, allowPdf = false }: { access: "public" | "private"; allowPdf?: boolean }
) {
  const prepared = files.map((f) => {
    const buffer = Buffer.from(f.data.replace(/^data:[^,]*,/, ""), "base64")
    const type = sniff(buffer)
    if (!type || (type.ext === "pdf" && !allowPdf)) {
      throw invalid(allowPdf ? "Upload a photo or a PDF" : "Upload a JPG, PNG or WebP photo")
    }
    if (access === "private") {
      return {
        filename: `${randomUUID()}.sealed`, mimeType: "application/octet-stream",
        content: seal(buffer).toString("base64"), access,
      }
    }
    return { filename: `${randomUUID()}.${type.ext}`, mimeType: type.mime, content: buffer.toString("base64"), access }
  })
  const { result } = await uploadFilesWorkflow(container).run({ input: { files: prepared } })
  return result.map((r, i) => ({ id: r.id, url: r.url, name: files[i].name }))
}
