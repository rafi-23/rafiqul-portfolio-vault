"use client";

import { ContactForm } from "./ContactForm";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";

/**
 * Direct-action buttons are driven entirely by `identity.contactLinks` —
 * currently just the real email address, plus whatever the admin
 * dashboard's Profile tab has added (e.g. a confirmed phone or LinkedIn
 * entry). Nothing is hardcoded or invented ahead of that.
 */
export function ContactSection() {
  const { data } = useProfileData();
  const { identity } = data;

  return (
    <section aria-labelledby="contact-heading">
      <div className="mx-auto max-w-5xl px-6 py-16">
        <h2 id="contact-heading" className="text-2xl font-semibold text-foreground">
          Contact & Collaboration
        </h2>
        <p className="mt-3 max-w-xl text-foreground/70">
          Open to conversations across events, media, product, and data work.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {identity.contactLinks.map((link) => (
            <SafeLink
              key={link.id}
              href={link.url}
              allowedProtocols={["https:", "mailto:", "tel:"]}
              className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
            >
              {link.label}
            </SafeLink>
          ))}
        </div>

        <div className="mt-8 max-w-lg">
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
