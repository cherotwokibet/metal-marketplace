import { randomUUID } from "crypto"
import type { MedusaRequest } from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { invalid, notAllowed } from "./errors"
import { seal } from "./sealed"
import { services } from "./services"

const startsWith = (b: Buffer, sig: string, at = 0) => b.toString("latin1", at, at + sig.length) === sig

/** The type comes from the bytes. The name and type the browser sends are not trusted. */
export function sniff(b: Buffer): { mime: string; ext: string } | null {
  if (startsWith(b, "\xff\xd8\xff")) return { mime: "image/jpeg", ext: "jpg" }
  if (startsWith(b, "\x89PNG\r\n\x1a\n")) return { mime: "image/png", ext: "png" }
  if (startsWith(b, "RIFF") && startsWith(b, "WEBP", 8)) return { mime: "image/webp", ext: "webp" }
  if (startsWith(b, "%PDF-")) return { mime: "application/pdf", ext: "pdf" }
  return null
}

/** An MP4 family file starts with a box named "ftyp" and its brand. HEIC photos and audio use the same box. */
const MP4_BRANDS = /^(isom|iso\d|mp4\d|avc1|M4V |MSNV|dash|3g[p2].)$/

export function sniffVideo(b: Buffer): { mime: string; ext: string } | null {
  if (startsWith(b, "ftyp", 4)) {
    const brand = b.toString("latin1", 8, 12)
    if (brand === "qt  ") return { mime: "video/quicktime", ext: "mov" }
    return MP4_BRANDS.test(brand) ? { mime: "video/mp4", ext: "mp4" } : null
  }
  // Matroska and WebM share a signature. Browsers only play WebM.
  if (startsWith(b, "\x1a\x45\xdf\xa3") && b.subarray(0, 64).includes("webm")) return { mime: "video/webm", ext: "webm" }
  return null
}

export const MAX_VIDEO_MB = 40
export const VIDEOS_PER_DAY = 20

/** Reads a request body, and gives up as soon as it is over the limit instead of after. */
export async function readLimited(body: AsyncIterable<Buffer>, limit: number): Promise<Buffer> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of body) {
    size += part.length
    if (size > limit) throw invalid(`That video is over ${MAX_VIDEO_MB} MB. Send a shorter one.`)
    parts.push(part)
  }
  return Buffer.concat(parts)
}

export async function storeVideo(req: MedusaRequest, owner_id: string) {
  const { desk } = services(req.scope)
  const limit = MAX_VIDEO_MB * 1024 * 1024
  if (Number(req.headers["content-length"]) > limit) throw invalid(`That video is over ${MAX_VIDEO_MB} MB. Send a shorter one.`)
  const [, today] = await desk.listAndCountVideoUploads({ owner_id, created_at: { $gte: new Date(Date.now() - 86_400_000) } }, { take: 1 })
  if (today >= VIDEOS_PER_DAY) throw notAllowed("That's a lot of videos for one day. Send the rest tomorrow, or call us.")
  const buffer = await readLimited(req, limit)
  const type = sniffVideo(buffer)
  if (!type) throw invalid("Send an MP4, MOV or WebM video")
  await desk.createVideoUploads({ owner_id, bytes: buffer.length })
  const { result: [file] } = await uploadFilesWorkflow(req.scope).run({
    input: { files: [{ filename: `${randomUUID()}.${type.ext}`, mimeType: type.mime, content: buffer.toString("base64"), access: "public" }] },
  })
  return { url: file.url }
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
