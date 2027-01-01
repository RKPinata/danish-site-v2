"use client";

import { useState, type FormEvent } from "react";
import { SectionReveal } from "@/components/ui/SectionReveal";
import { GlowInput } from "@/components/ui/GlowInput";

const LINKEDIN = "https://www.linkedin.com/in/danishteuku/";

const SOCIAL_LINKS = [
  { label: "LinkedIn", note: "Message me", href: LINKEDIN },
  { label: "GitHub", note: "See my code", href: "https://github.com/RKPinata" },
];

export function Contact() {
  const [tried, setTried] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Placeholder: wire to your backend or service. Until then, say so instead of losing the message.
    setTried(true);
  };

  return (
    <section id="contact" className="relative px-6 pt-28 pb-36 md:px-12 md:pt-40 md:pb-44 lg:px-16 xl:px-24">
      <SectionReveal className="mx-auto grid max-w-7xl gap-x-16 gap-y-16 lg:grid-cols-2">
        <div data-reveal>
          <h2 className="statement">Building something? Tell me about it.</h2>
          <ul className="mt-10 lg:mt-14">
            {SOCIAL_LINKS.map(({ label, note, href }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="contact-link">
                  <span className="text-lead font-semibold font-stretch-semi-expanded">{label}</span>
                  <span className="text-copy text-dusk">{note}</span>
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                    <path d="M6 18L18 6M8 6h10v10" />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <form data-reveal onSubmit={handleSubmit} className="space-y-7 lg:pt-2">
          <GlowInput label="Name" name="name" autoComplete="name" required />
          <GlowInput label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
          <GlowInput label="Message" name="message" as="textarea" rows={5} required />
          <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
            <button type="submit" className="send-button">
              <span>Send message</span>
            </button>
            <p role="status" className="min-w-56 flex-1 text-copy text-rose">
              {tried && (
                <>
                  This form can&apos;t send yet. Please{" "}
                  <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                    message me on LinkedIn
                  </a>
                  .
                </>
              )}
            </p>
          </div>
        </form>
      </SectionReveal>
    </section>
  );
}
