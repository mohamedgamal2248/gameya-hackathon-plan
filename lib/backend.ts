"use client";
// One backend client per tab, created on first use from browser code only.
// Local stack: cookie mode (same host). Deployed: token mode (session in localStorage).
import { createClient } from "@aws-amplifygen3/backend-client-js";

type Backend = ReturnType<typeof createClient>;
let client: Backend | undefined;

export function backend(): Backend {
  if (typeof window === "undefined") throw new Error("backend() is browser-only");
  if (!client) {
    client = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!);
  }
  return client;
}
