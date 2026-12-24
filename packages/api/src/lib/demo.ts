/**
 * An online demo with sample data and no SMS: sign-in codes show on the screen, so anyone can sign in
 * with any number. Never set DEMO_MODE where real buyers order.
 */
export const demoMode = () => process.env.DEMO_MODE === "true"

/** Publishable keys aren't secret. A fixed one lets the demo shop be set up before the backend has started. */
export const DEMO_PUBLISHABLE_KEY = "pk_demo0000000000000000000000000000000000000000000000000000000000"
