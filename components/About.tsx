import { about } from "@/content/site";
import { Flip } from "./Flip";

export function About({ years }: { years: number }) {
  return (
    <section id="about" className="about" data-section="about">
      <h2 className="sr-only">About</h2>
      <p className="statement">
        <Flip>{about.statement}</Flip>
      </p>
      <div className="about-body">
        {about.body.map((text) => (
          <p key={text}>
            <Flip>{text}</Flip>
          </p>
        ))}
        {years > 0 && (
          <p>
            <Flip>
              <strong>
                {years}+ {years === 1 ? "year" : "years"} of doing this for a living.
              </strong>
            </Flip>
          </p>
        )}
      </div>
    </section>
  );
}
