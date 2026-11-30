import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { WarmupForm } from "@/components/WarmupForm";
import { saveWarmup } from "@/lib/actions";
import { getWarmup } from "@/lib/data";
import { parseWarmup } from "@/lib/warmup";

export default async function EditWarmup({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      {async ({ userId }) => {
        const w = await getWarmup(userId, id);
        if (!w) notFound();
        return (
          <>
            <BackLink href="/templates/warmups">Back to warm-ups</BackLink>
            <h1 className="text-2xl font-bold">Edit {w.name}</h1>
            <WarmupForm action={saveWarmup.bind(null, w.id)} name={w.name} items={parseWarmup(w.items)} submitLabel="Save" />
          </>
        );
      }}
    </AppShell>
  );
}
