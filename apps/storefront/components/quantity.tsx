"use client"

export function Quantity({ value, onChange, label, min = 1 }: { value: number; onChange: (n: number) => void; label: string; min?: number }) {
  return (
    <div className="qty" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span className="num" aria-live="polite">{value}</span>
      <button type="button" aria-label="One more" disabled={value >= 500} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}
