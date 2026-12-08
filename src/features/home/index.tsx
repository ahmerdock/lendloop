import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton } from "@clerk/nextjs";
import CustomButton, { buttonClass } from "@/components/custom-button";
import { ROUTES } from "@/constants";
import { PublicToolList } from "./components";
import { HOW_IT_WORKS } from "./home.data";

const Home = () => {
  return (
    <div className="space-y-12">
      <section className="grid gap-8 py-6 md:grid-cols-[1.3fr_1fr] md:items-center">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-brand">
            LendLoop
          </p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Borrow what you need.
            <br />
            <span className="text-brand">Lend what you don&apos;t.</span>
          </h1>
          <p className="mt-4 max-w-xl text-muted">
            A neighbourhood tool library. List the drill that sits in your
            garage, borrow a tent for the weekend, and keep track of who has
            what.
          </p>
          <div className="mt-6">
            <Suspense>
              <Show when="signed-out">
                <SignInButton mode="modal" forceRedirectUrl={ROUTES.DASHBOARD}>
                  <CustomButton className="px-5 py-2.5 text-base">
                    Sign in to lend or borrow
                  </CustomButton>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link
                  href={ROUTES.DASHBOARD}
                  className={buttonClass("primary", "px-5 py-2.5 text-base")}
                >
                  Go to your dashboard
                </Link>
              </Show>
            </Suspense>
          </div>
        </div>
        <ol className="space-y-3 rounded-2xl border border-line bg-card p-6 text-sm">
          {HOW_IT_WORKS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark">
                {i + 1}
              </span>
              <span>
                <span className="font-medium">{step.title}.</span>{" "}
                <span className="text-muted">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Tools in the library</h2>
        <PublicToolList />
      </section>
    </div>
  );
};

export default Home;
