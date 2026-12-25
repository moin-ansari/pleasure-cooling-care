import type { Faq } from "@/constants/seoContent";

// Native <details> keeps every answer in the HTML for crawlers and works without JavaScript.
export default function FaqList({ faqs, title = "Frequently asked questions" }: { faqs: Faq[]; title?: string }) {
  return (
    <section aria-labelledby="faq-heading" className="page">
      <h2 id="faq-heading" className="section-title mb-4">
        {title}
      </h2>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {faqs.map((faq) => (
          <details key={faq.question} className="rounded-xl border bg-background p-4">
            <summary className="cursor-pointer font-medium marker:text-muted-foreground">{faq.question}</summary>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
