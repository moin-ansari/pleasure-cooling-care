"use client";
import { useEffect, useState } from "react";

// A search box over a list with pages. Waits for a pause in typing, then searches from the first page.
export function usePagedSearch(pause = 300) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      const next = query.trim();
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, pause);
    return () => clearTimeout(t);
  }, [query, search, pause]);
  return { query, setQuery, search, page, setPage };
}
