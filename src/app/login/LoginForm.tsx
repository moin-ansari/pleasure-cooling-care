"use client";
import { useEffect, useState } from "react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoginSchema } from "@/schema/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { Snowflake } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { AiOutlineReload } from "react-icons/ai";
import z from "zod";
import toast from "react-hot-toast";

export default function LoginForm({ email, password, next }: { email: string; password: string; next: string }) {
  const router = useRouter();
  const [btnLoading, setBtnLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("expired")) toast("Your session ended. Please log in again.");
  }, []);

  const form = useForm<z.infer<typeof LoginSchema>>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email,
      password,
    },
  });

  const onSubmit = async (values: z.infer<typeof LoginSchema>) => {
    setBtnLoading(true);
    try {
      const res = await fetch("/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json().catch(() => null);
      if (json?.status === "success") {
        router.push(next);
        return;
      }
      setBtnLoading(false);
      toast.error(json?.message || "Something went wrong. Please try again.");
    } catch {
      setBtnLoading(false);
      toast.error("Could not reach the server. Check your connection and try again.");
    }
  };

  return (
    <main className="grid min-h-screen w-full lg:grid-cols-2">
      <div className="relative hidden bg-muted lg:block">
        <Image src="/images/appliances/ac-repair.png" alt="" fill sizes="50vw" priority className="object-cover dark:brightness-[0.2] dark:grayscale" />
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="mx-auto grid w-full max-w-[350px] gap-6">
          <div className="grid gap-2 text-center">
            <p className="flex items-center justify-center gap-2 font-semibold text-blue-700">
              <Snowflake className="h-5 w-5" aria-hidden="true" /> Pleasure Cooling Care
            </p>
            <h1 className="text-2xl font-semibold text-slate-900">Admin login</h1>
          </div>
          <div className="grid gap-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid gap-2">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input {...field} autoComplete="username" type="email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid gap-2">
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input {...field} autoComplete="current-password" type="password" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={btnLoading}>
                  {btnLoading ? (
                    <>
                      <AiOutlineReload className="mr-2 h-4 w-4 animate-spin" />
                      Please wait
                    </>
                  ) : (
                    <>Login</>
                  )}
                </Button>
              </form>
            </Form>
          </div>
          <p className="mt-4 text-center text-sm text-muted-foreground">Accounts are created by the owner. Ask the owner if you need access.</p>
        </div>
      </div>
    </main>
  );
}
