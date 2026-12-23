"use client"
import Link from "next/link"
import { type ReactNode, useRef } from "react"
import { Icon } from "./icons"

/** A line of cards to swipe on a phone, or move with the arrows on a computer. */
export function ItemRow({ title, more, children }: { title: string; more: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null)
  const move = (way: 1 | -1) => list.current?.scrollBy({ left: way * list.current.clientWidth * 0.8, behavior: "smooth" })
  return (
    <section className="stack">
      <div className="section-head">
        <h2>{title}</h2>
        <Link href={more}>See all</Link>
        <div className="arrows">
          <button type="button" aria-label={`${title}: back`} onClick={() => move(-1)}><Icon name="left" /></button>
          <button type="button" aria-label={`${title}: more`} onClick={() => move(1)}><Icon name="right" /></button>
        </div>
      </div>
      <ul className="scroller" ref={list}>{children}</ul>
    </section>
  )
}
