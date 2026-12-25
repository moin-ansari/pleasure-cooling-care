"use client";
import { ratingColor } from "@/lib/ratingColor";
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MAX_BOOKING_DAYS_AHEAD, MIN_LEAD_MINUTES, TIME_SLOTS } from "@/constants/booking";
import { addDaysToDateString, istDateString, istMinutesOfDay, slotToMinutes } from "@/lib/time";
import TrackBox, { TRACK_MOBILE_KEY } from "@/components/custom/TrackBox";
import { PastBookingRow, VisitCard, visitDate, type CardActions } from "@/components/custom/TrackedBookingCard";
import Footer from "@/components/custom/footer";
import { BUSINESS } from "@/constants/business";
import type { TrackedBooking } from "@/lib/domain/bookings";
import { slotLabel } from "@/lib/words";

// The reference is asked for, never shown: a phone number alone must not be enough to change someone's booking.
function ReferenceField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        Booking reference
      </label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="PCC-AB12CD"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={20}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        You got it when you booked. Lost it? Call us on{" "}
        <a className="underline" href={`tel:+91${BUSINESS.phone}`}>
          {BUSINESS.phone}
        </a>
        .
      </p>
    </div>
  );
}

const hasReference = (v: string) => v.replace(/[^a-z0-9]/gi, "").length >= 6;

// Shown until a number is entered.
const CAN_DO = [
  ["See your visit", "Status, time and the name of your technician."],
  ["Change or cancel", "Move the visit to a better time, or cancel it."],
  ["Claim your guarantee", "Same problem under guarantee? We fix it free."],
];

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="mt-6 lg:mt-7">
      <h2 className="mb-3 text-lg font-bold text-slate-900">
        {title} <span className="font-medium text-slate-500">({count})</span>
      </h2>
      {children}
    </section>
  );
}

