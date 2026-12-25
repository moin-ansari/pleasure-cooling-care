"use client";
import { ratingColor } from "@/lib/ratingColor";
import React, { useState } from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Star, X } from "lucide-react";
import { BsStar, BsStarFill } from "react-icons/bs";
import type { PublicReview, ReviewSummary } from "@/lib/domain/reviews";
import { Button } from "@/components/ui/button";

export function Stars({ value }: { value: number }) {
  return (
    <span className={`inline-flex ${ratingColor(value)}`} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (n <= Math.round(value) ? <BsStarFill key={n} aria-hidden="true" /> : <BsStar key={n} aria-hidden="true" />))}
    </span>
  );
}

const day = (iso: string) =>
  new Date(`${iso}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const FALLBACK_IMAGE = "/service_half1.jpeg";
const FIRST = 4;

const FIVE = [1, 2, 3, 4, 5];

// Fills the exact part of the row, so 4.6 does not look like a full 5.
function RatingStars({ value, className }: { value: number; className: string }) {
  const row = (color: string) => FIVE.map((n) => <Star key={n} className={`${className} shrink-0 ${color}`} aria-hidden="true" />);
  return (
    <span className="relative inline-flex w-max" role="img" aria-label={`${value} out of 5 stars`}>
      {row("fill-slate-200 text-slate-200")}
      <span className="absolute inset-y-0 left-0 flex overflow-hidden" style={{ width: `${(value / 5) * 100}%` }}>
        {row(`fill-current ${ratingColor(value)}`)}
      </span>
    </span>
  );
}

function ReviewCard({ review, className }: { review: PublicReview; className: string }) {
  return (
    <li className={`flex-col gap-3 rounded-2xl border bg-white p-4 lg:p-5 ${className}`}>
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
          <Image src={review.image || FALLBACK_IMAGE} alt="" fill sizes="56px" className="object-cover" />
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-[15px] font-semibold leading-snug text-slate-900">{review.serviceType}</p>
          <RatingStars value={review.rating} className="h-4 w-4" />
        </div>
      </div>
      {review.comment && <p className="break-words leading-normal text-slate-900">{review.comment}</p>}
      <p className="mt-auto flex flex-wrap justify-between gap-x-2 text-[13px] text-slate-500">
        <span>
          <span className="font-semibold text-slate-900">{review.customerName}</span> · Technician {review.technicianFirstName}
        </span>
        <time dateTime={review.date}>{day(review.date)}</time>
      </p>
    </li>
  );
}

// Every review in a window over the page, so the page itself stays short. It fills most of a phone screen from the bottom.
function AllReviews({
  reviews,
  summary,
  heading,
  open,
  onOpenChange,
}: {
  reviews: PublicReview[];
  summary?: ReviewSummary;
  heading: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const newestOnly = summary && summary.count > reviews.length;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col overflow-hidden rounded-t-2xl bg-slate-50 focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[85dvh] sm:w-[calc(100%-3rem)] sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-blue-100 bg-blue-50 px-4 py-3 sm:px-5 sm:py-4">
            <div>
              <Dialog.Title className="section-title">{heading}</Dialog.Title>
              {summary && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <RatingStars value={summary.average} className="h-4 w-4" />
                  {summary.average.toFixed(1)} from {summary.count} reviews
                  {newestOnly && `, newest ${reviews.length} shown`}
                </p>
              )}
            </div>
            <Dialog.Close
              aria-label="Close reviews"
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </div>
          {/* Can be focused so the arrow keys scroll it. */}
          <div tabIndex={0} role="group" aria-label="All reviews" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 focus:outline-none sm:p-5">
            <ul className="grid gap-3">
              {reviews.map((r) => (
                <ReviewCard key={r.id} review={r} className="flex" />
              ))}
            </ul>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Real, public customer reviews only, newest first. Renders nothing until there is at least one.
// With facts (the home page) the rating and facts sit in a light blue panel beside the reviews.
export default function ReviewsSection({
  reviews,
  summary,
  heading = "What our customers say",
  facts,
}: {
  reviews: PublicReview[];
  summary?: ReviewSummary;
  heading?: string;
  facts?: { label: string; value: string }[];
}) {
  const [open, setOpen] = useState(false);
  if (reviews.length === 0) return null;

  // A phone shows one review fewer than a tablet or laptop.
  const more = reviews.length > FIRST;
  const onlyPhoneHasMore = reviews.length === FIRST;
  const showAll = () => setOpen(true);
  const count = summary && `${summary.count} ${summary.count === 1 ? "review" : "reviews"}`;

  const cards = (
    <ul className={`grid gap-3 lg:gap-4 ${reviews.length > 1 ? "sm:grid-cols-2" : facts ? "" : "max-w-[45rem]"} ${reviews.length > 2 ? "" : "content-start"}`}>
      {reviews.slice(0, FIRST).map((r, i) => (
        <ReviewCard key={r.id} review={r} className={i === FIRST - 1 ? "hidden sm:flex" : "flex"} />
      ))}
    </ul>
  );

  const all = <AllReviews reviews={reviews} summary={summary} heading={heading} open={open} onOpenChange={setOpen} />;

  if (facts && summary) {
    return (
      <section aria-labelledby="reviews-heading" className="page grid gap-3 lg:grid-cols-[345px_1fr] lg:gap-4">
        <div className="flex flex-col rounded-2xl border border-blue-100 bg-blue-50 p-5 lg:p-7">
          <h2 id="reviews-heading" className="section-title">
            {heading}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-3.5 lg:mt-6">
            <p className="text-6xl font-bold leading-none tracking-tight text-primary lg:text-7xl">{summary.average.toFixed(1)}</p>
            <div>
              <RatingStars value={summary.average} className="h-5 w-5 lg:h-6 lg:w-6" />
              <p className="text-sm text-slate-600">{count}</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-[auto_auto_auto] justify-between gap-3 border-t border-blue-100 pt-4 sm:grid-cols-3 sm:justify-normal lg:mt-6 lg:grid-cols-1 lg:pt-5">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col-reverse justify-end lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-slate-600 lg:text-sm">{f.label}</dt>
                <dd className="font-bold text-slate-900">{f.value}</dd>
              </div>
            ))}
          </dl>
          {more && (
            <div className="mt-auto hidden pt-6 lg:block">
              <Button size="lg" className="w-full" onClick={showAll}>
                Show more reviews
              </Button>
            </div>
          )}
        </div>
        {cards}
        {(more || onlyPhoneHasMore) && (
          <Button variant="outline" size="lg" className={`text-primary ${more ? "lg:hidden" : "sm:hidden"}`} onClick={showAll}>
            Show more reviews
          </Button>
        )}
        {all}
      </section>
    );
  }

  return (
    <section aria-labelledby="reviews-heading" className="page">
      <h2 id="reviews-heading" className={`section-title ${count ? "mb-1" : "mb-4"}`}>
        {heading}
      </h2>
      {summary && (
        <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <RatingStars value={summary.average} className="h-4 w-4" />
          <span>
            {summary.average.toFixed(1)} from {count}
          </span>
        </p>
      )}
      {cards}
      {(more || onlyPhoneHasMore) && (
        <div className={`mt-4 flex ${more ? "" : "sm:hidden"}`}>
          <Button variant="outline" size="lg" className="w-full text-primary sm:w-auto" onClick={showAll}>
            Show more reviews
          </Button>
        </div>
      )}
      {all}
    </section>
  );
}
