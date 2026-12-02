import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteCatalogItem, loadStarterCatalog, saveCatalogItem } from "@/lib/actions";
import { isAdminEmail } from "@/lib/admin";
import { FORM_PROGRESSION_TYPES, PROGRESSION_LABELS } from "@/lib/531";
import type { CatalogItem } from "@/lib/catalog";
import { listCatalog, listCatalogVideos } from "@/lib/data";
import { BodyPartPicker } from "@/components/BodyPartPicker";
import { VideoPicker } from "@/components/VideoPicker";
import { removeCatalogVideo } from "@/lib/actions";
import { toCatalogItem } from "@/lib/catalog";

function Fields({ item }: { item?: CatalogItem }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
      <div className="col-span-2">
        <label className="label">Name</label>
        <input name="name" required maxLength={60} defaultValue={item?.name} className="input" />
      </div>
      <div>
        <label className="label">Type</label>
        <select name="category" defaultValue={item?.category ?? "upper"} className="input">
          <option value="upper">Upper</option>
          <option value="lower">Lower</option>
          <option value="other">Other</option>
          <option value="bodyweight">Bodyweight</option>
        </select>
      </div>
      <div className="col-span-2">
        <label className="label">Progression</label>
        <select name="progression" defaultValue={item?.progression ?? "531"} className="input">
          {FORM_PROGRESSION_TYPES.map((t) => (
            <option key={t} value={t}>{PROGRESSION_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Sets</label>
        <input name="setCount" type="number" inputMode="numeric" min="1" max="10" defaultValue={item?.setCount ?? ""} className="input" />
      </div>
      <div>
        <label className="label">Reps / secs</label>
        <input name="repTarget" type="number" inputMode="numeric" min="1" max="3600" defaultValue={item?.repTarget ?? ""} className="input" />
      </div>
      <div>
        <label className="label">Added / wk</label>
        <input name="durationIncrement" type="number" inputMode="numeric" min="0" max="600" defaultValue={item?.durationIncrement ?? ""} className="input" />
      </div>
      <div className="col-span-2 sm:col-span-6">
        <BodyPartPicker selected={item?.bodyParts ?? []} />
      </div>
    </div>
  );
}

export default function CatalogAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  return (
    <AppShell>
      {async ({ user: userP }) => {
        const sp = await searchParams;
        const [user, rows, videos] = await Promise.all([userP, listCatalog(), listCatalogVideos()]);
        if (!isAdminEmail(user.email)) notFound();
        const items = rows.map(toCatalogItem);
        return (
          <>
            <BackLink href="/exercises">Back to exercises</BackLink>
            <h1 className="text-2xl font-bold">Exercise library</h1>
            <p className="text-sm opacity-70">
              Default exercises offered to every user. Each has a suggested progression and sets/reps (users can change them) but no
              training max: users enter that when they add the exercise. Body-part tags set here are copied to a user&apos;s exercise too (and can be changed there). Videos added here are copied to a user&apos;s exercise when they set it up from the library (users who already have the exercise are not changed). Sets and reps apply to straight and timed sets; the last field is
              reps or seconds added per successful week for bodyweight exercises.
            </p>
            {sp.saved && <p className="text-sm text-green-600">Saved.</p>}
            {sp.error === "duplicate" && <p role="alert" className="text-sm text-red-600">An exercise with that name already exists in the library.</p>}

            <form action={saveCatalogItem.bind(null, null)} className="card space-y-3">
              <h2 className="font-semibold">Add to library</h2>
              <Fields />
              <button className="btn">Add</button>
            </form>

            {items.length === 0 && (
              <form action={loadStarterCatalog} className="card space-y-2">
                <p className="text-sm">The library is empty.</p>
                <button className="btn">Load starter set</button>
              </form>
            )}

            {items.map((it) => (
              <div key={it.id} className="card space-y-3">
                <form action={saveCatalogItem.bind(null, it.id)} className="space-y-3">
                  <Fields item={it} />
                  <div className="flex gap-2">
                    <button className="btn">Save</button>
                    <ConfirmButton
                      className="btn-ghost text-red-600"
                      message={`Remove ${it.name} from the library? Users who already added it keep their own copy.`}
                      formAction={deleteCatalogItem.bind(null, it.id)}
                    >
                      Remove
                    </ConfirmButton>
                  </div>
                </form>
                {/* Outside the form above: forms cannot be nested. */}
                <div className="space-y-2 border-t border-stone-300/50 pt-3 dark:border-stone-700">
                  <h3 className="text-sm font-semibold">How-to videos</h3>
                  <ul className="space-y-2">
                    {videos.filter((v) => v.catalogId === it.id).map((v) => (
                      <li key={v.id} className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/yt-thumb/${v.youtubeId}`} alt="" width={96} height={54} loading="lazy" className="h-[54px] w-24 shrink-0 rounded object-cover" />
                        <a href={`https://www.youtube.com/watch?v=${v.youtubeId}`} target="_blank" rel="noreferrer" className="line-clamp-2 min-w-0 flex-1 text-sm underline">{v.title}</a>
                        <form action={removeCatalogVideo.bind(null, v.id)}>
                          <button className="text-xs text-red-600 underline" aria-label={`Remove video ${v.title}`}>Remove</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                  <VideoPicker catalogId={it.id} defaultQuery={it.name} />
                </div>
              </div>
            ))}
          </>
        );
      }}
    </AppShell>
  );
}
