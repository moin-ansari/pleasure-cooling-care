import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import LoginForm from "./LoginForm";
import { getTechnicianId } from "@/lib/technicianAuth";
import { afterLogin } from "@/lib/afterLogin";
import { testLogin } from "@/lib/testLogins";

export default async function TechnicianLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = afterLogin((await searchParams).next, "/technician");
  // Somebody whose login still works does not need this page.
  if (await getTechnicianId(new NextRequest("http://localhost", { headers: await headers() }))) redirect(next);

  const { email, secret } = testLogin("TECHNICIAN");
  return <LoginForm email={email} pin={secret} next={next} />;
}
