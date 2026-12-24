/**
 * Starts the online demo on a host that runs one container and keeps no files, such as Vercel, with an outside
 * database. The first start of each version sets up the database; later starts skip that.
 */
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import { createRequire } from "node:module"
import path from "node:path"

const require = createRequire(import.meta.url)
const { Client } = require("@medusajs/framework/pg")
const medusa = path.resolve(import.meta.dirname, "../node_modules/.bin/medusa")
const server = path.resolve(import.meta.dirname, "../.medusa/server")

const env = process.env
if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL")
if (!env.SEED_DEMO_PASSWORD) throw new Error("Set SEED_DEMO_PASSWORD, the password of the demo staff and workshops")
const api = (env.API_URL || "http://localhost:9000").replace(/\/$/, "")
const shop = (env.STOREFRONT_URL || api).replace(/\/$/, "")
Object.assign(env, {
  DEMO_MODE: "true", SEED_DEMO: "true",
  STOREFRONT_URL: shop, VENDOR_PANEL_URL: `${api}/seller`, MERCUR_VENDOR_URL: `${api}/seller`, FILE_BACKEND_URL: `${api}/static`,
  STORE_CORS: shop, ADMIN_CORS: api, VENDOR_CORS: api, AUTH_CORS: `${api},${shop}`,
})

// The panels were built for localhost, because the demo's address is only known now.
for (const panel of ["admin", "vendor"]) {
  const dist = path.resolve(import.meta.dirname, "../../../apps", panel, "dist")
  for (const file of fs.readdirSync(dist, { recursive: true })) {
    if (!/\.(js|html)$/.test(file)) continue
    const full = path.join(dist, file)
    const text = fs.readFileSync(full, "utf8")
    if (text.includes("http://localhost:9000")) fs.writeFileSync(full, text.replaceAll("http://localhost:9000", api))
  }
}

const run = (...args) =>
  new Promise((resolve, reject) => {
    console.log(`Demo set-up: ${args[0]} ${args[0] === "exec" ? args[1] : ""}`)
    spawn(medusa, args, { cwd: server, stdio: "inherit", env }).on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`Setting up the demo failed at "${args[0]}"`))
    )
  })

const version = env.VERCEL_GIT_COMMIT_SHA || env.DEMO_VERSION || "local"
const local = /sslmode=disable|@(localhost|127\.0\.0\.1)[:/]/.test(env.DATABASE_URL)
// Several copies start together when visitors come at once, and the free database takes only 15 connections. Wait for a free one.
const connect = async (tries = 15) => {
  const client = new Client({ connectionString: env.DATABASE_URL, ssl: local ? false : { rejectUnauthorized: false } })
  try {
    await client.connect()
    return client
  } catch (error) {
    if (tries <= 1) throw error
    console.log(`The database isn't free yet: ${error.message}`)
    await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 1000))
    return connect(tries - 1)
  }
}
const db = await connect()
await db.query("create table if not exists demo_setup (version text primary key)")
const isDone = async () => (await db.query("select 1 from demo_setup where version = $1", [version])).rowCount > 0

const setUp = async () => {
  // Two copies can start at once. The second waits here, then finds the work done.
  // Supabase ends a query after two minutes, and the wait can be longer.
  await db.query("set statement_timeout = 0")
  await db.query("select pg_advisory_lock(720431)")
  if (await isDone()) return
  await run("db:migrate")
  await run("exec", "./src/scripts/seed.js")
  await run("exec", "./src/scripts/seed-demo.js")
  const staff = await db.query(`select 1 from "user" where email = $1`, ["staff@demo.invalid"])
  if (!staff.rowCount) await run("user", "-e", "staff@demo.invalid", "-p", env.SEED_DEMO_PASSWORD)
  await db.query("insert into demo_setup values ($1) on conflict do nothing", [version])
}

if (!(await isDone())) {
  // The host only gives a container time while it is answering someone, so hold visitors until the set-up ends.
  const finished = setUp()
  const waiting = http.createServer(async (_request, response) => {
    await Promise.race([finished.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 200_000))])
    response.writeHead(503, { "content-type": "text/html; charset=utf-8", "retry-after": "20", refresh: "20", connection: "close" })
    response.end("<p>The demo is getting ready. This page tries again in 20 seconds.</p>")
  })
  await new Promise((resolve) => waiting.listen(Number(env.PORT) || 9000, resolve))
  await finished
  await new Promise((resolve) => waiting.close(resolve))
}
await db.end()

const child = spawn(medusa, ["start"], { cwd: server, stdio: "inherit", env })
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => child.kill(signal))
child.on("exit", (code) => process.exit(code ?? 1))
