export const isVideo = (url: string) => /\.(mp4|mov|webm)$/i.test(url)
const isSample = (url: string) => url.includes("/samples/")

type ProductPictures = { images?: { url: string; rank?: number | null }[] | null; metadata?: Record<string, unknown> | null }

/** The platform keeps pictures only, so a product's videos are in its metadata. */
export function productMedia(p: ProductPictures): string[] {
  const videos = Array.isArray(p.metadata?.videos) ? p.metadata.videos.filter((v): v is string => typeof v === "string") : []
  return [...[...(p.images ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((i) => i.url), ...videos]
}

/** The workshop's own work comes first. With a real picture there, the made-up samples go. */
export function itemMedia(own: string[], shared: string[]): string[] {
  const real = own.some((u) => !isVideo(u))
  return [...new Set([...own, ...shared.filter((u) => !real || !isSample(u))])]
}
