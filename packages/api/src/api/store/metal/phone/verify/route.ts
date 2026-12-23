import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sign } from "jsonwebtoken"
import { parse } from "../../../../../lib/errors"
import { verifyCode } from "../../../../../lib/schemas"
import { verifyPhoneCodeWorkflow } from "../../../../../workflows/phone-sign-in"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result: buyer } = await verifyPhoneCodeWorkflow(req.scope).run({ input: parse(verifyCode, req.body) })
  const { http } = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
  // The same claims Medusa puts in a customer token, so its own customer routes accept it too.
  const token = sign(
    { actor_id: buyer.customer_id, actor_type: "customer", auth_identity_id: "", app_metadata: { customer_id: buyer.customer_id } },
    http.jwtSecret as string,
    { expiresIn: "30d" }
  )
  res.json({ token, buyer: { name: buyer.name, phone: buyer.phone } })
}
