"use client"
import { useEffect, useId, useRef, useState } from "react"
import { type ApiError, MAX_VIDEO_MB, TOO_BIG, uploadPhoto, uploadVideo, videoTooBig } from "@/lib/client"

const MAX_FILES = 8
/** `files` are uploaded and ready to send. `held` are the chosen files themselves. */
export type Picked = { files: string[]; busy: boolean; failed: boolean; held: File[] }
export const nothingPicked: Picked = { files: [], busy: false, failed: false, held: [] }

type Item = { id: number; file: File; preview: string; video: boolean; progress: number; url?: string; error?: string }

type Props = {
  onChange: (p: Picked) => void; label?: string; hint?: string
  /** Before sign-in nothing can be uploaded, so the files are only chosen. */
  hold?: boolean
  start?: File[]
}

/** Files go up as soon as they are chosen, so a slow connection doesn't hold up the order at the end. */
export function MediaPicker({ onChange, label = "Pictures and videos", hint, hold, start }: Props) {
  const id = useId()
  const next = useRef(0)
  const previews = useRef<string[]>([])
  const toItem = (file: File): Item => {
    const preview = URL.createObjectURL(file)
    previews.current.push(preview)
    return { id: next.current++, file, preview, video: file.type.startsWith("video/"), progress: 0, error: videoTooBig(file) ? TOO_BIG : undefined }
  }
  const [items, setItems] = useState<Item[]>(() => (start ?? []).map(toItem))
  const [note, setNote] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const tell = useRef(onChange)
  tell.current = onChange
  const started = useRef(false)

  useEffect(() => {
    tell.current({
      files: items.flatMap((i) => i.url ?? []), busy: !hold && items.some((i) => !i.url && !i.error),
      failed: items.some((i) => i.error), held: items.filter((i) => !hold || !i.error).map((i) => i.file),
    })
  }, [items, hold])
  useEffect(() => {
    if (hold || started.current) return
    started.current = true
    items.forEach((i) => { if (!i.error) void send(i) })
    // Only the files it opened with. Later ones are sent as they are added.
  }, [])
  useEffect(() => () => previews.current.forEach((p) => URL.revokeObjectURL(p)), [])

  const patch = (item: Item, change: Partial<Item>) => setItems((all) => all.map((i) => (i.id === item.id ? { ...i, ...change } : i)))

  async function send(item: Item) {
    patch(item, { error: undefined, progress: 0 })
    try {
      const url = item.video ? await uploadVideo(item.file, (progress) => patch(item, { progress })) : await uploadPhoto(item.file)
      patch(item, { url })
    } catch (e) {
      patch(item, { error: (e as ApiError).message })
    }
  }

  function add(chosen: FileList | null) {
    const files = [...(chosen ?? [])]
    const room = MAX_FILES - items.length
    setNote(files.length > room ? `You can add ${MAX_FILES} files at most.` : "")
    const added = files.slice(0, room).map(toItem)
    setItems((all) => [...all, ...added])
    if (!hold) added.forEach((i) => { if (!i.error) void send(i) })
    // So the same file can be chosen again after it was removed.
    if (input.current) input.current.value = ""
  }

  return (
    <div className="field">
      <span className="label" id={`${id}-label`}>{label} <span className="hint">Optional</span></span>
      {items.length > 0 && (
        <ul className="uploads">
          {items.map((i) => (
            <li key={i.id}>
              {i.video ? <video src={`${i.preview}#t=0.1`} muted playsInline preload="metadata" /> : <img src={i.preview} alt="" />}
              <span role="status" className={i.error ? "error small" : "small muted"}>
                {i.error ?? (i.url || hold ? "Added" : i.video && i.progress ? `Sending, ${Math.round(i.progress * 100)}%` : "Sending…")}
              </span>
              <span className="row">
                {i.error && !videoTooBig(i.file) && <button type="button" className="link" onClick={() => void send(i)}>Try again</button>}
                <button type="button" className="link" onClick={() => setItems((all) => all.filter((x) => x.id !== i.id))}>Remove<span className="sr"> {i.file.name}</span></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {items.length < MAX_FILES && (
        <label className="btn plain file">
          {items.length ? "Add more" : "Add pictures or a video"}
          <input ref={input} type="file" className="sr" accept="image/*,video/*" multiple aria-describedby={`${id}-hint`} onChange={(e) => add(e.target.files)} />
        </label>
      )}
      <span id={`${id}-hint`} className="hint">{hint ? `${hint} ` : ""}Videos can be up to {MAX_VIDEO_MB} MB{MAX_VIDEO_MB > 20 ? ", about 20 seconds" : ""}.</span>
      {note && <span role="alert" className="error small">{note}</span>}
    </div>
  )
}
