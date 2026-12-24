"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { loginDestination } from "@/lib/safe-next";
import { Alert } from "@/components/ui/alert";

export function AuthForm({
  mode,
  next,
  audience = "user",
}: {
  mode: "login" | "register";
  next: string;
  audience?: "user" | "admin";
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isRegister = mode === "register";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFormError(null);
    setFieldErrors({});

    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") ?? "").trim();
    const useEmail = !isRegister && phone.includes("@");
    if (!useEmail && !normalizeEthiopianPhone(phone)) {
      setFieldErrors({ phone: "Enter an Ethiopian mobile number, such as 0912 345 678." });
      event.currentTarget.querySelector<HTMLInputElement>("#phone")?.focus();
      return;
    }
    setPending(true);
    const payload = isRegister
      ? {
          fullName: String(data.get("fullName") ?? ""),
          phone,
          email: String(data.get("email") ?? ""),
          password: String(data.get("password") ?? ""),
        }
      : {
          ...(useEmail ? { email: phone } : { phone }),
          password: String(data.get("password") ?? ""),
        };

    try {
      const result = await apiPost<{ user: { home?: string } }>(
        isRegister
          ? "/api/v1/auth/register"
          : audience === "admin"
            ? "/api/v1/admin/auth/login"
            : "/api/v1/auth/login",
        payload,
      );
      router.replace(loginDestination(result.user?.home ?? "/appointments", next));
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

  const identifierError = fieldErrors.phone ?? (isRegister ? undefined : fieldErrors.email);
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";
  const otherHref = isRegister ? `/login${nextQuery}` : `/register${nextQuery}`;

  return (
    <form onSubmit={submit} className="space-y-5">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {isRegister && (
        <Field id="fullName" label="Full name" error={fieldErrors.fullName}>
          <Input
            id="fullName"
            name="fullName"
            autoComplete="name"
            required
            minLength={2}
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
            className="h-12 text-base"
          />
        </Field>
      )}

      <Field id="phone" label={isRegister ? "Mobile number" : "Phone number or email"} error={identifierError}>
        <Input
          id="phone"
          name="phone"
          type={isRegister ? "tel" : "text"}
          autoComplete={isRegister ? "tel" : "username"}
          required
          maxLength={isRegister ? 24 : 254}
          aria-invalid={Boolean(identifierError)}
          aria-describedby={identifierError ? "phone-error" : undefined}
          placeholder={isRegister ? "0912 345 678" : "0912 345 678 or name@example.com"}
          className="h-12 text-base"
        />
      </Field>

      {isRegister && (
        <Field id="email" label="Email address (optional)" error={fieldErrors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className="h-12 text-base"
          />
        </Field>
      )}

      <Field
        id="password"
        label="Password"
        error={fieldErrors.password}
        hint={isRegister ? "Use at least 8 characters, including a letter and a number." : undefined}
      >
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={isRegister ? 8 : undefined}
            maxLength={200}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "password-error" : isRegister ? "password-hint" : undefined}
            className="h-12 pr-14 text-base"
          />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-control text-ink-soft hover:text-brand"
          >
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>

      <Button type="submit" loading={pending} className="h-12 w-full text-base">
        {pending
          ? isRegister ? "Creating account" : "Signing in"
          : isRegister ? "Create account" : "Sign in"}
      </Button>

      {audience !== "admin" ? (
        <>
          <p className="text-center text-sm text-ink-soft">
            {isRegister ? "Already have an account?" : "New to TeraHub?"}{" "}
            <Link href={otherHref} className="font-medium text-brand hover:text-brand-strong">
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
          {!isRegister ? (
            <p className="text-center text-sm">
              <Link href="/admin/login" className="font-medium text-brand hover:text-brand-strong">
                Platform admin sign in
              </Link>
            </p>
          ) : null}
        </>
      ) : null}
    </form>
  );
}
