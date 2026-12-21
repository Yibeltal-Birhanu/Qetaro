"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Mail, Phone, User } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";

export function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "register";
  next: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isRegister = mode === "register";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);
    setFieldErrors({});

    const data = new FormData(event.currentTarget);
    const payload = isRegister
      ? {
          fullName: String(data.get("fullName") ?? ""),
          phone: String(data.get("phone") ?? ""),
          email: String(data.get("email") ?? ""),
          password: String(data.get("password") ?? ""),
        }
      : {
          phone: String(data.get("phone") ?? ""),
          password: String(data.get("password") ?? ""),
        };

    try {
      const result = await apiPost<{ user: { home?: string } }>(
        isRegister ? "/api/v1/auth/register" : "/api/v1/auth/login",
        payload,
      );
      // An explicit next (a guarded page) wins; otherwise the API says where
      // this role belongs: admin to platform control, staff to the dashboard.
      router.push(next || result.user?.home || "/appointments");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFormError(error.message);
        if (error.details) {
          const flattened: Record<string, string> = {};
          for (const [key, messages] of Object.entries(error.details)) {
            if (Array.isArray(messages) && messages[0]) flattened[key] = messages[0];
          }
          setFieldErrors(flattened);
        }
      } else {
        setFormError("Something went wrong. Check your connection and try again.");
      }
      setPending(false);
    }
  }

  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";
  const otherHref = isRegister ? `/login${nextQuery}` : `/register${nextQuery}`;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {isRegister ? (
        <>
          <Field id="fullName" label="Full name" required error={fieldErrors.fullName}>
            <Input
              id="fullName"
              name="fullName"
              autoComplete="name"
              required
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
              placeholder="Hanna Bekele"
              leftIcon={<User aria-hidden="true" className="size-4" />}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              id="email"
              label="Email address"
              error={fieldErrors.email}
              hint="Optional. Used for receipts and updates."
            >
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : "email-hint"}
                placeholder="you@example.com"
                leftIcon={<Mail aria-hidden="true" className="size-4" />}
              />
            </Field>

            <Field
              id="phone"
              label="Mobile number"
              required
              error={fieldErrors.phone}
              hint="Ethiopian mobile number, for example 0912 345 678."
            >
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={
                  fieldErrors.phone ? "phone-error" : "phone-hint"
                }
                placeholder="0912 345 678"
                leftIcon={<Phone aria-hidden="true" className="size-4" />}
              />
            </Field>
          </div>
        </>
      ) : null}

      <Field
        id="phone"
        label="Mobile number"
        required
        error={fieldErrors.phone}
        hint={!isRegister ? "Sign in with your registered mobile number." : undefined}
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          aria-invalid={Boolean(fieldErrors.phone)}
          aria-describedby={
            fieldErrors.phone ? "phone-error" : !isRegister ? "phone-hint" : undefined
          }
          placeholder="0912 345 678"
          leftIcon={<Phone aria-hidden="true" className="size-4" />}
        />
      </Field>

      <Field
        id="password"
        label="Password"
        required
        error={fieldErrors.password}
        hint={
          isRegister
            ? "At least 8 characters, with one letter and one number."
            : undefined
        }
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
          minLength={isRegister ? 8 : undefined}
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={
            fieldErrors.password ? "password-error" : isRegister ? "password-hint" : undefined
          }
          placeholder={isRegister ? "Choose a password" : "Your password"}
        />
      </Field>

      <Button type="submit" loading={pending} className="w-full">
        {pending ? (
          isRegister ? "Creating account" : "Signing in"
        ) : (
          <>
            {isRegister ? "Create account" : "Sign in"}
            <ArrowRight aria-hidden="true" className="size-4" />
          </>
        )}
      </Button>

      <p className="text-center text-ui text-ink-faint">
        {isRegister ? "Already have an account?" : "New to Qetaro?"}{" "}
        <Link href={otherHref} className="font-medium text-brand hover:text-brand-strong">
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
