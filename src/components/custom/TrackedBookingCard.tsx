import { ratingColor } from "@/lib/ratingColor";
import React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryImage } from "@/components/custom/categoryIcons";
import { type BookingStatusValue } from "@/constants/booking";
import { isRepair } from "@/constants/problems";
import type { TrackedBooking } from "@/lib/domain/bookings";
import { rupees } from "@/lib/money";
import { serviceLabel, slotLabel } from "@/lib/words";

// The steps of a visit, in order. A delayed one has left this line, so it shows a label instead.
const STEPS: { status: BookingStatusValue; name: string }[] = [
  { status: "NEW", name: "Booked" },
  { status: "CONFIRMED", name: "Confirmed" },
  { status: "ARRIVING", name: "On the way" },
  { status: "WORKING", name: "Working" },
];

const longDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export const visitDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const arrival = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const day = (iso: string) => longDate(new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));

export interface CardActions {
  onMove: (b: TrackedBooking) => void;
  onCancel: (b: TrackedBooking) => void;
  onClaim: (b: TrackedBooking) => void;
  onReview: (b: TrackedBooking) => void;
}

function Guarantee({ warranty }: { warranty: NonNullable<TrackedBooking["warranty"]> }) {
  const { claim, daysLeft, totalDays, expiresAt } = warranty;
  if (claim?.status === "PENDING")
    return (
      <div>
        <p className="font-semibold text-blue-700">Claim sent</p>
        <p className="text-[13px] text-slate-600">We are checking it and will message you</p>
      </div>
    );
  if (claim?.status === "APPROVED")
    return (
      <div>
        <p className="font-semibold text-emerald-700">Claim approved</p>
        <p className="text-[13px] text-slate-600">Your free re-service is in this list</p>
      </div>
    );
  if (daysLeft <= 0) return <p className="text-slate-600">Guarantee ended on {day(expiresAt)}</p>;
  return (
    <div className="min-w-[6.5rem] max-w-56 flex-1">
      <p className="font-semibold text-emerald-700">
        {daysLeft} {daysLeft === 1 ? "day" : "days"} of guarantee left
      </p>
      {totalDays !== null && totalDays > 0 && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (daysLeft / totalDays) * 100)}%` }} />
        </div>
      )}
      <p className="mt-1 text-[13px] text-slate-600">Until {day(expiresAt)}</p>
      {claim?.status === "REJECTED" && <p className="text-[13px] text-slate-600">Last claim declined: {claim.rejectReason}</p>}
    </div>
  );
}

// Photo, name and price of the service, with the details of this booking below the name.
function Head({ booking: b, children }: { booking: TrackedBooking; children: React.ReactNode }) {
  const amount = b.bill ? b.bill.paid : b.price;
  const free = b.isWarrantyRedo && amount === 0;
  return (
    <div className="flex gap-3">
      <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-lg bg-slate-50 p-1">
        <CategoryImage category={b.applianceCategory} />
      </div>
      <div className="min-w-0 flex-1 text-sm text-slate-600">
        <h3 className="text-[15px] font-bold leading-snug text-slate-900">{serviceLabel(b.serviceType, b.applianceCategory, b.applianceSubType)}</h3>
        {children}
        {b.isWarrantyRedo && <p className="font-medium text-emerald-700">Free re-service under your guarantee</p>}
      </div>
      {b.status !== "CANCELLED" && (
        <div className="shrink-0 text-right">
          <p className="text-base font-bold leading-snug text-slate-900">{free ? "Free" : rupees(amount)}</p>
          {!free && <p className="text-xs text-slate-600">{b.bill ? "You paid" : isRepair(b.serviceType) ? "Visit fee" : "Price"}</p>}
        </div>
      )}
    </div>
  );
}

function VisitSteps({ status }: { status: BookingStatusValue }) {
  const at = STEPS.findIndex((s) => s.status === status);
  if (at < 0) return <p className="mt-3 inline-block rounded-full bg-orange-100 px-3 py-1 text-[13px] font-semibold text-orange-800">Delayed</p>;
  return (
    <div
      role="img"
      aria-label={`${STEPS[at].name}, step ${at + 1} of ${STEPS.length}`}
      className="mt-4 grid grid-cols-4 text-center text-xs font-semibold max-[359px]:text-[11px]"
    >
      {STEPS.map(({ name }, i) => (
        <div key={name} className={`relative ${i <= at ? "text-slate-900" : "text-slate-500"}`}>
          {i > 0 && <span className={`absolute left-[calc(-50%+17px)] right-[calc(50%+17px)] top-3 h-0.5 ${i <= at ? "bg-blue-700" : "bg-slate-200"}`} />}
          <span
            className={`mx-auto mb-1 flex h-[26px] w-[26px] items-center justify-center rounded-full ${i <= at ? "bg-blue-700 text-white" : "bg-slate-100"}`}
          >
            {i < at ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
          </span>
          {name}
        </div>
      ))}
    </div>
  );
}

// A visit still to come: when, how far along it is, and the buttons to change it.
export function VisitCard({ booking: b, onMove, onCancel }: { booking: TrackedBooking } & Pick<CardActions, "onMove" | "onCancel">) {
  // The promised arrival matters until the technician is there.
  const promised = b.status === "CONFIRMED" || b.status === "ARRIVING" ? b.confirmedArrivalAt : null;
  return (
    <li className="rounded-2xl border border-blue-200 bg-white p-4">
      <Head booking={b}>
        <p>{[b.technicianFirstName && `Technician ${b.technicianFirstName}`, b.district].filter(Boolean).join(", ")}</p>
      </Head>
      <p className="mt-3 text-[13px] text-slate-600">
        {promised ? "Arriving" : "Visit"}{" "}
        <span className="block text-lg font-bold leading-snug text-slate-900">
          {promised ? arrival(promised) : `${visitDate(b.date)}, ${slotLabel(b.time)}`}
        </span>
      </p>
      <VisitSteps status={b.status} />
      {(b.canReschedule || b.canCancel) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {b.canReschedule && (
            <Button variant="outline" className="tap h-10 px-3.5" onClick={() => onMove(b)}>
              Change time
            </Button>
          )}
          {b.canCancel && (
            <Button variant="outline" className="tap h-10 px-3.5 text-red-600" onClick={() => onCancel(b)}>
              Cancel
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

// A finished or cancelled booking, as one row of a list: what was paid, the guarantee and the review.
export function PastBookingRow({ booking: b, onClaim, onReview }: { booking: TrackedBooking } & Pick<CardActions, "onClaim" | "onReview">) {
  const rate = b.canReview && (
    <button type="button" onClick={() => onReview(b)} className="tap shrink-0 text-sm font-semibold text-blue-700 hover:underline">
      Rate technician
    </button>
  );
  // The rating link shares the guarantee row unless the claim button is there.
  const rateInRow = !!b.warranty && !b.warranty.canClaim;

  return (
    <li className="p-4">
      <Head booking={b}>
        <p>{[longDate(b.date), b.technicianFirstName && `Technician ${b.technicianFirstName}`].filter(Boolean).join(", ")}</p>
        {b.bill?.declined && <p>Repair not done, only the visit fee</p>}
        {b.bill && !b.bill.declined && b.bill.parts > 0 && (
          <p>
            Service {rupees(b.bill.service)} + parts {rupees(b.bill.parts)}
          </p>
        )}
        {b.review && (
          <p>
            Your review:{" "}
            <span role="img" aria-label={`${b.review.rating} out of 5 stars`} className={ratingColor(b.review.rating)}>
              {"★".repeat(b.review.rating)}
              {"☆".repeat(5 - b.review.rating)}
            </span>
            {b.review.comment ? ` "${b.review.comment}"` : ""}
          </p>
        )}
        {!rateInRow && rate && <div className="mt-0.5">{rate}</div>}
      </Head>
      {b.warranty && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm sm:pl-16">
          <Guarantee warranty={b.warranty} />
          {b.warranty.canClaim ? (
            <Button className="tap h-auto min-h-10 max-w-full whitespace-normal px-3.5 text-sm font-semibold sm:shrink-0" onClick={() => onClaim(b)}>
              Claim guarantee
            </Button>
          ) : (
            rate
          )}
        </div>
      )}
    </li>
  );
}
