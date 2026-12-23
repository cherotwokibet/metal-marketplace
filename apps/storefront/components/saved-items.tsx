"use client"
import Link from "next/link"
import { useSaved } from "@/lib/client"
import type { Item } from "@/lib/types"
import { ItemCard } from "./item-card"

export function SavedItems({ items }: { items: Item[] }) {
  // An item a workshop has stopped selling drops out by itself.
  const mine = useSaved().flatMap((id) => items.find((i) => i.offer_id === id) ?? [])
  if (!mine.length) {
    return (
      <div className="panel stack narrow">
        <p>Tap the heart on an item to keep it here. The list stays on this phone or computer.</p>
        <div><Link href="/items" className="btn">See items and prices</Link></div>
      </div>
    )
  }
  return <div className="grid">{mine.map((i) => <ItemCard key={i.offer_id} item={i} />)}</div>
}
