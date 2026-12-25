import { ratingColor } from "@/lib/ratingColor";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Droplets, Plug, Star, Wrench } from "lucide-react";
import ServiceDetailAddToCart from "@/components/custom/ServiceDetailAddToCart";
import Footer from "@/components/custom/footer";
import BrandsStrip from "@/components/custom/BrandsStrip";
import OurProfessionals from "@/components/custom/OurProfessionals";
import ReviewsSection from "@/components/custom/seo/ReviewsSection";
import FaqList from "@/components/custom/seo/FaqList";
import JsonLd from "@/components/custom/seo/JsonLd";
import { CATEGORY_LABELS, type ApplianceCategoryValue } from "@/constants/appliances";
import { knowledgeFor } from "@/content/applianceKnowledge";
import { stepsFor } from "@/content/serviceSteps";
import { CATEGORY_CONTENT, buildFaqs } from "@/constants/seoContent";
import { breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";
import { getStorefrontAreas, getStorefrontReviews, getStorefrontServices, getStorefrontTechnicians } from "@/lib/storefront";
import { groupPriceLabel, groupServices, ratingKey, type ServiceGroup } from "@/lib/serviceGroups";
import { isRepair } from "@/constants/problems";
import { durationRange } from "@/lib/words";

const FALLBACK_IMAGE = "/service_half1.jpeg";

type Props = { params: Promise<{ id: string }> };

async function loadGroup(id: string): Promise<{ group: ServiceGroup; allGroups: ServiceGroup[] } | null> {
  const services = await getStorefrontServices();
  const allGroups = groupServices(services);
  const group = allGroups.find((g) => g.serviceIds.includes(id));
  return group ? { group, allGroups } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadGroup((await params).id);
  if (!data) return {};
  const { group } = data;
  return {
    alternates: { canonical: `/services/${group.serviceIds[0]}` },
    title: `${group.serviceType} (${group.subTypes.join(" / ")})`,
    description: `${group.serviceType} for ${CATEGORY_LABELS[group.category]} at home. ${groupPriceLabel(group.prices)}${
      group.warrantyDays > 0 ? `, ${group.warrantyDays}-day guarantee` : ""
    }. Book online and track your booking with your mobile number.`,
  };
}

export default async function ServiceDetailsPage({ params }: Props) {
  const { id } = await params;
  const data = await loadGroup(id);
  if (!data) notFound();
  const { group } = data;

  const [areas, reviewsData, technicians] = await Promise.all([getStorefrontAreas(), getStorefrontReviews(), getStorefrontTechnicians()]);

  const categoryReviews = reviewsData.reviews.filter((r) => r.applianceCategory === group.category);
  const categorySummary = reviewsData.byCategory[group.category] ?? { count: 0, average: 0 };
  const rating = reviewsData.byService[ratingKey(group.category, group.serviceType)];
  const time = durationRange(group.durations);
  const categoryTechnicians = technicians.filter((t) => t.specializations.includes(group.category));
  const content = CATEGORY_CONTENT[group.category];
  const where = areas.map((a) => a.district).join(" & ") || "your area";
  const faqs = buildFaqs(
    where,
    areas.map((a) => a.district),
    group.category,
  );
  const info = knowledgeFor(group.category)?.services[group.serviceType];
  const baseSteps = stepsFor(group.serviceType);
  // The guarantee is part of the last step, with the days set on the service itself.
  const steps =
    group.warrantyDays > 0
      ? baseSteps.map((s, i) =>
          i === baseSteps.length - 1
            ? { ...s, title: "Test and guarantee", text: `${s.text} Your ${group.warrantyDays}-day guarantee starts once the work is done.` }
            : s,
        )
      : baseSteps;
  const isWallMounted = (["AC", "GEYSER"] as ApplianceCategoryValue[]).includes(group.category);
  const needs = [
    { Icon: Plug, text: "Power point access" },
    { Icon: Droplets, text: "Clear access to the appliance" },
    ...(isWallMounted ? [{ Icon: Wrench, text: "A ladder, for wall-mounted units" }] : []),
  ];
  const facts: { label: string; value: string; href?: string }[] = [
    ...(time ? [{ label: "Visit time", value: `About ${time}` }] : []),
    ...(group.warrantyDays > 0 ? [{ label: "Guarantee", value: `${group.warrantyDays} days`, href: "/guarantee-terms" }] : []),
    { label: "Pay in cash", value: "After the work" },
  ];

  return (
    <>
      <main className="sections">
        <JsonLd
          data={breadcrumbJsonLd([
            { name: "Home", path: "/home" },
            { name: CATEGORY_LABELS[group.category], path: "/home#services" },
            { name: group.serviceType, path: `/services/${group.serviceIds[0]}` },
          ])}
        />
        <JsonLd data={faqJsonLd(faqs)} />

        <div className="page">
          <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted-foreground">
            <Link href="/home" className="hover:underline">
              Home
            </Link>{" "}
            /{" "}
            <Link href={`/home?appliance=${group.category.toLowerCase()}#services`} className="hover:underline">
              {CATEGORY_LABELS[group.category]}
            </Link>{" "}
            / <span>{group.serviceType}</span>
          </nav>

          {/* Photo above the details on a phone, to their right on anything wider. */}
          <div className="overflow-hidden rounded-2xl border border-blue-100 bg-blue-50 md:grid md:grid-cols-2">
            <div className="relative aspect-[16/10] w-full bg-slate-100 md:order-2 md:aspect-auto md:min-h-[22rem]">
              <Image src={group.image || FALLBACK_IMAGE} alt="" fill sizes="(max-width: 768px) 100vw, 600px" className="object-cover" priority />
            </div>

            <div className="flex flex-col justify-center p-4 sm:p-5 lg:p-8">
              <h1 className="text-xl font-bold leading-tight text-slate-900 sm:text-2xl lg:text-3xl">
                {group.serviceType}
                {group.subTypes.length === 1 && <span className="font-normal text-slate-600"> ({group.subTypes[0]})</span>}
              </h1>

              {rating && (
                <p className="mt-1.5 flex items-center gap-1 text-sm text-slate-600">
                  <Star className={`h-4 w-4 shrink-0 fill-current ${ratingColor(rating.average)}`} aria-hidden="true" />
                  <span className="font-semibold text-slate-700">{rating.average.toFixed(1)}</span>
                  <span>
                    ({rating.count} {rating.count === 1 ? "review" : "reviews"})
                  </span>
                </p>
              )}

              {group.desc.length > 0 && (
                <ul className="mt-4 grid gap-2">
                  {group.desc.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-sm leading-snug text-slate-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5">
                <ServiceDetailAddToCart group={group} serviceId={id} />
              </div>

              {isRepair(group.serviceType) && (
                <p className="mt-3 text-[13px] leading-normal text-slate-600">
                  This price is the visit fee. If we do the repair, it is taken off your final bill. If you say no to the repair, you pay only this.
                </p>
              )}
            </div>
          </div>

          <dl className="mt-5 grid auto-cols-fr grid-flow-col divide-x lg:mt-6">
            {facts.map(({ label, value, href }) => (
              <div key={label} className="flex flex-col-reverse justify-end px-2.5 first:pl-0 last:pr-0 sm:px-5">
                <dt className="text-xs text-slate-600 sm:text-sm">
                  {href ? (
                    <Link href={href} className="tap text-blue-700 underline">
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </dt>
                <dd className="text-[13px] font-bold text-slate-900 sm:text-base">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section aria-labelledby="process-heading" className="page">
          <h2 id="process-heading" className="section-title mb-4">
            Our process
          </h2>
          <ol className={`grid gap-5 lg:gap-6 ${steps.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
            {steps.map((step, i) => (
              <li key={step.title} className="relative flex gap-3.5 sm:flex-col sm:gap-2.5">
                {/* Joins this number to the next one: downwards on a phone, sideways on anything wider. */}
                {i < steps.length - 1 && (
                  <span
                    className={`absolute -bottom-4 left-[13px] top-8 w-0.5 bg-blue-200 sm:-right-4 sm:bottom-auto sm:left-8 sm:top-[13px] sm:h-0.5 sm:w-auto lg:-right-5 ${
                      steps.length === 4 && i === 1 ? "sm:hidden lg:block" : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[13px] font-bold text-blue-700"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 pt-0.5 sm:pt-0">
                  <h3 className="font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.text}</p>
                  {step.photo && (
                    <div className="relative mt-3 aspect-[16/9] w-full overflow-hidden rounded-xl bg-slate-100">
                      <Image src={step.photo} alt="" fill sizes="(max-width: 640px) 100vw, 300px" className="object-cover" />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="page grid gap-8 md:grid-cols-2 md:gap-6">
          <section aria-labelledby="need-heading">
            <h2 id="need-heading" className="section-title mb-4">
              What we&apos;ll need from you
            </h2>
            <ul className="grid gap-2.5 text-sm text-slate-700">
              {needs.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="note-heading">
            <h2 id="note-heading" className="section-title mb-4">
              Please note
            </h2>
            <ul className="grid list-disc gap-1.5 pl-4 text-sm leading-relaxed text-slate-600">
              {group.warrantyDays > 0 && (
                <>
                  <li>If the same issue comes back within {group.warrantyDays} days, we fix it again at no extra charge.</li>
                  <li>The guarantee covers our work and the parts we supply, not parts you buy yourself.</li>
                </>
              )}
              {info?.notes.map((line) => (
                <li key={line}>{line}</li>
              ))}
              {!info && (
                <li>
                  {isRepair(group.serviceType)
                    ? "The exact repair cost depends on what the technician finds. You'll be told before any paid work starts."
                    : "If anything extra is needed, you'll be told the cost before any paid work starts."}
                </li>
              )}
            </ul>
          </section>
        </div>

        <BrandsStrip />
        <OurProfessionals technicians={categoryTechnicians} />
        <FaqList faqs={faqs} />
        <ReviewsSection reviews={categoryReviews} summary={categorySummary} heading={`${CATEGORY_LABELS[group.category]} customer reviews`} />
      </main>
      <Footer />
    </>
  );
}
