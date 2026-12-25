import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Gift, MessageCircleHeart, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import Footer from "@/components/custom/footer";
import { BUSINESS, REFER_ENABLED } from "@/constants/business";

export const metadata: Metadata = {
  title: "Refer and earn",
  description: `Refer a friend to ${BUSINESS.name} and both of you save on your next service. The full program is coming soon.`,
  alternates: { canonical: "/refer" },
};

const STEPS = [
  { Icon: MessageCircleHeart, title: "Tell a friend", text: "Share our number with someone who needs an AC, fridge, washing machine or geyser serviced." },
  { Icon: Sparkles, title: "They book with us", text: "They mention you when they call or book, and get their appliance fixed the same way you did." },
  {
    Icon: Gift,
    title: "You both save",
    text: "The reward is not ready yet. Once it is, this page will show how much you save and how you get it.",
  },
];

export default function ReferPage() {
  if (!REFER_ENABLED) redirect("/home");
  return (
    <>
      <main className="page-read py-6 lg:py-10 lg:min-h-[65vh]">
        <h1 className="mb-2 text-center text-3xl font-bold text-slate-900">Refer and earn</h1>
        <p className="mb-8 text-center text-muted-foreground">
          Refer a friend or family member and you will both save on your next service. We are still working out the details.
        </p>
        <ul className="grid gap-4">
          {STEPS.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-lg border bg-background p-4 shadow-sm">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-blue-700" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Have a friend who needs us right now? Just have them{" "}
          <a href={`tel:+91${BUSINESS.phone}`} className="text-blue-700 underline">
            call us
          </a>{" "}
          or{" "}
          <Link href="/home#services" className="text-blue-700 underline">
            book online
          </Link>
          .
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild>
            <Link href="/home">Back to home</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </>
  );
}
