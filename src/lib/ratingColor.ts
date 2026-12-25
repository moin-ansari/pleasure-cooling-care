// 4 and above is green, anything lower is amber. Every star a customer sees uses this.
export const ratingColor = (value: number): string => (value >= 4 ? "text-emerald-600" : "text-amber-500");
