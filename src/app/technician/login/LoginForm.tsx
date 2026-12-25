"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/custom/admin/Field";
import { useZodForm } from "@/components/custom/data/useZodForm";
import { TechnicianLoginSchema } from "@/schema/technician";

export default function LoginForm({ email, pin, next }: { email: string; pin: string; next: string }) {
  const router = useRouter();
  const form = useZodForm(TechnicianLoginSchema, { email, pin });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = form.handleSubmit(async (values) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/technician/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (json.status === "success") {
        router.push(next);
        router.refresh();
        return;
      }
      setError(json.message || "Could not log in");
    } catch {
      setError("Could not connect. Please try again.");
    }
    setLoading(false);
  });

  return (
    <main className="min-h-screen bg-blue-700 px-4 py-10 lg:flex lg:items-center">
      <div className="mx-auto w-full max-w-sm">
        <p className="text-center text-sm text-blue-100">Pleasure Cooling Care</p>
        <h1 className="mt-1 mb-6 text-center text-2xl font-bold text-white">Technician login</h1>

        <form onSubmit={submit} className="grid gap-4 rounded-lg bg-background p-5 shadow-lg" noValidate>
          <div className="grid gap-1.5">
            <label htmlFor="tl-email" className="text-sm font-medium">
              Work email
            </label>
            <Input type="email" autoComplete="username" inputMode="email" className="h-12 text-base" {...form.bind("tl-email", "email")} />
            <FieldError id="tl-email">{form.error("email")}</FieldError>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="tl-pin" className="text-sm font-medium">
              PIN
            </label>
            <Input type="password" inputMode="numeric" autoComplete="current-password" className="h-12 text-base" {...form.bind("tl-pin", "pin")} />
            <FieldError id="tl-pin">{form.error("pin")}</FieldError>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button type="submit" className="h-12 text-base" disabled={loading}>
            {loading ? "Logging in..." : "Log in"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Forgot your PIN? Ask the office to reset it.</p>
        </form>
      </div>
    </main>
  );
}
