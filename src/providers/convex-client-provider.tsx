"use client";

import type { ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";

if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
  throw new Error(
    "Missing NEXT_PUBLIC_CONVEX_URL in .env.local (run `npx convex dev`).",
  );
}

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL);

/**
 * Hands Clerk's session token to Convex. Convex verifies the JWT against
 * CLERK_JWT_ISSUER_DOMAIN (convex/auth.config.ts), so every query and mutation knows
 * who is calling via ctx.auth.getUserIdentity().
 */
const ConvexClientProvider = ({ children }: { children: ReactNode }) => {
  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      {children}
    </ConvexProviderWithClerk>
  );
};

export default ConvexClientProvider;
