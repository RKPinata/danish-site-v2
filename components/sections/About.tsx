import { SectionReveal } from "@/components/ui/SectionReveal";
import { WorkHistory } from "@/components/sections/WorkHistory";

export function About() {
  return (
    <section id="about" className="relative px-6 pt-32 pb-28 md:px-12 md:pt-44 md:pb-40 lg:px-24">
      <div className="mx-auto max-w-7xl">
        <SectionReveal className="grid gap-x-16 gap-y-8 lg:grid-cols-12 lg:items-end">
          <h2 data-reveal className="statement lg:col-span-7">
            Good software comes from good communication.
          </h2>
          <div data-reveal className="space-y-5 text-copy text-rose lg:col-span-5">
            <p>
              I plan features with product, backend and QA, build the interface, and stay with it until it&apos;s live and
              tested. I like doing things the right way. I like getting them shipped even more.
            </p>
            <p>
              I&apos;ve been doing this since 2023, mostly in Vue and React. Outside work I build xeno, an addon for game
              developers, and tinker with type, motion and design systems.
            </p>
          </div>
        </SectionReveal>
        <WorkHistory />
      </div>
    </section>
  );
}
