"use client";

import type { ReactNode } from "react";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";
import { SignInButton } from "@clerk/nextjs";
import CustomButton from "@/components/custom-button";
import Loading from "@/components/loading";

/**
 * Renders children only once Convex has validated the Clerk token, so authenticated
 * queries never run without an identity. This is a UX guard: the data itself is
 * protected inside every Convex function.
 */
const ConvexAuthGuard = ({ children }: { children: ReactNode }) => {
  return (
    <>
      <AuthLoading>
        <Loading />
      </AuthLoading>
      <Unauthenticated>
        <div className="py-16 text-center">
          <p className="mb-4 text-muted">Your session has ended.</p>
          <SignInButton mode="modal">
            <CustomButton>Sign in again</CustomButton>
          </SignInButton>
        </div>
      </Unauthenticated>
      <Authenticated>{children}</Authenticated>
    </>
  );
};

export default ConvexAuthGuard;
