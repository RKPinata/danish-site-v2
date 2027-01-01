"use client";

import { SectionReveal } from "@/components/ui/SectionReveal";
import { PROJECTS } from "@/lib/constants";

export function Projects() {
  return (
    <section id="projects" className="relative min-h-screen py-24 px-6 md:px-12 lg:px-24">
      <div className="max-w-7xl mx-auto">
        <SectionReveal className="mb-10">
          <h2 data-reveal className="font-mono text-sm text-[var(--glow-red)] uppercase tracking-widest">
            {"// Work"}
          </h2>
        </SectionReveal>

        <div className="space-y-28">
          {PROJECTS.map(({ id, title, tagline, description, tech, links, code }) => (
            <SectionReveal key={id} stagger={0.12}>
              <div data-reveal className="grid lg:grid-cols-2 gap-x-14 gap-y-8 items-end">
                <div>
                  <h3 className="text-7xl md:text-8xl font-semibold tracking-tight text-[var(--star-white)]">{title}</h3>
                  <p className="font-mono text-lg text-[var(--glow-red)] mt-4">{tagline}</p>
                </div>
                <div>
                  <p className="text-white/85 text-lg leading-relaxed">{description}</p>
                  <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1 mt-4">
                    {links.map(({ label, href }) => (
                      <a key={href} href={href} className="project-link">
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {code && (
                <div data-reveal className="grid lg:grid-cols-2 gap-6 mt-12 items-start">
                  {code.map(({ label, source }, i) => (
                    <figure key={label} className={`project-code ${i === code.length - 1 ? "is-highlight" : ""}`}>
                      <figcaption>{label}</figcaption>
                      <pre tabIndex={0}>
                        <code>{source}</code>
                      </pre>
                    </figure>
                  ))}
                </div>
              )}
              <p data-reveal className="font-mono text-sm text-white/60 mt-8">
                {tech.join(" · ")}
              </p>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
