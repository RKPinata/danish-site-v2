"use client";

import { useRef, useSyncExternalStore, type CSSProperties } from "react";
import { EXPERIENCE, monthIndex, monthParts } from "@/lib/constants";
import { useFlightPath } from "@/lib/hooks/useFlightPath";

const subscribeNever = () => () => {};
function currentMonth() {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

/**
 * The jobs as a flight back through time. A small ship holds its place on screen while the
 * path scrolls past it: one tick is one month, and each company lights up as the ship gets there.
 */
export function WorkHistory() {
  const trackRef = useRef<HTMLDivElement>(null);
  const shipRef = useRef<HTMLDivElement>(null);
  // Unknown while prerendering: the page is built once and read much later
  const thisMonth = useSyncExternalStore(subscribeNever, currentMonth, () => null);

  const stops = EXPERIENCE.map((job) => {
    const first = monthIndex(job.start);
    const last = job.end ? monthIndex(job.end) : Math.max(first, thisMonth ?? first);
    return { ...job, last, months: last - first + 1 };
  });
  const { live, reached, month } = useFlightPath(trackRef, shipRef, stops);
  const date = monthParts(month);

  return (
    <div className="mt-32 md:mt-44">
      <h2 className="statement">Where I&apos;ve shipped</h2>

      <div ref={trackRef} className="flight-path" data-live={live || undefined}>
        <div className="flight-lane" aria-hidden>
          <div ref={shipRef} className="flight-ship">
            <p className="flight-date">
              <span>{date.month}</span>
              <span className="font-display">{date.year}</span>
            </p>
            <span className="flight-needle" />
            <span className="flight-craft">
              <span className="flight-trail" />
              <svg viewBox="-10 -12 20 24" width="20" height="24">
                <path d="M0 11L-8.5 -9L0 -4.5L8.5 -9Z" fill="#fffdf9" />
              </svg>
            </span>
          </div>
        </div>

        <ol>
          {stops.map(({ company, role, period, summary, highlights, months }, i) => (
            <li key={company} className="flight-stop" data-lit={i < reached || undefined} style={{ "--months": months } as CSSProperties}>
              <div className="flight-rail" aria-hidden>
                <span className="flight-ticks" />
                <span className="flight-ticks is-flown" />
                <svg className="flight-waypoint" viewBox="-15 -13 30 26" width="30" height="26">
                  <path className="flight-ping" d="M-13 0L-6.5 -11H6.5L13 0L6.5 11H-6.5Z" />
                  <path className="flight-hex" d="M-13 0L-6.5 -11H6.5L13 0L6.5 11H-6.5Z" />
                </svg>
              </div>

              <div className="flight-job">
                <h3 className="flight-company" data-name={company}>
                  {company}
                </h3>
                <p className="mt-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
                  <span className="text-lead font-semibold font-stretch-semi-expanded">{role}</span>
                  <span className="text-copy text-dusk tabular-nums">{period}</span>
                </p>
                {summary && <p className="mt-3 max-w-[60ch] text-copy text-rose">{summary}</p>}
                <dl className="mt-8">
                  {highlights.map(({ title, text }) => (
                    <div key={title} className="flight-highlight">
                      <dt className="text-copy font-semibold">{title}</dt>
                      <dd className="text-copy text-rose">{text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
