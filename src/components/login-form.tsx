"use client";

import { useActionState } from "react";
import { login } from "@/app/login/actions";

const INPUT =
  "mt-1.5 block h-12 w-full rounded-lg border-2 border-ink/50 px-3 text-base font-normal outline-none focus:border-cobalt";

export function LoginForm() {
  const [problem, submit, pending] = useActionState(login, undefined);

  return (
    <form action={submit} className="flex flex-col gap-5 bg-white p-5 sm:p-6">
      <label className="font-semibold">
        Login ID
        <input
          name="username"
          required
          autoFocus
          autoCapitalize="none"
          autoComplete="username"
          className={INPUT}
        />
      </label>
      <label className="font-semibold">
        Password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={INPUT}
        />
      </label>
      {problem && !pending && (
        <p role="alert" className="text-alarm">
          {problem}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-1 h-12 rounded-lg bg-ink font-semibold text-white hover:bg-cobalt disabled:bg-ink/15 disabled:text-ink-soft"
      >
        {pending ? "Logging in" : "Log in"}
      </button>
    </form>
  );
}
