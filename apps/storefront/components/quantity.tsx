"use client"
import { useId, useState } from "react"
import { MAX_QUANTITY } from "@/lib/format"

/** Type the number, or tap. Half-typed text stays in the box and never reaches the price. */
export function Quantity({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const id = useId()
  const [typed, setTyped] = useState<string | null>(null)
  const [tooMany, setTooMany] = useState(false)

  function type(text: string) {
    const digits = text.replace(/\D/g, "").replace(/^0+/, "")
    const n = Number(digits)
    setTooMany(n > MAX_QUANTITY)
    setTyped(n > MAX_QUANTITY ? String(MAX_QUANTITY) : digits)
    if (n) onChange(Math.min(n, MAX_QUANTITY))
  }
  function step(n: number) {
    setTyped(null)
    setTooMany(false)
    onChange(n)
  }
  return (
    <div className="stack-sm">
      <div className="qty" role="group" aria-label={`Quantity of ${label}`}>
        <button type="button" aria-label="One less" disabled={value <= 1} onClick={() => step(value - 1)}>−</button>
        <input className="num" inputMode="numeric" autoComplete="off" required aria-label={`How many ${label}`} aria-describedby={tooMany ? id : undefined}
          value={typed ?? String(value)} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setTyped(null)} />
        <button type="button" aria-label="One more" disabled={value >= MAX_QUANTITY} onClick={() => step(value + 1)}>+</button>
      </div>
      {tooMany && <span id={id} role="status" className="hint">{MAX_QUANTITY.toLocaleString("en-KE")} is the most in one order. For more, ask for a quote.</span>}
    </div>
  )
}
