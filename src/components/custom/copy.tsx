"use client";
import React, { useState } from "react";
import { MdContentPaste } from "react-icons/md";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";

export default function CopyButton({ textToCopy }: { textToCopy: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The browser refused, or the page is not on a secure address.
      toast.error("Could not copy. Press and hold the text to copy it.");
    }
  };

  return (
    <Button type="button" variant="outline" onClick={handleCopy} className="flex gap-2">
      <MdContentPaste aria-hidden="true" /> {copied ? "Copied!" : "Copy"}
    </Button>
  );
}
