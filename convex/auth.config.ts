import { AuthConfig } from "convex/server";

// Convex validates the Clerk-issued JWT on every request. CLERK_JWT_ISSUER_DOMAIN is
// the Clerk Frontend API URL and is set on the Convex deployment, not in code.
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
