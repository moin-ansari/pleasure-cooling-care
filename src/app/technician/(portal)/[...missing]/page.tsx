import Link from "next/link";
import { Button } from "@/components/ui/button";

// Any address in this portal that is not a screen. Without this the customer site's "not found" page would show.
export default function Missing() {
  return (
    <div className="py-10 text-center">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Button asChild className="mt-4 h-12">
        <Link href="/technician">Go to my jobs</Link>
      </Button>
    </div>
  );
}
