import type { Metadata } from "next";
import Screen from "@/components/custom/Screen";
import DataProvider from "@/components/custom/data/DataProvider";
import TechnicianNav from "@/components/custom/technician/TechnicianNav";

export const metadata: Metadata = {
  title: "Technician",
  robots: { index: false, follow: false },
};

export default function TechnicianPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal tabular-nums min-h-screen bg-white pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 border-b bg-blue-700 text-white">
        <div className="mx-auto flex h-14 max-w-md md:max-w-2xl lg:max-w-5xl items-center px-4 font-semibold">Pleasure Cooling Care</div>
      </header>
      <main className="mx-auto max-w-md md:max-w-2xl lg:max-w-5xl px-4 py-4 lg:py-6">
        <DataProvider>
          <Screen>{children}</Screen>
        </DataProvider>
      </main>
      <TechnicianNav />
    </div>
  );
}
