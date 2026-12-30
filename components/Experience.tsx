import type { CSSProperties } from "react";
import { sections } from "@/content/site";
import type { Career } from "@/lib/cosmos/career";
import { fit } from "@/lib/display";
import { DIVE_SCREENS, JOB_SCREENS } from "@/lib/cosmos/choreography";
import { Flip } from "./Flip";
import { LightCurve } from "./LightCurve";
import { OutLink } from "./OutLink";

export function Experience({ career }: { career: Career }) {
  const { transits } = career;
  const screens = 1 + transits.length * JOB_SCREENS + DIVE_SCREENS;
  return (
    <section
      id="experience"
      className="experience"
      data-section="experience"
      style={{ "--screens": screens } as CSSProperties}
    >
      {/* Landing points for the dips, and for links straight to a job. */}
      {transits.map((t, i) => {
        const top = `${(i + (i === 0 ? 0.02 : 0.4)) * JOB_SCREENS * 100}svh`;
        return <span key={t.id} id={t.id} className="landing" data-landing={top} style={{ top }} />;
      })}

      <div className="stage">
        <div className="stage-head" data-stage-head>
          <h2>
            <Flip>{sections.experience.title}</Flip>
          </h2>
          <p>
            <Flip>{sections.experience.note}</Flip>
          </p>
        </div>
        <ol className="jobs">
          {transits.map((t, i) => (
            <li key={t.id} data-job={i === 0 ? "here" : "next"}>
              <h3 style={fit(t.company)}>
                <Flip>{t.company}</Flip>
              </h3>
              <p>
                <Flip>
                  <strong>{t.role}</strong>
                  <br />
                  {t.period}
                </Flip>
              </p>
              {t.summary && (
                <p className="job-summary">
                  <Flip>{t.summary}</Flip>
                </p>
              )}
              {t.url && (
                <OutLink href={t.url} className="link">
                  {new URL(t.url).hostname.replace(/^www\./, "")}
                </OutLink>
              )}
            </li>
          ))}
        </ol>
        <LightCurve career={career} />
      </div>
    </section>
  );
}
