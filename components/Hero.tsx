import { profile } from "@/content/site";
import { fit, flush } from "@/lib/display";
import { Flip } from "./Flip";
import { Icon } from "./Icon";

export function Hero({ company }: { company?: string }) {
  const { name } = profile;
  const words = name.split(" ");
  // One word runs across the screen, and splits in half on a phone.
  const half = Math.ceil(name.length / 2);
  const rows = words.length > 1 ? words : [name.slice(0, half), name.slice(half)];
  return (
    <section id="top" className="hero" data-section="top">
      <h1
        aria-label={name}
        className={words.length > 1 ? "stacked" : undefined}
        style={fit(name, rows)}
      >
        <Flip>
          {rows.map((row, i) => (
            <span key={i} style={flush(row)}>
              {row}
            </span>
          ))}
        </Flip>
      </h1>
      <div className="hero-foot">
        <p>
          <Flip>
            <strong>
              {profile.title}
              {company && ` at ${company}`}
            </strong>
            <br />
            {profile.tagline}
          </Flip>
        </p>
        <a href="#work" className="link">
          <Flip>
            See the work
            <Icon name="down" />
          </Flip>
        </a>
      </div>
    </section>
  );
}
