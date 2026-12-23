"use client"
import Link from "next/link"
import { type ReactNode, useRef } from "react"
import { Icon } from "./icons"

/** A line of cards to swipe on a phone, or move with the arrows on a computer. */
export function ItemRow({ title, note, more, children }: { title: string; note?: string; more: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null)
  const move = (way: 1 | -1) => list.current?.scrollBy({ left: way * list.current.clientWidth * 0.8, behavior: "smooth" })
  return (
    <section className="stack">
      <div className="section-head">
        <div><h2>{title}</h2>{note && <p className="muted">{note}</p>}</div>
        <Link href={more} className="more">See all<Icon name="right" size={18} /></Link>
        <div className="arrows">
          <button type="button" aria-label={`${title}: back`} onClick={() => move(-1)}><Icon name="left" /></button>
          <button type="button" aria-label={`${title}: more`} onClick={() => move(1)}><Icon name="right" /></button>
        </div>
      </div>
      <ul className="scroller" ref={list}>{children}</ul>
    </section>
  )
}
