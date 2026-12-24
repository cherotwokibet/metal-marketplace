import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow, createProductCategoriesWorkflow, createRegionsWorkflow, createSalesChannelsWorkflow,
  createShippingProfilesWorkflow, createTaxRegionsWorkflow, linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow, updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  approveSellerWorkflow, createOffersWorkflow, createProductsWorkflow, createSellerAccountWorkflow,
  createSellerStockLocationsWorkflow,
} from "@mercurjs/core/workflows"
import { MercurModules, ProductStatus } from "@mercurjs/types"
import { services } from "../lib/services"
import { saveZoneWorkflow } from "../workflows/desk-admin"
import { saveOfferPricingWorkflow, saveWorkshopProfileWorkflow, TRIAL_DAYS, TRIAL_ORDER_LIMIT } from "../workflows/workshops"
import { addSamplePictures } from "./sample-pictures"
import { addSampleSiteServices } from "./sample-site-services"
import { CATEGORIES, PRODUCTS, WORKSHOPS, ZONES } from "./seed-data"

/**
 * Sets up Kenya, the categories and the delivery areas, which every environment needs.
 * With SEED_DEMO=true it also adds sample workshops and products. Safe to run again.
 */
export default async function seed({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const s = services(container)

  const [store] = await container.resolve(Modules.STORE).listStores()
  let [channel] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: "Storefront" })
  if (!channel) {
    const { result } = await createSalesChannelsWorkflow(container).run({ input: { salesChannelsData: [{ name: "Storefront" }] } })
    channel = result[0]
  }
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: process.env.MARKETPLACE_NAME || "Metalwork Marketplace",
        supported_currencies: [{ currency_code: "kes", is_default: true }],
        default_sales_channel_id: channel.id,
      },
    },
  })

  const [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "kes" })
  if (!region) {
    await createRegionsWorkflow(container).run({
      input: { regions: [{ name: "Kenya", currency_code: "kes", countries: ["ke"], payment_providers: ["pp_system_default"] }] },
    })
    await createTaxRegionsWorkflow(container).run({ input: [{ country_code: "ke", provider_id: "tp_system" }] })
  }

  let { data: [apiKey] } = await query.graph({ entity: "api_key", fields: ["id", "token"], filters: { type: "publishable", title: "Storefront" } })
  if (!apiKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: { api_keys: [{ title: "Storefront", type: "publishable", created_by: "" }] },
    })
    apiKey = result[0] as unknown as typeof apiKey
    await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: apiKey.id, add: [channel.id] } })
  }

  const products = container.resolve(Modules.PRODUCT)
  const have = await products.listProductCategories({ handle: CATEGORIES.map((c) => c.handle) })
  const missing = CATEGORIES.filter((c) => !have.some((h) => h.handle === c.handle))
  if (missing.length) {
    await createProductCategoriesWorkflow(container).run({
      input: { product_categories: missing.map((c) => ({ ...c, is_active: true, rank: CATEGORIES.indexOf(c) })) },
    })
  }

  const [, zoneCount] = await s.desk.listAndCountDeliveryZones({}, { take: 1 })
  if (!zoneCount) for (const input of ZONES) await saveZoneWorkflow(container).run({ input })

  // Our own ledger works out commission (catalogue and custom jobs have different rates), so
  // Mercur's default rate is zeroed to stop its order screens showing a second, different number.
  const commission = container.resolve<{
    listCommissionRates(f: object): Promise<{ id: string }[]>
    updateCommissionRates(d: object): Promise<unknown>
  }>(MercurModules.COMMISSION)
  for (const rate of await commission.listCommissionRates({ is_default: true })) {
    await commission.updateCommissionRates({ id: rate.id, value: 0 })
  }

  if (process.env.SEED_DEMO === "true") await seedDemo(container, channel.id)
  logger.info(`Seed finished. Storefront publishable key: ${apiKey.token}`)
}

