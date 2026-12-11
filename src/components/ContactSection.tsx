"use client";

import { ArrowUpRight } from "lucide-react";
import { ContactForm } from "./ContactForm";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";
import { SectionHeader } from "./SectionHeader";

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
    <section aria-labelledby="contact-heading" className="ed-section">
      <div className="ed-shell">
        <SectionHeader
          id="contact-heading"
          eyebrow="Correspondence"
          title="Contact & Collaboration"
          lede="Open to conversations across events, media, product, and data work."
        />

        <div className="grid gap-12 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8">
          <div aria-hidden="true" className="hidden md:block" />
          <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            {identity.contactLinks.length > 0 && (
              <div>
                <p className="ed-eyebrow">Direct</p>
                <ul className="ed-ledger mt-4 border-y border-border">
                  {identity.contactLinks.map((link) => (
                    <li key={link.id}>
                      <SafeLink
                        href={link.url}
                        allowedProtocols={["https:", "mailto:", "tel:"]}
                        className="group flex items-center justify-between gap-4 py-4 font-serif text-lg text-foreground transition-colors hover:text-accent"
                      >
                        {link.label}
                        <ArrowUpRight
                          aria-hidden="true"
                          className="h-4 w-4 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                        />
                      </SafeLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className={identity.contactLinks.length > 0 ? "" : "lg:col-span-2 max-w-2xl"}>
              <p className="ed-eyebrow">Write a note</p>
              <div className="mt-4">
                <ContactForm />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
