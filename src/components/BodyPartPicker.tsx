import { BODY_PARTS, BODY_PART_LABELS } from "@/lib/bodyParts";

/** Body-part checkboxes (field name `bodyPart`), shared by the exercise form and the admin library editor. */
export function BodyPartPicker({ selected = [], legend = "Body parts (optional)" }: { selected?: readonly string[]; legend?: string }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {BODY_PARTS.map((p) => (
          <label key={p} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-3 text-sm has-[:checked]:border-orange-600 has-[:checked]:bg-orange-600/10 dark:border-stone-700 sm:min-h-0 sm:py-1">
            <input type="checkbox" name="bodyPart" value={p} defaultChecked={selected.includes(p)} className="h-4 w-4" />
            {BODY_PART_LABELS[p]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