export default function TrackPage() {
  const [mobile, setMobile] = useState("");
  const [bookings, setBookings] = useState<TrackedBooking[] | null>(null);
  const [searchedMobile, setSearchedMobile] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toCancel, setToCancel] = useState<TrackedBooking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [reference, setReference] = useState("");
  const [toClaim, setToClaim] = useState<TrackedBooking | null>(null);
  const [issue, setIssue] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState("");
  const [toReview, setToReview] = useState<TrackedBooking | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const [toMove, setToMove] = useState<TrackedBooking | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState("");
  const today = istDateString();
  const slots = newDate === today ? TIME_SLOTS.filter((t) => slotToMinutes(t) >= istMinutesOfDay() + MIN_LEAD_MINUTES) : [...TIME_SLOTS];

  const lookup = async (number: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/bookings/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: number }),
      });
      const json = await res.json();
      if (json.status === "success") {
        setBookings(json.data);
        setSearchedMobile(number);
      } else {
        setBookings(null);
        setError(json.message || "Could not find your bookings");
      }
    } catch {
      setBookings(null);
      setError("Could not connect. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // A number typed on the home page arrives here and is looked up at once.
  useEffect(() => {
    let given: string | null = null;
    try {
      given = sessionStorage.getItem(TRACK_MOBILE_KEY);
      sessionStorage.removeItem(TRACK_MOBILE_KEY);
    } catch {
      // Storage is blocked: the customer types the number here.
    }
    if (!given) return;
    setMobile(given);
    lookup(given);
  }, []);

  const start = (setError: (v: string) => void) => {
    setError("");
    setReference("");
  };
  const actions: CardActions = {
    onMove: (b) => {
      start(setMoveError);
      setNewDate(b.date > today ? b.date : addDaysToDateString(today, 1));
      setNewTime(b.time);
      setToMove(b);
    },
    onCancel: (b) => {
      start(setCancelError);
      setToCancel(b);
    },
    onClaim: (b) => {
      start(setClaimError);
      setToClaim(b);
    },
    onReview: (b) => {
      start(setReviewError);
      setStars(0);
      setToReview(b);
    },
  };
  // Showing the bookings hides the number box, and "Change number" brings it back. The cursor follows, so it is never lost.
  const shown = bookings !== null;
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const wasShown = useRef(false);
  useEffect(() => {
    if (shown) summaryRef.current?.focus({ preventScroll: true });
    else if (wasShown.current) document.getElementById("track-mobile")?.focus();
    wasShown.current = shown;
  }, [shown]);

  const coming = bookings?.filter((b) => b.status !== "COMPLETED" && b.status !== "CANCELLED") ?? [];
  const past = [
    { title: "Services done", list: bookings?.filter((b) => b.status === "COMPLETED") ?? [] },
    { title: "Cancelled", list: bookings?.filter((b) => b.status === "CANCELLED") ?? [] },
  ].filter((g) => g.list.length > 0);

  const cancel = async () => {
    if (!toCancel) return;
    setCancelling(true);
    setCancelError("");
    try {
      const res = await fetch("/api/bookings/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingRef: reference, bookingId: toCancel.id, mobile: searchedMobile }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success("Booking cancelled");
        setToCancel(null);
        await lookup(searchedMobile);
      } else {
        setCancelError(json.message || "Could not cancel");
      }
    } catch {
      setCancelError("Could not cancel. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  const move = async () => {
    if (!toMove) return;
    setMoving(true);
    setMoveError("");
    try {
      const res = await fetch("/api/bookings/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingRef: reference, bookingId: toMove.id, mobile: searchedMobile, date: newDate, time: newTime }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success("Visit time changed. We will confirm it soon.");
        setToMove(null);
        await lookup(searchedMobile);
      } else {
        setMoveError(json.message || "Could not change the time");
      }
    } catch {
      setMoveError("Could not change the time. Please try again.");
    } finally {
      setMoving(false);
    }
  };

  const review = async () => {
    if (!toReview) return;
    setReviewing(true);
    setReviewError("");
    try {
      const res = await fetch("/api/bookings/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingRef: reference, bookingId: toReview.id, mobile: searchedMobile, rating: stars, comment: comment || undefined }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message);
        setToReview(null);
        setStars(0);
        setComment("");
        await lookup(searchedMobile);
      } else {
        setReviewError(json.message || "Could not save your review");
      }
    } catch {
      setReviewError("Could not save your review. Please try again.");
    } finally {
      setReviewing(false);
    }
  };

  const claim = async () => {
    if (!toClaim) return;
    setClaiming(true);
    setClaimError("");
    try {
      const res = await fetch("/api/bookings/warranty-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingRef: reference, bookingId: toClaim.id, mobile: searchedMobile, issue }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message);
        setToClaim(null);
        setIssue("");
        await lookup(searchedMobile);
      } else {
        setClaimError(json.message || "Could not send your claim");
      }
    } catch {
      setClaimError("Could not send your claim. Please try again.");
    } finally {
      setClaiming(false);
    }
  };

  return (
    <>
      <main className="page min-h-[70vh] py-6 lg:py-10">
        {shown ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 lg:px-5">
            <h1 ref={summaryRef} tabIndex={-1} className="text-[13px] text-slate-600 outline-none">
              Bookings for{" "}
              <span className="block text-lg font-bold leading-snug text-slate-900">
                {searchedMobile.slice(0, 5)} {searchedMobile.slice(5)}
              </span>
            </h1>
            <button type="button" onClick={() => setBookings(null)} className="tap shrink-0 text-sm font-semibold text-blue-700 hover:underline">
              Change number
            </button>
          </div>
        ) : (
          <>
            <TrackBox heading="h1" wide mobile={mobile} onMobileChange={setMobile} onSearch={lookup} loading={loading} error={error} />
            <ul className="mt-6 grid gap-4 md:grid-cols-3 md:gap-8">
              {CAN_DO.map(([title, text]) => (
                <li key={title}>
                  <h2 className="text-[15px] font-bold text-slate-900">{title}</h2>
                  <p className="text-sm text-slate-600">{text}</p>
                </li>
              ))}
            </ul>
          </>
        )}

        {bookings !== null && bookings.length === 0 && (
          <p className="mt-6 text-slate-600">
            No bookings found for this number. If you just booked, please check the number or call us on{" "}
            <a className="underline" href={`tel:+91${BUSINESS.phone}`}>
              {BUSINESS.phone}
            </a>
            .
          </p>
        )}

        {coming.length > 0 && (
          <Group title="Coming up" count={coming.length}>
            <ul className="grid items-start gap-3 lg:grid-cols-2">
              {coming.map((b) => (
                <VisitCard key={b.id} booking={b} {...actions} />
              ))}
            </ul>
          </Group>
        )}

        {past.map(({ title, list }) => (
          <Group key={title} title={title} count={list.length}>
            <ul className="divide-y rounded-2xl border bg-white">
              {list.map((b) => (
                <PastBookingRow key={b.id} booking={b} {...actions} />
              ))}
            </ul>
          </Group>
        ))}

        <AlertDialog open={toReview !== null}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>How was the service?</AlertDialogTitle>
              <AlertDialogDescription>
                {toReview?.serviceType} by {toReview?.technicianFirstName ?? "our technician"}. Your name and review will be shown on our website.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="grid gap-3">
              <ReferenceField id="review-reference" value={reference} onChange={setReference} />
              <div role="radiogroup" aria-label="Rating" className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                    onClick={() => setStars(n)}
                    className={`h-11 w-11 rounded-md border text-2xl leading-none ${n <= stars ? ratingColor(stars) : "text-gray-300"}`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="review-comment" className="text-sm font-medium">
                  Comment (optional)
                </label>
                <textarea
                  id="review-comment"
                  className="rounded-md border bg-background px-3 py-2 text-sm"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={500}
                  rows={3}
                />
              </div>
              {reviewError && (
                <p role="alert" className="text-sm text-red-600">
                  {reviewError}
                </p>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setToReview(null)} disabled={reviewing}>
                Close
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  review();
                }}
                disabled={reviewing || stars === 0 || !hasReference(reference)}
              >
                {reviewing ? "Sending..." : "Submit review"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={toClaim !== null}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Claim your guarantee</AlertDialogTitle>
              <AlertDialogDescription>{toClaim?.serviceType}. Tell us what is wrong. If it is covered, we fix it free.</AlertDialogDescription>
            </AlertDialogHeader>
            <ReferenceField id="claim-reference" value={reference} onChange={setReference} />
            <div className="grid gap-1.5">
              <label htmlFor="claim-issue" className="text-sm font-medium">
                What is the problem?
              </label>
              <textarea
                id="claim-issue"
                className="rounded-md border bg-background px-3 py-2 text-sm"
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
                maxLength={500}
                rows={4}
                aria-describedby={claimError ? "claim-error" : undefined}
              />
              {claimError && (
                <p id="claim-error" role="alert" className="text-sm text-red-600">
                  {claimError}
                </p>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setToClaim(null)} disabled={claiming}>
                Close
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  claim();
                }}
                disabled={claiming || issue.trim().length < 10 || !hasReference(reference)}
              >
                {claiming ? "Sending..." : "Send claim"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={toMove !== null}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Change your visit</AlertDialogTitle>
              <AlertDialogDescription>
                {toMove?.serviceType}, now on {toMove && visitDate(toMove.date)}, {toMove && slotLabel(toMove.time)}. We will confirm a technician for the new
                time.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid content-start gap-1.5">
                <label htmlFor="move-date" className="text-sm font-medium">
                  New date
                </label>
                <Input
                  id="move-date"
                  type="date"
                  min={today}
                  max={addDaysToDateString(today, MAX_BOOKING_DAYS_AHEAD)}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>
              <div className="grid content-start gap-1.5">
                <label htmlFor="move-time" className="text-sm font-medium">
                  New time
                </label>
                <select
                  id="move-time"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={slots.some((t) => t === newTime) ? newTime : ""}
                  onChange={(e) => setNewTime(e.target.value)}
                >
                  <option value="">{slots.length ? "Choose a time" : "No slots left today"}</option>
                  {slots.map((t) => (
                    <option key={t} value={t}>
                      {slotLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <ReferenceField id="move-reference" value={reference} onChange={setReference} />
            {moveError && (
              <p role="alert" className="text-sm text-red-600">
                {moveError}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setToMove(null)} disabled={moving}>
                Keep this time
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  move();
                }}
                disabled={moving || !newDate || !slots.some((t) => t === newTime) || !hasReference(reference)}
              >
                {moving ? "Saving..." : "Change visit"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={toCancel !== null}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
              <AlertDialogDescription>
                {toCancel?.serviceType} on {toCancel && visitDate(toCancel.date)}, {toCancel && slotLabel(toCancel.time)}. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ReferenceField id="cancel-reference" value={reference} onChange={setReference} />
            {cancelError && (
              <p role="alert" className="text-sm text-red-600">
                {cancelError}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setToCancel(null)} disabled={cancelling}>
                Keep booking
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  cancel();
                }}
                disabled={cancelling || !hasReference(reference)}
              >
                {cancelling ? "Cancelling..." : "Yes, cancel"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
      <Footer />
    </>
  );
}
