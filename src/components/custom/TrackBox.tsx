"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeIndianMobile, isValidIndianMobile } from "@/lib/phone";

// The number typed on the home page is handed to /track in this tab's storage, never in the address, where it would stay in the browser history.
export const TRACK_MOBILE_KEY = "track-mobile";

export function rememberTrackMobile(mobile: string): void {
  try {
    if (mobile) sessionStorage.setItem(TRACK_MOBILE_KEY, mobile);
  } catch {
    // Storage is blocked: the customer types the number again on the next screen.
  }
}

// Light blue box that asks for the mobile number. Used on the home page and at the top of /track.
export default function TrackBox({
  heading: Heading,
  wide,
  mobile,
  onMobileChange,
  onSearch,
  loading,
  error,
}: {
  heading: "h1" | "h2";
  // Text on the left and the number on the right, on a laptop.
  wide?: boolean;
  mobile: string;
  onMobileChange: (v: string) => void;
  onSearch: (mobile: string) => void;
  loading?: boolean;
  error?: string;
}) {
  const [invalid, setInvalid] = useState(false);
  const message = invalid ? "Enter the 10 digit mobile number you booked with" : error;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeIndianMobile(mobile);
    const ok = isValidIndianMobile(normalized);
    setInvalid(!ok);
    if (ok) onSearch(normalized);
  };

  return (
    <div className={`grid gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-5 ${wide ? "lg:grid-cols-[1fr_440px] lg:items-center lg:gap-8 lg:p-7" : ""}`}>
      <div>
        <Heading id="track-heading" className="section-title">
          Track service or claim guarantee
        </Heading>
        <p className="mt-1 text-sm text-slate-600">Enter the mobile number you booked with.</p>
      </div>
      <form onSubmit={onSubmit} noValidate>
        <div className="flex gap-2">
          <label htmlFor="track-mobile" className="sr-only">
            Mobile number
          </label>
          <Input
            id="track-mobile"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10 digit mobile number"
            className="h-12 min-w-0 flex-1 bg-white text-base"
            value={mobile}
            onChange={(e) => {
              setInvalid(false);
              onMobileChange(e.target.value);
            }}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? "track-error" : undefined}
          />
          <Button type="submit" disabled={loading} className="h-12 px-5 text-[15px] font-semibold">
            {loading ? "Checking..." : "Show"}
          </Button>
        </div>
        {message && (
          <p id="track-error" role="alert" className="mt-2 text-sm text-red-600">
            {message}
          </p>
        )}
      </form>
    </div>
  );
}

export function HomeTrackBox() {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const search = (number: string) => {
    rememberTrackMobile(number);
    router.push("/track");
  };
  return (
    <section aria-labelledby="track-heading" className="page">
      <TrackBox heading="h2" wide mobile={mobile} onMobileChange={setMobile} onSearch={search} />
    </section>
  );
}
