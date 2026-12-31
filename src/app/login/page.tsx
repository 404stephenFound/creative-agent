import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Log in to Creative Agent" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight">
        Log in to Creative Agent
      </h1>
      <p className="mt-3 text-lg text-ink-soft">
        Use the ID and password you were given.
      </p>
      <LoginForm />
    </main>
  );
}
