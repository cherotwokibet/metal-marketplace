"use client"
import { useRef, useState } from "react"
import { isSample } from "@/lib/samples"
import { Drawing } from "./drawing"
import { Icon } from "./icons"

/** The picture on a card. With more than one, people can swipe on a phone or use the arrows on a computer. */
export function CardMedia({ pictures, title, category }: { pictures: string[]; title: string; category: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (n: number) => track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: "smooth" })
  if (!pictures.length) return <div className="art empty"><Drawing category={category} /></div>
  return (
    <div className="art">
      <div className="art-track" ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {pictures.map((src) => <img key={src} src={src} alt="" loading="lazy" width={800} height={600} />)}
      </div>
      {isSample(pictures[at] ?? null) && <span className="sample">Sample picture</span>}
      {pictures.length > 1 && <>
        {at > 0 && <button type="button" className="art-go" onClick={() => go(at - 1)} aria-label={`${title}: picture before`}><Icon name="left" size={18} /></button>}
        {at < pictures.length - 1 && <button type="button" className="art-go next" onClick={() => go(at + 1)} aria-label={`${title}: next picture`}><Icon name="right" size={18} /></button>}
        <span className="dots" aria-hidden="true">{pictures.map((src, i) => <i key={src} className={i === at ? "on" : ""} />)}</span>
      </>}
    </div>
  )
}
