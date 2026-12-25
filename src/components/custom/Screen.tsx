"use client";

// Put every page in this when a frame shows it inside an element of its own: <main><Screen>{children}</Screen></main>.
// It looks pointless, but when a page's code arrives late React starts the element around it twice. Without this, up to
// 1 load in 30 then failed with "hydration mismatch" (React error 418) and the whole page was drawn again.
export default function Screen({ children }: { children: React.ReactNode }) {
  return children;
}
