import { CATEGORY_LABELS, type ApplianceCategoryValue } from "@/constants/appliances";
import { APPLIANCE_KNOWLEDGE } from "@/content/applianceKnowledge";
import { stepsFor } from "@/content/serviceSteps";

export interface KnowledgePiece {
    // Stays the same while the topic exists, so a changed piece can replace its old copy.
    id: string;
    category: ApplianceCategoryValue;
    topic: "type" | "problem" | "service" | "part" | "care" | "question";
    title: string;
    // Makes sense on its own: it always names the appliance.
    text: string;
}

const slug = (s: string) =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
const line = (label: string, items: string[]) => (items.length ? `${label}: ${items.map((i) => i.replace(/\.$/, "")).join("; ")}.` : "");

// The appliance knowledge as small separate texts, ready to be searched. Prices are not here: read them from the services.
export function knowledgePieces(): KnowledgePiece[] {
    return (Object.keys(APPLIANCE_KNOWLEDGE) as (keyof typeof APPLIANCE_KNOWLEDGE)[]).flatMap((category) => {
        const k = APPLIANCE_KNOWLEDGE[category];
        const name = CATEGORY_LABELS[category];
        const piece = (topic: KnowledgePiece["topic"], title: string, parts: string[]): KnowledgePiece => ({
            id: `${slug(category)}:${topic}:${slug(title)}`,
            category,
            topic,
            title: `${name}: ${title}`,
            text: [`${name}: ${title.replace(/[.?]$/, "")}.`, ...parts].filter(Boolean).join("\n"),
        });
        return [
            ...k.types.map((t) => piece("type", t.name, [t.about])),
            ...k.problems.map((p) =>
                piece("problem", p.name, [
                    p.danger ? `Safety: ${p.danger}` : "",
                    `Signs: ${p.signs}`,
                    line("Likely causes", p.causes),
                    line("What the customer can check first", p.tryFirst),
                    `What we do: ${p.fix}`,
                ]),
            ),
            ...Object.entries(k.services).map(([title, s]) =>
                piece("service", title, [
                    s.summary,
                    line("Included", s.included),
                    line(
                        "Steps",
                        stepsFor(title).map((x) => `${x.title}, ${x.text}`),
                    ),
                    line("Notes", s.notes),
                ]),
            ),
            piece(
                "part",
                "Main parts",
                k.parts.map((p) => `${p.name}: ${p.job}`),
            ),
            piece("care", "Care tips", k.care),
            ...k.faqs.map((f) => piece("question", f.question, [f.answer])),
        ];
    });
}
