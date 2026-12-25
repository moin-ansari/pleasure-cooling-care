"use client";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import StorefrontTopBar from "@/components/custom/StorefrontTopBar";
import type { ApplianceCategoryValue } from "@/constants/appliances";
import type { ServiceAreaItem } from "@/lib/domain/serviceAreas";

interface Slide {
  category: ApplianceCategoryValue;
  image: string;
  headline: string;
  subtext: string;
}

// The photos are all exactly 2000x750 (8:3) — locking the banner to that same ratio means the whole photo
// always shows, full width, with the height following naturally from it (never cropped, never a fixed box).
const IMAGE_RATIO = "aspect-[8/3]";

const SLIDES: Slide[] = [
  { category: "GEYSER", image: "/images/hero/geyser.webp", headline: "Hot water, right on time", subtext: "Geyser repair at your home." },
  {
    category: "WASHING_MACHINE",
    image: "/images/hero/washing-machine.webp",
    headline: "Laundry day, sorted",
    subtext: "Washing machine repair at your home.",
  },
  { category: "REFRIGERATOR", image: "/images/hero/refrigerator.webp", headline: "Keep it fresh, always", subtext: "Refrigerator repair at your home." },
  { category: "AC", image: "/images/hero/ac.webp", headline: "Beat the heat, stay cool", subtext: "AC repair, service & installation." },
];

const SLIDE_MS = 5000;

// Full-bleed hero: a slowly-rotating carousel of the owner's own appliance photos at their real aspect
// ratio (nothing cropped), no scrim over the image — the photos already leave light, empty copy-space —
// so text sits directly on the photo in blue, matching the brand rather than a white-on-dark overlay.
const HeroSection = ({ areas = [] }: { areas?: ServiceAreaItem[] }) => {
  const [active, setActive] = useState(0);
  // The other photos wait until the page has settled, so the first one is not slowed down by pictures nobody sees yet.
  // Stops for good once somebody picks a slide, and never starts for people who ask their phone for less movement.
  const [moving, setMoving] = useState(true);
  const [showRest, setShowRest] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShowRest(true), SLIDE_MS / 2);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!moving || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => setActive((active + 1) % SLIDES.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [active, moving]);

  return (
    <div className="lg:page lg:pt-6">
      <div className={`relative w-full ${IMAGE_RATIO} grid`}>
        {/* Only the photos are cut to the box: the "Where we serve" window may hang below it, and large text makes the box taller. */}
        <div className="absolute inset-0 overflow-hidden lg:rounded-2xl">
          {SLIDES.map(
            (slide, i) =>
              (i === 0 || i === active || showRest) && (
                <Image
                  key={slide.category}
                  src={slide.image}
                  alt=""
                  fill
                  priority={i === 0}
                  sizes="(min-width: 1024px) 1200px, 100vw"
                  className={`object-cover transition-opacity duration-[1500ms] ease-in-out ${i === active ? "opacity-100" : "opacity-0"}`}
                />
              ),
          )}
        </div>

        <div className="relative flex flex-col justify-between px-3 py-1.5 sm:px-6 sm:py-3 lg:p-8">
          <StorefrontTopBar areas={areas} compact tone="dark" />

          <div>
            <h1 className="text-sm font-bold leading-tight text-blue-900 sm:text-2xl lg:text-4xl">{SLIDES[active].headline}</h1>
            <p className="text-[11px] leading-tight text-blue-800 sm:mt-1 sm:text-base lg:mt-2 lg:text-lg">{SLIDES[active].subtext}</p>
            <Link
              href="#services"
              className="tap inline-flex min-h-6 items-center gap-1 text-xs font-semibold text-blue-900 underline-offset-4 hover:underline sm:mt-1 sm:text-sm lg:mb-3 lg:mt-4 lg:rounded-md lg:bg-blue-700 lg:px-5 lg:py-2.5 lg:text-base lg:text-white lg:hover:bg-blue-800 lg:hover:no-underline"
            >
              Book now <span aria-hidden="true">&rarr;</span>
            </Link>

            <div className="relative z-10 -mb-2.5 -ml-1 flex" role="tablist" aria-label="Hero slides">
              {SLIDES.map((slide, i) => (
                <button
                  key={slide.category}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  aria-label={`Show ${slide.category.toLowerCase().replace("_", " ")} slide`}
                  onClick={() => {
                    setMoving(false);
                    setActive(i);
                  }}
                  className="flex h-6 w-6 items-center justify-center"
                >
                  <span className={`h-1 rounded-full transition-all ${i === active ? "w-4 bg-blue-900" : "w-1 bg-blue-900/40"}`} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroSection;
