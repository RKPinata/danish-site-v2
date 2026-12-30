import { projects, sections } from "@/content/site";
import { fit } from "@/lib/display";
import { Flip } from "./Flip";
import { OutLink } from "./OutLink";

export function Work() {
  return (
    <section id="work" className="work" data-section="work">
      <h2 style={fit(sections.work.title)}>
        <Flip>{sections.work.title}</Flip>
      </h2>
      <ul>
        {projects.map(({ title, description, tech, url }) => (
          <li key={title} className="project">
            <h3>{url ? <OutLink href={url}>{title}</OutLink> : <Flip>{title}</Flip>}</h3>
            <div>
              <p>
                <Flip>{description}</Flip>
              </p>
              {tech.length > 0 && (
                <p className="tech">
                  <Flip>{tech.join(", ")}</Flip>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
