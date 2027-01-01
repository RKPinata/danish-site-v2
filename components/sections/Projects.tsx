import Image from "next/image";
import { SectionReveal } from "@/components/ui/SectionReveal";
import { PROJECTS } from "@/lib/constants";

/** Lines that do something: blank lines and comments don't count. */
function countLines(source: string) {
  return source.split("\n").filter((line) => line.trim() && !line.trim().startsWith("#")).length;
}

/** Comments step back, and xeno's own calls take the colour of its logo. */
function Code({ source }: { source: string }) {
  return source.split(/(#.*|\bX\.\w+)/).map((part, i) => {
    if (part.startsWith("#")) return <span key={i} className="code-comment">{part}</span>;
    if (part.startsWith("X.")) return <span key={i} className="code-xeno">{part}</span>;
    return part;
  });
}

export function Projects() {
  return (
    <section id="projects" aria-label="Work" className="relative px-6 py-28 md:px-12 md:py-40 lg:px-24">
      <div className="mx-auto max-w-7xl space-y-40">
        {PROJECTS.map(({ id, title, logo, tagline, description, tech, links, code }) => (
          <SectionReveal key={id}>
            <div data-reveal className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-2">
              <h2 className={logo ? "" : "statement"}>
                {logo ? <Image {...logo} alt={title} className="-ml-[0.6vw] h-auto w-[clamp(15rem,36vw,30rem)]" /> : title}
              </h2>
              <p className="statement lg:pb-2">{tagline}</p>
            </div>

            <div className="mt-14 grid gap-x-16 gap-y-12 lg:mt-20 lg:grid-cols-2">
              {code?.slice(0, -1).map((sample) => (
                <Sample key={sample.label} {...sample} />
              ))}
              <div className="flex min-w-0 flex-col gap-10 max-lg:-order-1">
                {code?.slice(-1).map((sample) => (
                  <Sample key={sample.label} {...sample} highlight />
                ))}
                <div data-reveal>
                  <p className="max-w-[60ch] text-copy text-rose">{description}</p>
                  <p className="mt-4 text-copy text-dusk">{tech.join(", ")}</p>
                  <div className="mt-6 flex flex-wrap gap-x-9 gap-y-1">
                    {links.map(({ label, href }) => (
                      <a key={href} href={href} className="text-link">
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </SectionReveal>
        ))}
      </div>
    </section>
  );
}

function Sample({ label, source, highlight }: { label: string; source: string; highlight?: boolean }) {
  return (
    <figure data-reveal className={`code-sample ${highlight ? "is-highlight" : ""}`}>
      <figcaption>
        <span className="font-semibold">{label}</span>
        <span>{countLines(source)} lines</span>
      </figcaption>
      <pre tabIndex={0} aria-label={`${label}, code`}>
        <code>
          <Code source={source} />
        </code>
      </pre>
    </figure>
  );
}
