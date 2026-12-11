/**
 * Shared contact-form validation, used by both the client form
 * (`src/components/ContactForm.tsx`) for instant feedback and the server
 * route (`src/app/api/contact/route.ts`) as the authoritative check. The
 * server never trusts client-side validation alone.
 *
 * Only the message is required — name, email and topic are optional so a
 * visitor is never blocked from getting in touch. An email, if given, must
 * be valid (otherwise it couldn't be replied to).
 */

import { z } from "zod";

export const CONTACT_NAME_MAX_LENGTH = 100;
export const CONTACT_EMAIL_MAX_LENGTH = 200;
export const CONTACT_MESSAGE_MAX_LENGTH = 5000;

export const CONTACT_TOPICS = ["tech", "pr-events", "video", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_LABEL: Record<ContactTopic, string> = {
  tech: "QA, automation or a product build",
  "pr-events": "PR, an event or press",
  video: "Video editing",
  other: "Something else",
};

/** Blank / whitespace-only strings become `undefined` before validation. */
const blankToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

/**
 * `company` is a honeypot: a field real visitors never see or fill (hidden
 * off-screen in the form), so any non-empty value here is a near-certain
 * sign of an automated submission. Kept optional/lenient in the schema —
 * the honeypot check itself happens in the route handler, not here.
 */
export const contactFormSchema = z.object({
  name: z.preprocess(blankToUndefined, z.string().trim().max(CONTACT_NAME_MAX_LENGTH, "Name is too long").optional()),
  email: z.preprocess(
    blankToUndefined,
    z.email("Enter a valid email address — or leave it blank").trim().max(CONTACT_EMAIL_MAX_LENGTH, "Email is too long").optional(),
  ),
  topic: z.preprocess(blankToUndefined, z.enum(CONTACT_TOPICS).optional()),
  message: z
    .string("Write a short message")
    .trim()
    .min(1, "Write a short message")
    .max(CONTACT_MESSAGE_MAX_LENGTH, "Message is too long"),
  company: z.string().max(200).optional(),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

/** A stored message, as persisted and as returned to the admin inbox. */
export const contactMessageSchema = z.object({
  id: z.string().regex(/^msg-[a-z0-9-]{8,64}$/),
  createdAt: z.iso.datetime({ offset: true }),
  name: z.string().max(CONTACT_NAME_MAX_LENGTH).optional(),
  email: z.string().max(CONTACT_EMAIL_MAX_LENGTH).optional(),
  topic: z.enum(CONTACT_TOPICS).optional(),
  message: z.string().min(1).max(CONTACT_MESSAGE_MAX_LENGTH),
  read: z.boolean(),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;

/** Admin inbox actions. */
export const messageIdSchema = contactMessageSchema.shape.id;
export const messagePatchSchema = z.object({ read: z.boolean() });