async function seedDemo(container: ExecArgs["container"], channelId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const auth = container.resolve(Modules.AUTH)
  const { data: existing } = await query.graph({ entity: "seller", fields: ["id"], filters: { email: WORKSHOPS[0].email } })
  if (existing.length) return

  const { result: [profile] } = await createShippingProfilesWorkflow(container).run({
    input: { data: [{ name: "Metalwork", type: "default" }] },
  })
  const password = process.env.SEED_DEMO_PASSWORD
  if (!password) throw new Error("Set SEED_DEMO_PASSWORD for the sample workshop logins")
  const made: { id: string; member: string; location: string }[] = []

  for (const w of WORKSHOPS) {
    const registered = await auth.register("emailpass", { body: { email: w.email, password } } as never)
    if (!registered.success || !registered.authIdentity) throw new Error(registered.error ?? "Could not register the sample workshop")
    const { result: seller } = await createSellerAccountWorkflow(container).run({
      input: {
        auth_identity_id: registered.authIdentity.id, member_email: w.email, first_name: w.owner.split(" ")[0], last_name: w.owner.split(" ")[1],
        seller: { name: w.name, email: w.email, currency_code: "kes", description: w.description },
      } as never,
    })
    await approveSellerWorkflow(container).run({ input: { seller_id: seller.id } })
    const { data: [member] } = await query.graph({ entity: "member", fields: ["id"], filters: { email: w.email } })
    const { result: [location] } = await createSellerStockLocationsWorkflow(container).run({
      input: { seller_id: seller.id, locations: [{ name: w.name, address: { address_1: w.address, city: "Eldoret", country_code: "ke" } }] },
    })
    await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: [channelId] } })
    await saveWorkshopProfileWorkflow(container).run({
      input: {
        seller_id: seller.id, is_anchor: w.anchor, owner_name: w.owner, phone: w.phone, till_number: w.till,
        address: w.address, opening_hours: "Mon to Sat, 8 am to 6 pm", lat: w.lat, lng: w.lng, categories: w.categories,
        commission_catalogue_bps: w.anchor ? 0 : 1000, commission_custom_bps: w.anchor ? 0 : 700,
        verified_at: new Date(), verified_by: "seed",
        trial_ends_at: w.anchor ? null : new Date(Date.now() + TRIAL_DAYS * 86_400_000),
        trial_order_limit: w.anchor ? null : TRIAL_ORDER_LIMIT,
      },
    })
    made.push({ id: seller.id, member: member.id, location: location.id })
  }

  const cats = await container.resolve(Modules.PRODUCT).listProductCategories({ handle: CATEGORIES.map((c) => c.handle) })
  await createProductsWorkflow(container).run({
    input: {
      created_by: made[0].member,
      products: PRODUCTS.map((p) => ({
        title: p.title, handle: p.handle, description: p.description, status: ProductStatus.PUBLISHED,
        category_ids: [cats.find((c) => c.handle === p.category)!.id],
        variants: [{ title: "Made to order", sku: p.handle.toUpperCase() }],
      })),
    } as never,
  })
  const { data: created } = await query.graph({
    entity: "product", fields: ["id", "handle", "variants.id"], filters: { handle: PRODUCTS.map((p) => p.handle) },
  })
  const rows = PRODUCTS.map((p) => {
    const product = (created as unknown as { handle: string; variants: { id: string }[] }[]).find((c) => c.handle === p.handle)!
    return { p, seller: made[p.workshop], variant_id: product.variants[0].id, sku: p.handle.toUpperCase() }
  })
  await createOffersWorkflow(container).run({
    input: {
      offers: rows.map(({ p, seller, variant_id, sku }) => ({
        seller_id: seller.id, created_by: seller.member, sku, variant_id, shipping_profile_id: profile.id,
        manage_inventory: false,
        inventory_items: [{ sku, stock_levels: [{ location_id: seller.location, stocked_quantity: 0 }] }],
        prices: [{ amount: p.mode === "fixed" ? p.rate : p.min_charge, currency_code: "kes" }],
      })),
    } as never,
  })
  const { data: offers } = await query.graph({ entity: "offer", fields: ["id", "sku", "seller_id"], filters: { sku: rows.map((r) => r.sku) } })
  for (const o of offers as unknown as { id: string; sku: string; seller_id: string }[]) {
    const { p } = rows.find((r) => r.sku === o.sku)!
    await saveOfferPricingWorkflow(container).run({
      input: {
        offer_id: o.id, seller_id: o.seller_id, mode: p.mode, rate: p.rate, min_charge: p.min_charge,
        min_width_mm: p.width?.[0] ?? null, max_width_mm: p.width?.[1] ?? null,
        min_height_mm: p.height?.[0] ?? null, max_height_mm: p.height?.[1] ?? null,
        size_class: p.size_class, lead_time_days: p.days, material: p.material, gauge: p.gauge, finish: p.finish,
      },
    })
  }
  await addSamplePictures(container)
  await addSampleSiteServices(container)
}
