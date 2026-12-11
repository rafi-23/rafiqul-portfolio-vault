/**
 * Shared contact-form validation, used by both the client form
 * (`src/components/ContactForm.tsx`) for instant feedback and the server
 * route (`src/app/api/contact/route.ts`) as the authoritative check. The
 * server never trusts client-side validation alone.
 */

import { z } from "zod";

export const CONTACT_NAME_MAX_LENGTH = 100;
export const CONTACT_EMAIL_MAX_LENGTH = 200;
export const CONTACT_MESSAGE_MAX_LENGTH = 5000;

/**
 * `company` is a honeypot: a field real visitors never see or fill (hidden
 * off-screen in the form), so any non-empty value here is a near-certain
 * sign of an automated submission. Kept optional/lenient in the schema —
 * the honeypot check itself happens in the route handler, not here.
 */
export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(CONTACT_NAME_MAX_LENGTH, "Name is too long"),
  email: z
    .email("Enter a valid email address")
    .trim()
    .min(1, "Email is required")
    .max(CONTACT_EMAIL_MAX_LENGTH, "Email is too long"),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(CONTACT_MESSAGE_MAX_LENGTH, "Message is too long"),
  company: z.string().max(200).optional(),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
