"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api, ApiError } from "@/lib/client"
import { site } from "@/lib/site"

/** Phone number, then the code from the SMS. */
export function SignIn({ onDone, why }: { onDone?: () => void; why: string }) {
  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [sent, setSent] = useState(false)
  const [devCode, setDevCode] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await work() } catch (e) { setError((e as ApiError).message) } finally { setBusy(false) }
  }
  const send = () => run(async () => {
    const res = await api<{ dev_code?: string }>("phone/request", { phone })
    setDevCode(res.dev_code)
    setSent(true)
  })
  const verify = () => run(async () => {
    await api("phone/verify", { phone, code })
    if (onDone) onDone()
    else router.refresh()
  })

  return (
    <form className="panel stack" onSubmit={(e) => { e.preventDefault(); void (sent ? verify() : send()) }}>
      <h2>{sent ? "Enter the code we sent you" : "Sign in with your phone"}</h2>
      <p className="muted">{sent ? `We sent an SMS to ${phone}.` : why}</p>
      {sent ? (
        <div className="field">
          <label htmlFor="code">6-digit code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          {devCode && <span className="hint">Test mode, no SMS sent. The code is {devCode}.</span>}
        </div>
      ) : (
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" type="tel" autoComplete="tel" placeholder="0712 345 678" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          {site.demo && <span className="hint">Demo buyers with orders: 0700 000 101, 0700 000 102 and 0700 000 103.</span>}
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="btn wide" disabled={busy}>{busy ? "One moment…" : sent ? "Sign in" : "Send me a code"}</button>
      {sent && <button type="button" className="link" onClick={() => { setSent(false); setCode(""); setError("") }}>Use a different number, or send again</button>}
    </form>
  )
}
