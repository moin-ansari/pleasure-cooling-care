"use client";
import React from "react";
import toast from "react-hot-toast";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

// The reference is shown only once, so make it easy to keep.
export default function CopyReference({ references }: { references: string[] }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(references.join(", "));
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Please write it down.");
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" className="tap mx-auto" onClick={copy}>
      <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
      Copy {references.length > 1 ? "references" : "reference"}
    </Button>
  );
}
