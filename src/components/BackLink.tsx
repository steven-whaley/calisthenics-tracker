import Link from "next/link";

/** "← Back to …" link shown above a sub-screen's heading, so the browser back button isn't needed. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm underline sm:min-h-0">
      ← {children}
    </Link>
  );
}
