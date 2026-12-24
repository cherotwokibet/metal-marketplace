import { isVideo } from "@/lib/format"

/** Pictures open full size. Videos play in place and load only when somebody presses play. */
export const Media = ({ files, alt }: { files: string[] | null | undefined; alt: string }) =>
  files?.length ? (
    <div className="photos">
      {files.map((f, i) => isVideo(f)
        ? <video key={f} src={f} controls playsInline preload="metadata" aria-label={`${alt}, video ${i + 1}`} />
        : <a key={f} href={f} target="_blank" rel="noreferrer"><img src={f} alt={`${alt} ${i + 1}`} loading="lazy" /></a>)}
    </div>
  ) : null
