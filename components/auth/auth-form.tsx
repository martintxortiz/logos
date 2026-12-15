"use client";

import { useSignInWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useConvexAuth } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

const inputClassName =
  "h-8 w-full rounded-xs bg-muted px-2 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-50";

export function AuthForm() {
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const { isLoading } = useConvexAuth();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const result = await signIn({ username, password });
    if (result.status === "complete") {
      router.push("/dashboard");
      router.refresh();
      return;
    }
    setError(formatSignInError(result.userError));
  }

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex w-full max-w-xs flex-col items-center">
        <span
          role="img"
          aria-label="Logos"
          className="size-8 bg-current text-foreground"
          style={{ mask: "url('/icon.svg') center / contain no-repeat" }}
        />

        <h1 className="mt-4 text-center text-xl font-semibold tracking-wide uppercase">
          Sign in
        </h1>

        <form onSubmit={handleSubmit} className="mt-6 grid w-full gap-3">
          <label htmlFor="username" className="grid gap-1 text-sm text-breadcrumb-foreground">
            Username
            <input
              id="username"
              name="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
              disabled={pending}
              className={inputClassName}
            />
          </label>

          <label htmlFor="password" className="grid gap-1 text-sm text-breadcrumb-foreground">
            Password
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={pending}
              className={inputClassName}
            />
          </label>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            disabled={pending || isLoading}
            className="mt-1 w-full bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/80 active:text-primary-foreground dark:bg-white dark:text-black dark:hover:bg-white/90 dark:hover:text-black dark:active:bg-white/80 dark:active:text-black"
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </main>
  );
}

type SignInError = Extract<
  Awaited<ReturnType<ReturnType<typeof useSignInWithUsernamePassword>["signIn"]>>,
  { status: "error" }
>["userError"];

function formatSignInError(userError: SignInError): string {
  switch (userError.error) {
    case "USER_NOT_FOUND":
      return "No account exists with that username.";
    case "INVALID_CREDENTIALS":
      return "Incorrect username or password.";
    case "PASSWORD_TOO_SHORT":
      return `Password must be at least ${userError.minimumLength} characters.`;
    case "PASSWORD_TOO_LONG":
      return `Password must be at most ${userError.maximumLength} characters.`;
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Password can't start or end with whitespace.";
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${Math.ceil(userError.retryAfterMs / 1000)} seconds.`;
    case "OTHER_ERROR":
      console.error("Sign-in failed:", userError.cause);
      return "Something went wrong. Please try again.";
    default:
      userError satisfies never;
      return "Something went wrong. Please try again.";
  }
}
