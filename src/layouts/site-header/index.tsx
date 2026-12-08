import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import CustomButton from "@/components/custom-button";
import Logo from "@/components/logo";
import ThemeToggle from "@/components/theme-toggle";
import { ROUTES } from "@/constants";

const SiteHeader = () => {
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {/* <Show> reads the request, so it sits in Suspense (Next.js Cache Components). */}
          <Suspense fallback={<div className="h-8 w-8" />}>
            <Show when="signed-out">
              <SignInButton mode="modal" forceRedirectUrl={ROUTES.DASHBOARD}>
                <CustomButton>Sign in</CustomButton>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link
                href={ROUTES.DASHBOARD}
                className="text-sm font-medium text-muted hover:text-ink"
              >
                Dashboard
              </Link>
              <UserButton />
            </Show>
          </Suspense>
        </div>
      </div>
    </header>
  );
};

export default SiteHeader;
