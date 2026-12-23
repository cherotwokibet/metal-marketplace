"use client"

export function PhotoPicker({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  return (
    <div className="field">
      <label htmlFor="photos">Photos or a sketch <span className="hint">Optional, up to 8</span></label>
      <input id="photos" type="file" accept="image/*" multiple onChange={(e) => onChange([...(e.target.files ?? [])].slice(0, 8))} />
      {files.length > 0 && <span className="hint">{files.length} {files.length === 1 ? "photo" : "photos"} ready to send</span>}
    </div>
  )
}
