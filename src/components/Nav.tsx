import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/auth";
import { BottomNav } from "@/components/BottomNav";
import { Brand } from "@/components/Logo";
import { UserMenu } from "@/components/UserMenu";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/" });
}

export function Nav({ name, image }: { name?: string | null; image?: string | null }) {
  return (
    <>
      <header className="border-b border-stone-300/60 dark:border-stone-800">
        <div className="mx-auto flex max-w-4xl items-center gap-x-5 px-4 py-3">
          <Link href="/dashboard" aria-label="Build home"><Brand /></Link>
          {/* Desktop links; phones use the bottom tab bar */}
          <nav className="hidden gap-4 text-sm md:flex">
            <Link href="/get-started">Get started</Link>
            <Link href="/dashboard">Today</Link>
            <Link href="/templates">Templates</Link>
            <Link href="/exercises">Exercises</Link>
            <Link href="/calendar">Calendar</Link>
            <Link href="/coach">Coach</Link>
            <Link href="/progress">Progress</Link>
            <Link href="/issues">Issues</Link>
          </nav>
          <div className="ml-auto">
            <UserMenu name={name} image={image} signOutAction={signOutAction} />
          </div>
        </div>
      </header>
      {/* The active tab comes from the URL path (request-time data), so it streams in behind its own boundary. */}
      <Suspense fallback={null}>
        <BottomNav signOutAction={signOutAction} />
      </Suspense>
    </>
  );
}
