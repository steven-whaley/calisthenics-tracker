import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { WarmupForm } from "@/components/WarmupForm";
import { saveWarmup } from "@/lib/actions";

export default function NewWarmup() {
  return (
    <AppShell>
      {async () => (
        <>
          <BackLink href="/templates/warmups">Back to warm-ups</BackLink>
          <h1 className="text-2xl font-bold">New warm-up</h1>
          <WarmupForm action={saveWarmup.bind(null, null)} submitLabel="Create warm-up" />
        </>
      )}
    </AppShell>
  );
}
