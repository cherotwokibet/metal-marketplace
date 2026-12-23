"use client"

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="stack narrow">
      <h1>This page didn't load</h1>
      <p>Your basket is safe. Try again in a moment.</p>
      <div><button className="btn" onClick={reset}>Try again</button></div>
    </div>
  )
}
