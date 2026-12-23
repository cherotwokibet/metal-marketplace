const { loadEnv } = require("@medusajs/framework/utils")
loadEnv("test", process.cwd())

// Mercur patches a few Medusa files as they load. Jest skips Node's module hooks,
// so Mercur's own transformer applies the same patches here.
const PATCHED = "(core-flows[\\\\/]dist[\\\\/](cart|order|payment)|order[\\\\/]dist[\\\\/]utils)"

module.exports = {
  transform: {
    [`node_modules[\\\\/].*${PATCHED}[\\\\/].*\\.js$`]: "@mercurjs/core/patches/jest-transformer",
    "^.+\\.[jt]s$": ["@swc/jest", { jsc: { parser: { syntax: "typescript", decorators: true }, target: "es2021" } }],
  },
  transformIgnorePatterns: [`/node_modules/(?!.*${PATCHED}[\\\\/])`],
  moduleNameMapper: { "^sanitize-html$": "<rootDir>/integration-tests/sanitize-html.js" },
  testEnvironment: "node",
  moduleFileExtensions: ["js", "ts", "json"],
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.js"],
}

if (process.env.TEST_TYPE === "integration:http") {
  module.exports.testMatch = ["**/integration-tests/http/*.spec.[jt]s"]
} else {
  module.exports.testMatch = ["**/src/**/__tests__/**/*.unit.spec.[jt]s"]
}
