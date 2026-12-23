/**
 * A dimensioned workshop sketch for an item. It stands in until the workshop adds photos,
 * and redraws to the size the buyer types so they can see the shape they are ordering.
 */
type Props = { category: string; width?: number | null; height?: number | null; dimensions?: boolean; label?: string }

const DEFAULTS: Record<string, [number, number]> = {
  windows: [1200, 1200], doors: [900, 2100], gates: [3600, 2100], grills: [1200, 1200],
  "curtain-rods": [2400, 500], railings: [3000, 900], accessories: [250, 250],
}
/** Priced by length, so there is no height to show. */
const LENGTH_ONLY = ["curtain-rods", "railings"]

const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i)

export function Drawing({ category, width, height, dimensions = false, label }: Props) {
  const [dw, dh] = DEFAULTS[category] ?? [1200, 1200]
  const realW = width || dw
  const realH = LENGTH_ONLY.includes(category) ? dh : height || dh
  const ratio = Math.min(3.2, Math.max(0.4, realW / realH))
  const w = ratio > 1.25 ? 250 : 200 * ratio
  const h = ratio > 1.25 ? 250 / ratio : 200
  const x = (320 - w) / 2
  const y = (250 - h) / 2 - (dimensions ? 8 : 0)
  const bars = (gap: number) => Math.min(40, Math.max(2, Math.round(realW / gap)))

  return (
    <svg viewBox="0 0 320 250" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g>{shape(category, x, y, w, h, bars)}</g>
      {dimensions && (
        <g strokeWidth="1.25" stroke="var(--chalk)" fill="var(--chalk)" fontFamily="var(--head)" fontSize="13" fontWeight="600">
          <path fill="none" d={`M${x} ${y + h + 8}v14M${x + w} ${y + h + 8}v14M${x} ${y + h + 16}h${w}`} />
          <text x={x + w / 2} y={y + h + 32} textAnchor="middle" stroke="none">{realW} mm</text>
          {!LENGTH_ONLY.includes(category) && (
            <>
              <path fill="none" d={`M${x - 8} ${y}h-14M${x - 8} ${y + h}h-14M${x - 16} ${y}v${h}`} />
              <text transform={`translate(${x - 22} ${y + h / 2}) rotate(-90)`} textAnchor="middle" stroke="none">{realH} mm</text>
            </>
          )}
        </g>
      )}
    </svg>
  )
}

function shape(category: string, x: number, y: number, w: number, h: number, bars: (gap: number) => number) {
  const frame = <rect x={x} y={y} width={w} height={h} />
  const uprights = (n: number, x0: number, w0: number, y0: number, h0: number) =>
    range(n - 1).map((i) => <path key={i} strokeWidth="1.75" d={`M${x0 + (w0 * (i + 1)) / n} ${y0}v${h0}`} />)
  switch (category) {
    case "windows": {
      const sashes = Math.min(4, Math.max(1, bars(600)))
      const top = h * 0.28
      return (
        <>
          {frame}<path d={`M${x} ${y + top}h${w}`} />
          {range(sashes).map((i) => {
            const sx = x + (w * i) / sashes
            const sw = w / sashes
            const hinge = i % 2 ? sx + sw - 4 : sx + 4
            const handle = i % 2 ? sx + 4 : sx + sw - 4
            return (
              <g key={i}>
                <rect x={sx + 4} y={y + top + 4} width={sw - 8} height={h - top - 8} strokeWidth="1.75" />
                <path strokeWidth="1" strokeDasharray="5 4" d={`M${hinge} ${y + top + 4}L${handle} ${y + top + (h - top) / 2}L${hinge} ${y + h - 4}`} />
              </g>
            )
          })}
        </>
      )
    }
    case "doors":
      return (
        <>
          {frame}<rect x={x + 5} y={y + 5} width={w - 10} height={h - 5} strokeWidth="1.75" />
          <rect x={x + w * 0.22} y={y + h * 0.1} width={w * 0.56} height={h * 0.33} strokeWidth="1.75" />
          <rect x={x + w * 0.22} y={y + h * 0.55} width={w * 0.56} height={h * 0.33} strokeWidth="1.75" />
          <path strokeWidth="4" d={`M${x + w - 13} ${y + h * 0.47}v12`} />
        </>
      )
    case "gates": {
      const leaf = w / 2
      return (
        <>
          <path strokeWidth="5" d={`M${x} ${y - 5}v${h + 8}M${x + w} ${y - 5}v${h + 8}`} />
          {[0, 1].map((i) => {
            const lx = x + 4 + i * leaf
            return (
              <g key={i}>
                <rect x={lx} y={y + 4} width={leaf - 8} height={h - 8} />
                <path d={`M${lx} ${y + h * 0.42}h${leaf - 8}`} />
                {uprights(Math.max(4, Math.round(bars(130) / 2)), lx, leaf - 8, y + 4, h * 0.42 - 4)}
                <path strokeWidth="1.25" d={`M${lx} ${y + h * 0.42}L${lx + leaf - 8} ${y + h - 4}M${lx + leaf - 8} ${y + h * 0.42}L${lx} ${y + h - 4}`} />
              </g>
            )
          })}
        </>
      )
    }
    case "grills":
      return <>{frame}<path d={`M${x} ${y + h / 3}h${w}M${x} ${y + (h * 2) / 3}h${w}`} />{uprights(bars(110), x, w, y, h)}</>
    case "curtain-rods": {
      const mid = y + h / 2
      return (
        <>
          <path strokeWidth="6" d={`M${x + 8} ${mid}h${w - 16}`} />
          <circle cx={x + 4} cy={mid} r="7" /><circle cx={x + w - 4} cy={mid} r="7" />
          {[0.15, 0.85].map((f) => <path key={f} d={`M${x + w * f} ${mid - 3}v-20m-9 0h18`} />)}
          {range(7).map((i) => <circle key={i} cx={x + w * (0.24 + i * 0.087)} cy={mid + 6} r="8" strokeWidth="1.5" />)}
        </>
      )
    }
    case "railings":
      return (
        <>
          <path strokeWidth="5" d={`M${x - 6} ${y}h${w + 12}`} /><path d={`M${x} ${y + h * 0.86}h${w}`} />
          {range(Math.min(8, bars(1000)) + 1).map((i, _, all) => (
            <path key={i} strokeWidth="4" d={`M${x + (w * i) / (all.length - 1)} ${y}v${h}`} />
          ))}
          {uprights(bars(150), x, w, y, h * 0.86)}
        </>
      )
    default:
      return (
        <>
          <path strokeWidth="6" d={`M${x + 25} ${y + h - 15}V${y + 25}H${x + w - 15}`} />
          <path strokeWidth="4" d={`M${x + 25} ${y + h * 0.75}Q${x + w * 0.65} ${y + h * 0.65} ${x + w * 0.75} ${y + 25}`} />
          {[0.35, 0.88].map((f) => <circle key={f} cx={x + 12} cy={y + h * f} r="4" />)}
        </>
      )
  }
}
