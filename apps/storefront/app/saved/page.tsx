import type { Metadata } from "next"
import { SavedItems } from "@/components/saved-items"
import { getItems } from "@/lib/server"

export const metadata: Metadata = { title: "Saved items" }

export default async function Saved() {
  return <div className="stack"><h1>Saved items</h1><SavedItems items={await getItems()} /></div>
}
