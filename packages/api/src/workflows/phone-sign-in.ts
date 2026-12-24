import { randomUUID } from "crypto"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { sendSms } from "../adapters/sms"
import { demoMode } from "../lib/demo"
import { hashCode, MAX_CODE_ATTEMPTS, sameCode, sixDigitCode } from "../lib/codes"
import { invalid, notAllowed } from "../lib/errors"
import { services } from "../lib/services"

const CODE_MINUTES = 10
const MAX_PER_PHONE = 3
const MAX_PER_IP = 20

const issueCodeStep = createStep(
  "issue-phone-code",
  async ({ phone, ip }: { phone: string; ip: string | null }, { container }) => {
    const { phones } = services(container)
    const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
    const since = new Date(Date.now() - CODE_MINUTES * 60_000)
    // Every SMS costs money, so both the number and the network it comes from are limited.
    const [, perPhone] = await phones.listAndCountPhoneCodes({ phone, created_at: { $gte: since } })
    const perIp = ip ? (await phones.listAndCountPhoneCodes({ ip, created_at: { $gte: since } }))[1] : 0
    if (perPhone >= MAX_PER_PHONE || (perIp >= MAX_PER_IP && !demoMode())) {
      throw notAllowed("Too many codes requested. Wait ten minutes and try again.")
    }
    const code = sixDigitCode()
    const row = await phones.createPhoneCodes({
      phone, ip, code_hash: hashCode(code, phone, String(config.projectConfig.http.jwtSecret)),
      expires_at: new Date(Date.now() + CODE_MINUTES * 60_000),
    })
    const sent = await sendSms(phone, `${code} is your sign-in code. It expires in ${CODE_MINUTES} minutes. Don't share it.`)
    if (sent.status === "not_configured" && (process.env.NODE_ENV !== "production" || demoMode())) {
      container.resolve(ContainerRegistrationKeys.LOGGER).info(`[test] sign-in code for ${phone}: ${code}`)
      return new StepResponse({ dev_code: code as string | undefined }, row.id)
    }
    if (sent.status !== "sent") {
      await phones.deletePhoneCodes([row.id])
      throw invalid("We couldn't send the SMS. Check the number and try again.")
    }
    return new StepResponse({ dev_code: undefined as string | undefined }, row.id)
  },
  async (id, { container }) => {
    if (id) await services(container).phones.deletePhoneCodes([id])
  }
)

export const requestPhoneCodeWorkflow = createWorkflow(
  "request-phone-code",
  function (input: { phone: string; ip: string | null }) {
    return new WorkflowResponse(issueCodeStep(input))
  }
)

export type VerifyPhoneCodeInput = { phone: string; code: string; name?: string | null }

const verifyCodeStep = createStep("verify-phone-code", async (input: VerifyPhoneCodeInput, { container }) => {
  const { phones } = services(container)
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const [row] = await phones.listPhoneCodes(
    { phone: input.phone, consumed_at: null },
    { order: { created_at: "DESC" }, take: 1 }
  )
  if (!row || new Date(row.expires_at) < new Date()) throw invalid("That code has expired. Ask for a new one.")
  if (row.attempts >= MAX_CODE_ATTEMPTS) throw notAllowed("Too many wrong tries. Ask for a new code.")
  // Counted before comparing, so parallel guesses can't get extra tries.
  await phones.updatePhoneCodes({ id: row.id, attempts: row.attempts + 1 })
  if (!sameCode(hashCode(input.code, input.phone, String(config.projectConfig.http.jwtSecret)), row.code_hash)) {
    throw invalid("That code isn't right")
  }
  await phones.updatePhoneCodes({ id: row.id, consumed_at: new Date() })
  return new StepResponse(null)
})

const findOrCreateBuyerStep = createStep(
  "find-or-create-buyer",
  async (input: VerifyPhoneCodeInput, { container }) => {
    const { phones } = services(container)
    const [existing] = await phones.listBuyers({ phone: input.phone })
    if (existing) {
      const buyer = input.name && !existing.name ? await phones.updateBuyers({ id: existing.id, name: input.name }) : existing
      return new StepResponse(buyer, null)
    }
    const customers = container.resolve(Modules.CUSTOMER)
    // Medusa wants an email per account; buyers only have a phone, so this one is a placeholder that never gets mail.
    const customer = await customers.createCustomers({
      email: `${randomUUID()}@phone.invalid`, phone: input.phone, first_name: input.name ?? undefined, has_account: true,
    })
    const buyer = await phones.createBuyers({ phone: input.phone, name: input.name ?? null, customer_id: customer.id })
    return new StepResponse(buyer, { buyer: buyer.id, customer: customer.id })
  },
  async (created, { container }) => {
    if (!created) return
    await services(container).phones.deleteBuyers([created.buyer])
    await container.resolve(Modules.CUSTOMER).deleteCustomers([created.customer])
  }
)

export const verifyPhoneCodeWorkflow = createWorkflow("verify-phone-code", function (input: VerifyPhoneCodeInput) {
  verifyCodeStep(input)
  return new WorkflowResponse(findOrCreateBuyerStep(input))
})
