/** Our own line icons, drawn on a 24 by 24 grid. They sit beside words, so screen readers skip them. */
const PATHS = {
  home: "M4 11.5 12 5l8 6.5M6 10v9h12v-9M10 19v-5h4v5",
  shop: "M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z",
  quote: "M6 4h9l4 4v12H6zM9 11h7M9 15h5",
  orders: "M5 8l7-4 7 4v8l-7 4-7-4zM5 8l7 4 7-4M12 12v8",
  basket: "M4 9h16l-1.8 10H5.8zM8.5 9 11 4M15.5 9 13 4",
  search: "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5",
  heart: "M12 19.5S4.5 15 4.5 9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7.5 1.6c0 5.4-7.5 9.9-7.5 9.9z",
  close: "M6 6l12 12M18 6 6 18",
  left: "M14.5 5 8 12l6.5 7",
  right: "M9.5 5 16 12l-6.5 7",
  phone: "M6 4h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 2",
  ruler: "M3.5 15.5l12-12 5 5-12 12zM7 12l2 2M10 9l3 3M13 6l2 2",
  steel: "M5 5h14v3h-5v8h5v3H5v-3h5V8H5z",
  brush: "M5 4h14v6H5zM12 10v4M10 14h4v6h-4zM19 7h2",
  layers: "M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4",
  pin: "M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 7.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z",
  shield: "M12 3.5l7.5 3v5c0 4.5-3 7.7-7.5 9-4.5-1.3-7.5-4.5-7.5-9v-5zM8.5 12l2.5 2.5 4.5-5",
  truck: "M3 6h11v10H3zM14 9.5h4l3 3.5v3h-7M7 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  wallet: "M4 7h14a2 2 0 0 1 2 2v9a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18zM4 7l11-3v3M15.5 13h1",
  chat: "M4 20l1.3-4A8 8 0 1 1 8.2 19z",
  play: "M8 5.5v13l11-6.5z",
  up: "M5 14.5 12 8l7 6.5",
  filter: "M4 7h16M7 12h10M10 17h4",
  tools: "M14.5 6.5a4 4 0 0 1 5-1.5l-2.5 2.5 1.5 1.5L21 6.5a4 4 0 0 1-5.5 5L8 19a2 2 0 0 1-3-3l7.5-7.5a4 4 0 0 1 2-2z",
  windows: "M4.5 4.5h15v15h-15zM12 4.5v15M4.5 9.5h15",
  doors: "M6.5 3.5h11v17h-11zM9.5 6.5h5v4h-5zM14.5 13v1.5M4 20.5h16",
  gates: "M4 4v16M20 4v16M4 7h16M4 13h16M4 18.5h16M8 7v6M12 7v11.5M16 7v6",
  grills: "M4 4h16v16H4zM8 4v16M12 4v16M16 4v16M4 9.5h16M4 14.5h16",
  "curtain-rods": "M3 6h18M6 6v13c2-1 3-1 4 0V6M14 6v13c2-1 3-1 4 0V6",
  railings: "M3 8h18M3 18h18M5 8v12M9.5 8v10M14.5 8v10M19 8v12",
  accessories: "M6 4v16M6 5h14M6 15C13 15 16 11 16 5",
  structures: "M3 9.5 12 5l9 4.5M5 9v11M19 9v11M3 9.5h18",
} as const
export type IconName = keyof typeof PATHS
export const kindIcon = (category?: string): IconName => (category && category in PATHS ? (category as IconName) : "layers")

export const Icon = ({ name, size = 24, fill = false }: { name: IconName; size?: number; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)
