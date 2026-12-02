import { Suspense } from "react";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { auth, signIn } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { Logo } from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import { testLoginEnabled } from "@/lib/testLogin";

/**
 * Skip the landing page if the signed-in user still exists. A stale session (e.g. after a database reset) would
 * otherwise bounce between "/" and the app, which sends missing users back to "/". Reads the session, so it sits
 * behind a Suspense boundary and the rest of the landing page is the static shell.
 */
async function RedirectIfSignedIn() {
  const session = await auth();
  if (session?.user?.id) {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, session.user.id));
    if (row) redirect("/dashboard");
  }
  return null;
}

async function TestLoginFailed({ searchParams }: { searchParams: Promise<{ testlogin?: string }> }) {
  return (await searchParams).testlogin === "failed" ? <p role="alert" className="text-sm text-red-600">Wrong password.</p> : null;
}

async function TestLogin({ searchParams }: { searchParams: Promise<{ testlogin?: string }> }) {
  await connection();
  if (!testLoginEnabled()) return null;
  return (
    <form
      className="card space-y-3"
      action={async (formData: FormData) => {
        "use server";
        try {
          await signIn("test-user", { password: String(formData.get("password") ?? ""), redirectTo: "/dashboard" });
        } catch (e) {
          if (e instanceof AuthError) redirect("/?testlogin=failed");
          throw e; // lets Next handle the success redirect
        }
      }}
    >
      <h2 className="font-semibold">Test login</h2>
      <p className="text-xs opacity-70">Shared test account for non-production environments.</p>
      <label className="label" htmlFor="test-password">Test user password</label>
      <input id="test-password" name="password" type="password" required autoComplete="off" className="input" />
      <Suspense fallback={null}>
        <TestLoginFailed searchParams={searchParams} />
      </Suspense>
      <button className="btn-ghost w-full">Sign in as test user</button>
    </form>
  );
}

export default function Home({ searchParams }: { searchParams: Promise<{ testlogin?: string }> }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <div className="flex items-center gap-4">
        <Logo size={64} tile />
        <h1 className="text-5xl font-bold tracking-tight">{BRAND.name}</h1>
      </div>
      <p className="opacity-80">
        Build strength one step at a time: progressions for any lift (5/3/1, pyramids, straight sets, bodyweight),
        as many 3-week cycles as you like before a deload, every set logged against its target, and joker sets when you feel strong.
      </p>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/dashboard" });
        }}
      >
        <button className="btn w-full py-3 text-base">Continue with Google</button>
      </form>
      {/* Depends on runtime env vars, so it is rendered at request time (never baked into the static shell). */}
      <Suspense fallback={null}>
        <TestLogin searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
