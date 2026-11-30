/** Create/edit a saved warm-up: a name and one checklist item per line. */
export function WarmupForm({
  action,
  name = "",
  items = [],
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  name?: string;
  items?: string[];
  submitLabel: string;
}) {
  return (
    <form action={action} className="card space-y-4">
      <div>
        <label className="label" htmlFor="name">Warm-up name</label>
        <input id="name" name="name" required maxLength={60} defaultValue={name} className="input" placeholder="Upper body warm-up" />
      </div>
      <div>
        <label className="label" htmlFor="items">Checklist items</label>
        <textarea
          id="items"
          name="items"
          required
          rows={7}
          defaultValue={items.join("\n")}
          className="input"
          placeholder={"One item per line, e.g.\n2 min jump rope\n10 arm circles each way\n10 band pull-aparts"}
        />
        <p className="mt-1 text-xs opacity-70">Up to 20 items. Changes apply to every template that uses this warm-up. Warm-ups aren&apos;t tracked in your history.</p>
      </div>
      <button className="btn">{submitLabel}</button>
    </form>
  );
}
