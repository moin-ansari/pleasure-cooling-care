"use client";
import React, { use, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { MdArrowBack, MdCall, MdDirections } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import JobStatusBadge from "@/components/custom/technician/JobStatusBadge";
import Field from "@/components/custom/admin/Field";
import Waiting from "@/components/custom/data/Waiting";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import { clockTime, friendlyDay } from "@/components/custom/technician/techFormat";
import { CategoryBadge } from "@/components/custom/categoryIcons";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { mapsLinkFor } from "@/lib/maps";
import { JobCompleteSchema, JobDelaySchema, ReassignRequestSchema } from "@/schema/technicianJob";
import type { JobDetail } from "@/lib/domain/technicianJobs";
import { rupees } from "@/lib/money";
import { isRepair } from "@/constants/problems";
import { placeLabel, slotLabel } from "@/lib/words";

type Mode = "eta" | "delay" | "complete" | null;

const ETA_CHOICES = [15, 30, 45, 60, 90];

interface StepProps {
  saving: boolean;
  onBack: () => void;
  onSend: (body: object) => void;
}

function DelayForm({ saving, onBack, onSend }: StepProps) {
  const form = useZodForm(JobDelaySchema, { status: "DELAYED", reason: "" });
  return (
    <form onSubmit={form.handleSubmit(onSend)} className="grid gap-3" noValidate>
      <h2 className="font-semibold">Why is it taking longer?</h2>
      <label htmlFor="delay-reason" className="sr-only">
        Reason
      </label>
      <textarea
        className="min-h-[96px] w-full rounded-md border border-input bg-background p-3 text-base"
        placeholder="For example: waiting for a spare part"
        {...form.bind("delay-reason", "reason")}
      />
      {form.error("reason") && (
        <p id="delay-reason-error" role="alert" className="text-sm text-red-600">
          {form.error("reason")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="h-12" onClick={onBack} disabled={saving}>
          Back
        </Button>
        <Button type="submit" className="h-12" disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}

function CompleteForm({ price, repair, saving, onBack, onSend }: StepProps & { price: number; repair: boolean }) {
  const form = useZodForm(JobCompleteSchema, { status: "COMPLETED", laborAmount: price, partsAmount: 0, amountCollected: price });
  const [typedCash, setTypedCash] = useState(false);
  const declined = !!form.watch("declined");
  // No repair means the visit fee only, so both amounts are set for the technician.
  const setDeclined = (no: boolean) => {
    setTypedCash(false);
    form.reset({ status: "COMPLETED", laborAmount: price, partsAmount: 0, amountCollected: price, declined: no });
  };
  // The cash follows the two amounts until the technician types another figure.
  const followTotal = () => {
    if (typedCash) return;
    const { laborAmount, partsAmount } = form.getValues();
    form.setValue("amountCollected", (laborAmount || 0) + (partsAmount || 0), { shouldValidate: form.formState.isSubmitted });
  };
  return (
    <form onSubmit={form.handleSubmit(onSend)} className="grid gap-3" noValidate>
      <h2 className="font-semibold">Complete this job</h2>
      {repair && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Was the repair done?">
          {[
            { no: false, label: "Repair done" },
            { no: true, label: "Customer said no" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={declined === o.no}
              onClick={() => setDeclined(o.no)}
              className={`min-h-12 rounded-md border px-2 text-sm font-medium ${declined === o.no ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {repair && (
        <p className="text-sm text-muted-foreground">
          {declined
            ? `Take only the ${rupees(price)} visit fee. No guarantee starts.`
            : `The service charge is your full labour. It already includes the ${rupees(price)} visit fee, so do not add it again.`}
        </p>
      )}
      {(
        [
          ["c-labor", "laborAmount", "Service charge (₹)", followTotal],
          ["c-parts", "partsAmount", "Parts amount (₹)", followTotal],
          ["c-collected", "amountCollected", "Cash collected from customer (₹)", () => setTypedCash(true)],
        ] as const
      )
        .filter(([, name]) => !declined || name === "amountCollected")
        .map(([id, name, label, onChange]) => (
          <Field key={id} id={id} label={label} labelClass="text-sm font-medium" className="gap-1.5" error={form.error(name)}>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              className="h-12 text-base"
              onFocus={(e) => e.target.select()}
              {...form.bind(id, name, { ...asNumber, onChange })}
            />
          </Field>
        ))}
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="h-12" onClick={onBack} disabled={saving}>
          Back
        </Button>
        <Button type="submit" className="h-12" disabled={saving}>
          {saving ? "Saving..." : "Complete"}
        </Button>
      </div>
    </form>
  );
}

function HandOverForm({ url, onSaved, onClose }: { url: string; onSaved: (job: JobDetail) => void; onClose: () => void }) {
  const form = useZodForm(ReassignRequestSchema, { reason: "" });
  const save = useSave<JobDetail>({
    fail: "Could not tell the office",
    onDone: (job, message) => {
      toast.success(message);
      onSaved(job);
      onClose();
    },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("POST", url, v))} className="grid gap-3" noValidate>
      <p className="text-sm text-muted-foreground">Tell the office why. They will reassign the job. You cannot cancel a job yourself.</p>
      <label htmlFor="hand-reason" className="text-sm font-medium">
        Reason
      </label>
      <Input className="h-12 text-base" maxLength={200} {...form.bind("hand-reason", "reason")} />
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="h-12" onClick={onClose} disabled={save.saving}>
          Back
        </Button>
        <Button type="submit" className="h-12" disabled={save.saving || form.watch("reason").trim().length < 3}>
          {save.saving ? "Sending..." : "Tell the office"}
        </Button>
      </div>
    </form>
  );
}

const DONE = { ARRIVING: "Marked as on the way", WORKING: "Work started", DELAYED: "Marked as pending", COMPLETED: "Job completed" } as const;

export default function JobPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { data: job, status, put } = useApi<JobDetail>(`/api/technician/jobs/${params.id}`, { fail: "Could not load the job", quiet: [404] });
  const [mode, setMode] = useState<Mode>(null);
  const [error, setError] = useState("");
  const [handOpen, setHandOpen] = useState(false);
  const [eta, setEta] = useState(30);

  const update = useSave<JobDetail>({
    fail: "Could not update the job",
    onDone: (saved) => {
      put(saved);
      // Starting work is one tap, not a form. Its answer must not close a form opened in the meantime.
      if (saved.status !== "WORKING") setMode(null);
      toast.success(DONE[saved.status as keyof typeof DONE] ?? "Saved");
    },
    onFail: setError,
  });
  const busy = update.saving;
  const send = (body: object) => {
    setError("");
    update.send("PUT", `/api/technician/jobs/${params.id}/status`, body);
  };

  if (status === 404) {
    return (
      <div className="py-10 text-center">
        <h1 className="mb-4 text-lg font-semibold">This job was not found</h1>
        <Button asChild variant="outline">
          <Link href="/technician">Back to jobs</Link>
        </Button>
      </div>
    );
  }
  if (!job)
    return (
      <Waiting>
        <p className="py-10 text-center text-muted-foreground">Loading...</p>
      </Waiting>
    );

  const can = (status: string) => job.nextStatuses.includes(status as never);
  const directions = mapsLinkFor(job);
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <Link href="/technician" className="lg:col-span-2 inline-flex min-h-[44px] items-center gap-1 text-sm text-blue-700">
        <MdArrowBack className="h-5 w-5" aria-hidden="true" /> Jobs
      </Link>

      <section className="rounded-lg border bg-background p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <JobStatusBadge status={job.status} />
          <span className="font-mono text-xs text-muted-foreground">{job.bookingRef}</span>
        </div>
        <div className="flex items-start gap-3">
          <CategoryBadge category={job.applianceCategory} size="h-10 w-10" iconSize="h-5 w-5" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold">
              {friendlyDay(job.date)}, {slotLabel(job.time)}
            </h1>
            <p className="font-medium">{job.serviceType}</p>
            <p className="text-sm text-muted-foreground">
              {CATEGORY_LABELS[job.applianceCategory]} ({job.applianceSubType})
            </p>
          </div>
        </div>
        {job.isWarrantyRedo && <p className="mt-2 text-sm font-medium text-green-700">Free re-service under guarantee</p>}
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {job.problem && (
            <>
              <dt className="text-muted-foreground">Problem</dt>
              <dd className="min-w-0 break-words font-medium">{job.problem}</dd>
            </>
          )}
          <dt className="text-muted-foreground">{isRepair(job.serviceType) ? "Visit fee" : "Price"}</dt>
          <dd>{rupees(job.price)}</dd>
          {job.confirmedArrivalAt && (
            <>
              <dt className="text-muted-foreground">Arrival time set</dt>
              <dd>
                {friendlyDay(new Date(job.confirmedArrivalAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }))}, {clockTime(job.confirmedArrivalAt)}
              </dd>
            </>
          )}
          {job.etaAt && job.status === "ARRIVING" && (
            <>
              <dt className="text-muted-foreground">Your ETA</dt>
              <dd>{clockTime(job.etaAt)}</dd>
            </>
          )}
          {job.technicianNotes && job.status === "DELAYED" && (
            <>
              <dt className="text-muted-foreground">Delay reason</dt>
              <dd>{job.technicianNotes}</dd>
            </>
          )}
          {job.status === "COMPLETED" && (
            <>
              {job.repairDeclined && (
                <>
                  <dt className="text-muted-foreground">Result</dt>
                  <dd>Customer did not go ahead</dd>
                </>
              )}
              <dt className="text-muted-foreground">Service charge</dt>
              <dd>{rupees(job.laborAmount)}</dd>
              <dt className="text-muted-foreground">Parts</dt>
              <dd>{rupees(job.partsAmount)}</dd>
              <dt className="text-muted-foreground">Collected</dt>
              <dd>{rupees(job.amountCollected ?? 0)}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="rounded-lg border bg-background p-4 shadow-sm">
        <h2 className="mb-1 font-semibold">Customer</h2>
        <p>{job.customerName}</p>
        {job.mobile ? (
          <>
            <p className="text-sm text-muted-foreground">
              {job.streetAddress}, {placeLabel(job.town, job.district)} {job.pincode}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Button asChild variant="outline" className="h-12">
                <a href={`tel:+91${job.mobile}`}>
                  <MdCall className="mr-2 h-5 w-5" aria-hidden="true" /> Call
                </a>
              </Button>
              {directions ? (
                <Button asChild variant="outline" className="h-12">
                  <a href={directions} target="_blank" rel="noopener noreferrer">
                    <MdDirections className="mr-2 h-5 w-5" aria-hidden="true" /> Directions
                  </a>
                </Button>
              ) : (
                <span />
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{placeLabel(job.town, job.district)}</p>
        )}
      </section>

      {job.nextStatuses.length > 0 && (
        <section className="rounded-lg border bg-background p-4 shadow-sm" aria-label="Update this job">
          {mode === null && (
            <div className="grid gap-3">
              {can("ARRIVING") && (
                <Button className="h-12 text-base" onClick={() => setMode("eta")}>
                  I&apos;m on my way
                </Button>
              )}
              {can("WORKING") && (
                <Button className="h-12 text-base" disabled={busy} onClick={() => send({ status: "WORKING" })}>
                  {job.status === "DELAYED" ? "Resume work" : "Start work"}
                </Button>
              )}
              {can("COMPLETED") && (
                <Button className="h-12 text-base" onClick={() => setMode("complete")}>
                  Complete job
                </Button>
              )}
              {can("DELAYED") && (
                <Button variant="outline" className="h-12 text-base" onClick={() => setMode("delay")}>
                  Job is taking longer
                </Button>
              )}
            </div>
          )}

          {mode === "eta" && (
            <div className="grid gap-3">
              <h2 className="font-semibold">When will you reach?</h2>
              <div className="flex flex-wrap gap-2">
                {ETA_CHOICES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={eta === m}
                    onClick={() => setEta(m)}
                    className={`min-h-[44px] rounded-md border px-4 text-sm font-medium ${eta === m ? "border-blue-700 bg-blue-700 text-white" : ""}`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" className="h-12" onClick={() => setMode(null)} disabled={busy}>
                  Back
                </Button>
                <Button className="h-12" disabled={busy} onClick={() => send({ status: "ARRIVING", etaMinutes: eta })}>
                  {busy ? "Saving..." : "Confirm"}
                </Button>
              </div>
            </div>
          )}

          {mode === "delay" && <DelayForm saving={busy} onBack={() => setMode(null)} onSend={send} />}
          {mode === "complete" && (
            <CompleteForm
              price={job.price}
              repair={isRepair(job.serviceType) && !job.isWarrantyRedo}
              saving={busy}
              onBack={() => setMode(null)}
              onSend={send}
            />
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
        </section>
      )}

      {job.reassignRequested ? (
        <section className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900" role="status">
          <p className="font-semibold">You told the office you cannot attend</p>
          <p className="mt-1">They will give this job to someone else. Until they do, it is still yours. Call the office if it is urgent.</p>
        </section>
      ) : (
        job.canRequestReassignment && (
          <section className="rounded-lg border bg-background p-4 shadow-sm">
            {!handOpen ? (
              <Button variant="outline" className="h-12 w-full text-base" onClick={() => setHandOpen(true)}>
                I can&apos;t attend this job
              </Button>
            ) : (
              <HandOverForm url={`/api/technician/jobs/${job.id}/reassign`} onSaved={put} onClose={() => setHandOpen(false)} />
            )}
          </section>
        )
      )}
    </div>
  );
}
