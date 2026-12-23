import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { clientIp } from "../../../../../lib/client-ip"
import { parse } from "../../../../../lib/errors"
import { requestCode } from "../../../../../lib/schemas"
import { requestPhoneCodeWorkflow } from "../../../../../workflows/phone-sign-in"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { phone } = parse(requestCode, req.body)
  const { result } = await requestPhoneCodeWorkflow(req.scope).run({ input: { phone, ip: clientIp(req) } })
  res.json({ phone, dev_code: result.dev_code })
}
