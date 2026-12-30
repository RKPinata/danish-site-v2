import type { CSSProperties } from "react";
import { contact, profile } from "@/content/site";
import { ECLIPSE_SCREENS, TOTALITY_AT } from "@/lib/cosmos/choreography";
import { fit } from "@/lib/display";
import { Flip } from "./Flip";
import { OutLink } from "./OutLink";

export function Contact({ year }: { year: number }) {
  const links = [
    ...(contact.email ? [{ label: contact.email, url: `mailto:${contact.email}` }] : []),
    ...contact.links,
  ];
  return (
    <section
      className="contact"
      data-section="contact"
      style={{ "--screens": 1 + ECLIPSE_SCREENS } as CSSProperties}
    >
      <span
        id="contact"
        className="landing"
        style={{ top: `${ECLIPSE_SCREENS * TOTALITY_AT * 100}svh` }}
      />
      <div className="stage">
        <div className="disc">
          <h2 style={fit(contact.heading)}>
            <Flip>{contact.heading}</Flip>
          </h2>
          <ul>
            {links.map((link) => (
              <li key={link.url}>
                {link.url.startsWith("http") ? (
                  <OutLink href={link.url} className="link">
                    {link.label}
                  </OutLink>
                ) : (
                  <a href={link.url} className="link">
                    <Flip>{link.label}</Flip>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
        <footer>
          <p>
            <Flip>
              &copy; {year} {profile.name}
            </Flip>
          </p>
        </footer>
      </div>
    </section>
  );
}
