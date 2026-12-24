import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
import fs from 'fs'
import path from 'path'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// Resolves where a dashboard app lives:
// - in the source tree (development): ../../apps/<name>
// - in the production build artifact: hosts that deploy only `.medusa/server` (for example
//   Medusa Cloud) get the panels bundled into ./dashboards/<name> by
//   scripts/bundle-dashboards.mjs during `build`. The compiled config runs from the
//   artifact root, so __dirname points there.
// - in the production build artifact inside the repository (our Docker images): the panel's own
//   build. Express answers 404 for page addresses such as /dashboard/login when the file's path
//   holds a folder that starts with a dot, as `.medusa` does.
const dashboardAppDir = (name: string) => {
  const own = path.join(__dirname, `../../../../apps/${name}`)
  if (path.basename(path.dirname(__dirname)) === '.medusa' && fs.existsSync(path.join(own, 'dist/index.html'))) return own
  const bundled = path.join(__dirname, 'dashboards', name)
  return fs.existsSync(bundled) ? bundled : path.join(__dirname, `../../apps/${name}`)
}

// Builds read this file too (`medusa build`, and `vite build` for the panels) and need no secrets.
// Failing there would make the panels fall back to the wrong base path.
const checkSecrets = process.env.NODE_ENV === 'production' && !process.argv.includes('build')
const secret = (name: 'JWT_SECRET' | 'COOKIE_SECRET') => {
  const value = process.env[name]
  if (checkSecrets && (!value || value.length < 32)) {
    throw new Error(`Set ${name} to a random value of at least 32 characters`)
  }
  return value || 'supersecret'
}

const redisUrl = process.env.REDIS_URL

// Cloudflare R2 (or any S3-compatible store) in staging and production, the local disk otherwise.
const fileProvider = process.env.S3_BUCKET
  ? {
      resolve: '@medusajs/medusa/file-s3',
      id: 's3',
      options: {
        file_url: process.env.S3_FILE_URL,
        access_key_id: process.env.S3_ACCESS_KEY_ID,
        secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
        region: process.env.S3_REGION || 'auto',
        bucket: process.env.S3_BUCKET,
        endpoint: process.env.S3_ENDPOINT,
        // R2 has no per-object ACLs. The bucket's public domain decides what is readable.
        acl: false,
        additional_client_config: { forcePathStyle: true },
      },
    }
  : {
      resolve: '@medusajs/medusa/file-local',
      id: 'local',
      options: {
        backend_url: process.env.FILE_BACKEND_URL || 'http://localhost:9000/static',
        // Identity documents stay out of the folder that is served to the web.
        private_upload_dir: path.join(process.cwd(), 'private/uploads'),
      },
    }

// With Redis, alerts and half-finished workflows survive a restart, and locks hold across servers.
const redisModules = redisUrl
  ? [
      { resolve: '@medusajs/medusa/event-bus-redis', options: { redisUrl } },
      { resolve: '@medusajs/medusa/workflow-engine-redis', options: { redis: { redisUrl } } },
      {
        resolve: '@medusajs/medusa/locking',
        options: { providers: [{ resolve: '@medusajs/medusa/locking-redis', id: 'locking-redis', is_default: true, options: { redisUrl } }] },
      },
    ]
  : []

module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // A free outside database allows few connections, so the online demo sets a small number here.
    ...(process.env.DATABASE_POOL_MAX && {
      databaseDriverOptions: {
        pool: { min: 0, max: Number(process.env.DATABASE_POOL_MAX), idleTimeoutMillis: 10_000 },
      },
    }),
    // One 'server' and one 'worker' in production if load needs it; 'shared' does both jobs.
    workerMode: (process.env.WORKER_MODE as 'shared' | 'worker' | 'server') || 'shared',
    redisUrl,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: secret('JWT_SECRET'),
      cookieSecret: secret('COOKIE_SECRET'),
    }
  },
  featureFlags: {
    seller_registration: true
  },
  modules: [
    ...redisModules,
    { resolve: './src/modules/size-pricing' },
    { resolve: './src/modules/quotes' },
    { resolve: './src/modules/site-work' },
    { resolve: './src/modules/payment-records' },
    { resolve: './src/modules/order-desk' },
    { resolve: './src/modules/phone-auth' },
    { resolve: './src/modules/workshop-verification' },
    { resolve: './src/modules/alerts' },
    { resolve: './src/modules/access' },
    {
      resolve: '@mercurjs/core/modules/admin-ui',
      options: {
        appDir: dashboardAppDir('admin'),
        path: '/dashboard',
      }
    },
    {
      resolve: '@mercurjs/core/modules/vendor-ui',
      options: {
        appDir: dashboardAppDir('vendor'),
        path: '/seller',
      }
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: [fileProvider],
      },
    },
  ],
})
