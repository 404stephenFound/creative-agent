import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Log in to Creative Agent" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="self-start bg-tape px-3.5 py-2 text-2xl font-bold tracking-tight">
        Creative Agent
      </h1>
      <LoginForm />
    </main>
  );
}
