"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import {
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_NAME_MAX_LENGTH,
  CONTACT_TOPIC_LABEL,
  CONTACT_TOPICS,
  contactFormSchema,
} from "@/lib/contactSchema";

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
  const [topic, setTopic] = useState("");
  const [company, setCompany] = useState(""); // honeypot — left empty by real visitors
  const [status, setStatus] = useState<Status>("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = contactFormSchema.safeParse({ name, email, topic, message, company });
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
        setTopic("");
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
      <div role="status" className="ed-panel p-6">
        <p className="ed-eyebrow text-accent">Received</p>
        <p className="mt-2 font-serif text-xl text-foreground">Thank you — your note has arrived.</p>
        <p className="mt-1 text-sm text-muted">It&apos;s saved in my inbox — I&apos;ll get back to you soon.</p>
        <button type="button" onClick={() => setStatus("idle")} className="ed-btn ed-btn-sm mt-4">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="text-sm text-muted">Only the message is required — add a name or email if you&apos;d like a reply.</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="contact-name"
          label="Name (optional)"
          placeholder="How should I address you?"
          value={name}
          onChange={setName}
          maxLength={CONTACT_NAME_MAX_LENGTH}
          errors={fieldErrors.name}
          autoComplete="name"
        />
        <Field
          id="contact-email"
          label="Email (optional)"
          placeholder="you@example.com — for a reply"
          type="email"
          value={email}
          onChange={setEmail}
          errors={fieldErrors.email}
          autoComplete="email"
        />
      </div>

      <div>
        <label htmlFor="contact-topic" className="ed-label">
          What&apos;s it about? (optional)
        </label>
        <select id="contact-topic" value={topic} onChange={(event) => setTopic(event.target.value)} className="ed-input">
          <option value="">Choose a topic…</option>
          {CONTACT_TOPICS.map((value) => (
            <option key={value} value={value}>
              {CONTACT_TOPIC_LABEL[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="ed-label">
          Message
        </label>
        <textarea
          id="contact-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={CONTACT_MESSAGE_MAX_LENGTH}
          rows={5}
          aria-invalid={fieldErrors.message && fieldErrors.message.length > 0 ? true : undefined}
          className="ed-input resize-y leading-relaxed"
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
        <p role="alert" className="ed-error">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="ed-btn ed-btn-primary px-5"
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
  readonly placeholder?: string;
}

function Field({ id, label, value, onChange, type = "text", maxLength, errors, autoComplete, placeholder }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="ed-label">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={errors && errors.length > 0 ? true : undefined}
        className="ed-input"
      />
      {errors && <FieldErrorText messages={errors} />}
    </div>
  );
}

function FieldErrorText({ messages }: { readonly messages: readonly string[] }) {
  return (
    <p role="alert" className="ed-error mt-1.5 text-xs">
      {messages[0]}
    </p>
  );
}
