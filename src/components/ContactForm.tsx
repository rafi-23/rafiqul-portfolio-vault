"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { CONTACT_MESSAGE_MAX_LENGTH, CONTACT_NAME_MAX_LENGTH, contactFormSchema } from "@/lib/contactSchema";

type Status = "idle" | "submitting" | "success" | "error";

interface ContactApiResponse {
  readonly ok: boolean;
  readonly error?: string;
  readonly fieldErrors?: Record<string, string[]>;
}

function isContactApiResponse(value: unknown): value is ContactApiResponse {
  return typeof value === "object" && value !== null && "ok" in value && typeof (value as { ok: unknown }).ok === "boolean";
}

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [company, setCompany] = useState(""); // honeypot — left empty by real visitors
  const [status, setStatus] = useState<Status>("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = contactFormSchema.safeParse({ name, email, message, company });
    if (!parsed.success) {
      setFieldErrors(z.flattenError(parsed.error).fieldErrors);
      setStatus("error");
      return;
    }

    setStatus("submitting");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload: unknown = await response.json().catch(() => null);

      if (response.ok && isContactApiResponse(payload) && payload.ok) {
        setStatus("success");
        setName("");
        setEmail("");
        setMessage("");
        setCompany("");
        return;
      }

      if (isContactApiResponse(payload)) {
        setFieldErrors(payload.fieldErrors ?? {});
        setFormError(payload.error ?? "Something went wrong. Please try again later.");
      } else {
        setFormError("Something went wrong. Please try again later.");
      }
      setStatus("error");
    } catch {
      setFormError("Network error — please check your connection and try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="rounded-lg border border-border bg-surface p-5 text-sm text-foreground/80">
        Thanks — your message has been received. I&apos;ll get back to you soon.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="contact-name"
          label="Name"
          value={name}
          onChange={setName}
          maxLength={CONTACT_NAME_MAX_LENGTH}
          errors={fieldErrors.name}
          autoComplete="name"
        />
        <Field
          id="contact-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          errors={fieldErrors.email}
          autoComplete="email"
        />
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-sm font-medium text-foreground">
          Message
        </label>
        <textarea
          id="contact-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={CONTACT_MESSAGE_MAX_LENGTH}
          rows={5}
          className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/40"
          placeholder="What would you like to work on together?"
        />
        {fieldErrors.message && <FieldErrorText messages={fieldErrors.message} />}
      </div>

      {/* Honeypot: hidden from sighted and keyboard users, left empty by real visitors. */}
      <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-0 w-0 overflow-hidden">
        <label htmlFor="contact-company">Company</label>
        <input
          id="contact-company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
        />
      </div>

      {formError && (
        <p role="alert" className="text-sm text-accent">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground disabled:opacity-60"
      >
        {status === "submitting" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}

interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly type?: string;
  readonly maxLength?: number;
  readonly errors?: readonly string[];
  readonly autoComplete?: string;
}

function Field({ id, label, value, onChange, type = "text", maxLength, errors, autoComplete }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        autoComplete={autoComplete}
        aria-invalid={errors && errors.length > 0 ? true : undefined}
        className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/40"
      />
      {errors && <FieldErrorText messages={errors} />}
    </div>
  );
}

function FieldErrorText({ messages }: { readonly messages: readonly string[] }) {
  return (
    <p role="alert" className="mt-1 text-xs text-accent">
      {messages[0]}
    </p>
  );
}
