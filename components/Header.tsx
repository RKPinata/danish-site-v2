import { profile } from "@/content/site";
import { Flip } from "./Flip";

const LINKS = [
  ["about", "About"],
  ["experience", "Experience"],
  ["work", "Work"],
  ["contact", "Contact"],
] as const;

export function Header() {
  return (
    <header className="header">
      <a href="#top" className="wordmark">
        <Flip>{profile.name}</Flip>
      </a>
      <nav aria-label="Sections">
        {LINKS.map(([id, label]) => (
          <a key={id} href={`#${id}`} data-nav={id} className="nav-link">
            <Flip>{label}</Flip>
          </a>
        ))}
      </nav>
    </header>
  );
}
