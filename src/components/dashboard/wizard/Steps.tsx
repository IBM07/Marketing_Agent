export type CampaignForm = { name: string; goal: string; niche: string; valueProp: string };

type FormProps = { form: CampaignForm; setForm: (form: CampaignForm) => void };

const label = "mb-2 block text-sm font-medium";

export function StepContext({ form, setForm }: FormProps) {
  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="campaignName" className={label}>Campaign Name</label>
        <input
          id="campaignName"
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Austin dental clinics, spring"
          className="field"
        />
      </div>
      <div>
        <label htmlFor="primaryGoal" className={label}>Primary Goal</label>
        <select id="primaryGoal" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} className="field">
          <option>Lead Generation</option>
          <option>Brand Awareness</option>
          <option>Product Launch</option>
          <option>Newsletter Growth</option>
        </select>
      </div>
    </div>
  );
}

export function StepAudience({ form, setForm }: FormProps) {
  return (
    <div>
      <label htmlFor="niche" className={label}>Niche / ICP Description</label>
      <textarea
        id="niche"
        rows={5}
        value={form.niche}
        onChange={(e) => setForm({ ...form, niche: e.target.value })}
        placeholder="e.g. Owners of independent clinics who still take most bookings by phone"
        className="field resize-y"
      />
      <p className="mt-2 text-xs text-ink-3">The more specific this is, the less generic the email will be.</p>
    </div>
  );
}

export function StepOffer({ form, setForm }: FormProps) {
  return (
    <div>
      <label htmlFor="valueProp" className={label}>Core Product / Offer</label>
      <textarea
        id="valueProp"
        rows={5}
        value={form.valueProp}
        onChange={(e) => setForm({ ...form, valueProp: e.target.value })}
        placeholder="e.g. Online booking that sends its own reminders, set up in one afternoon"
        className="field resize-y"
      />
      <p className="mt-2 text-xs text-ink-3">Next, the model drafts a subject and body from these answers. You can edit both before anything is sent.</p>
    </div>
  );
}

type ReviewProps = {
  subject: string;
  setSubject: (value: string) => void;
  body: string;
  setBody: (value: string) => void;
  recipientCount: number;
};

export function StepReview({ subject, setSubject, body, setBody, recipientCount }: ReviewProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-line-strong bg-canvas">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3 text-sm">
        <span className="label">To</span>
        <span><strong className="tabular">{recipientCount}</strong> recipients</span>
        {recipientCount === 0 && <span className="text-warn">Go back to step 1 to find leads.</span>}
      </p>
      <div className="border-b border-line px-4 py-3">
        <label htmlFor="generatedSubject" className="label mb-1 block">Generated Subject</label>
        <input
          id="generatedSubject"
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded bg-transparent py-1 text-base font-semibold text-ink"
        />
      </div>
      <div className="px-4 py-3">
        <label htmlFor="generatedCopy" className="label mb-2 block">Generated Outreach Body</label>
        <textarea
          id="generatedCopy"
          rows={12}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full resize-y rounded bg-transparent text-sm leading-relaxed text-ink"
        />
      </div>
    </div>
  );
}
