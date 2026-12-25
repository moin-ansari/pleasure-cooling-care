import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import LoginForm from "./LoginForm";
import { getAdminScope } from "@/helpers/requireAdmin";
import { afterLogin } from "@/lib/afterLogin";
import { testLogin } from "@/lib/testLogins";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = afterLogin((await searchParams).next, "/admin");
  // Somebody whose login still works does not need this page.
  if (await getAdminScope(new NextRequest("http://localhost", { headers: await headers() }))) redirect(next);

  const { email, secret } = testLogin("OWNER");
  return <LoginForm email={email} password={secret} next={next} />;
}
