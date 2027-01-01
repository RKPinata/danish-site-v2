"use client";

import { useRef, useSyncExternalStore, type CSSProperties } from "react";
import { EXPERIENCE, monthIndex, monthParts } from "@/lib/constants";
import { useFlightPath } from "@/lib/hooks/useFlightPath";
import styles from "./WorkHistory.module.css";

const subscribeNever = () => () => {};
function currentMonth() {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

/** Letter widths of Wild World, in thousandths of the font size. Capitals and lowercase look the same. */
const WIDTHS: Record<string, number> = {
  a: 1007, b: 876, c: 835, d: 931, e: 823, f: 808, g: 926, h: 906, i: 339, j: 806, k: 854, l: 806, m: 1317,
  n: 964, o: 902, p: 805, q: 937, r: 916, s: 847, t: 726, u: 832, v: 1005, w: 1306, x: 917, y: 695, z: 975,
  "1": 441, ".": 362, "-": 612,
};
const widthOf = (word: string) =>
  [...word.toLowerCase()].reduce((total, letter) => total + (WIDTHS[letter] ?? 860), 0) / 1000;

const SPARKS = Array.from({ length: 30 }, (_, i) => i);
/** A flat-topped hexagon, like the LAUNCH control. */
const HEXAGON = "M-34 0L-17 -29.4H17L34 0L17 29.4H-17Z";

/**
 * The jobs as a flight back through time. The ship keeps its height on screen while the page scrolls
 * (CSS `position: sticky`), crosses each company name and sets its letters alight, then flies down a lane
 * where one tick is one month. Without JavaScript, or with Reduce Motion, everything is simply lit.
 */
export function WorkHistory() {
  const trackRef = useRef<HTMLDivElement>(null);
  // Unknown while prerendering: the page is built once and read much later
  const thisMonth = useSyncExternalStore(subscribeNever, currentMonth, () => null);

  const stops = EXPERIENCE.map((job) => {
    const first = monthIndex(job.start);
    const last = job.end ? monthIndex(job.end) : Math.max(first, thisMonth ?? first);
    return { ...job, months: Array.from({ length: last - first + 1 }, (_, i) => last - i) };
  });
  useFlightPath(trackRef, stops.map(({ months }) => `${months[0]}:${months.length}`).join());

  return (
    <div className="mt-32 md:mt-44">
      <h2 className="statement">Where I&apos;ve shipped</h2>

      <div ref={trackRef} className={styles.track}>
        {/* Behind the letters: the path, what the ship has flown of it, and the light it carries */}
        <div className={styles.sky} aria-hidden>
          <svg className={styles.course}>
            <path data-part="course" />
          </svg>
          <div className={styles.flown} data-part="flown">
            <svg className={styles.course}>
              <path data-part="course" />
              <path data-part="course" />
            </svg>
          </div>
          <div className={styles.holder}>
            <div className={styles.light} data-part="light" />
            <div className={styles.heat} data-part="heat">
              <svg className={styles.course} data-part="heat-course">
                <path data-part="course" />
                <path data-part="course" />
              </svg>
            </div>
          </div>
        </div>

        <ol role="list">
          {stops.map(({ company, role, start, period, summary, highlights, months }, job) => (
            <li key={`${company} ${start}`} className={styles.stop}>
              <Company name={company} />

              <div className={styles.job}>
                <div className={styles.story}>
                  <div className={styles.row} data-part="row">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
                      <span className={`${styles.strong} text-lead font-semibold font-stretch-semi-expanded`}>{role}</span>
                      <span className="text-copy text-dusk tabular-nums">{period}</span>
                    </p>
                    {summary && <p className={`${styles.soft} mt-3 max-w-[56ch] text-copy`}>{summary}</p>}
                  </div>
                  <dl>
                    {highlights.map(({ title, text }, i) => (
                      <div key={i} className={`${styles.row} ${styles.highlight}`} data-part="row">
                        <dt className={`${styles.strong} text-copy font-semibold font-stretch-semi-expanded`}>{title}</dt>
                        <dd className={`${styles.soft} text-copy`}>{text}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className={styles.log} style={{ "--months": months.length } as CSSProperties} aria-hidden>
                  <div className={styles.lane} data-part="lane">
                    {months.map((month, i) => (
                      <i
                        key={month}
                        className={styles.tick}
                        data-part="tick"
                        data-year={month % 12 === 0 || undefined}
                        style={{ top: `${months.length > 1 ? (i / (months.length - 1)) * 100 : 0}%` }}
                      />
                    ))}
                    <Gate />
                    {/* Where it all started, and where the ship docks */}
                    {job === stops.length - 1 && <Gate />}
                  </div>
                  <Readout months={months} />
                </div>
              </div>
            </li>
          ))}
        </ol>

        {/* In front of every other letter, so the ship weaves through the names */}
        <div className={styles.front} aria-hidden>
          <div className={styles.holder} data-part="holder">
            <div className={styles.ship} data-part="ship">
              <svg viewBox="-24 -24 48 56">
                <path className={styles.flame} data-part="flame" d="M-5 -8L0 -62L5 -8L0 -11Z" />
                <path d="M0 29L-19 -17L-5.5 -9L0 -13Z" fill="#fffdf9" />
                <path d="M0 29L19 -17L5.5 -9L0 -13Z" fill="#e2aca2" />
                <path d="M0 15L-3.4 1L0 -4L3.4 1Z" fill="#4a0f0a" />
              </svg>
            </div>
          </div>
          {SPARKS.map((spark) => (
            <i key={spark} className={styles.spark} data-part="spark" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Gate() {
  return (
    <svg className={styles.gate} data-part="gate" viewBox="-36 -32 72 64">
      <path className={styles.ping} d={HEXAGON} />
      <path className={styles.hex} d={HEXAGON} />
    </svg>
  );
}

/** Fills the column from edge to edge, up to a limit. Long names wrap between words. */
function Company({ name }: { name: string }) {
  const words = name.split(" ");
  const size = {
    "--name-width": widthOf(name).toFixed(3),
    "--word-width": Math.max(...words.map(widthOf)).toFixed(3),
  } as CSSProperties;
  return (
    <h3 className={`${styles.company} font-display`} aria-label={name} style={size}>
      <span aria-hidden>
        {[...name].map((letter, i) =>
          letter === " " ? (
            " "
          ) : (
            <span key={i} className={styles.letter} data-part="letter" data-letter={letter}>
              <span data-letter={letter}>{letter}</span>
            </span>
          )
        )}
      </span>
    </h3>
  );
}

/** The date beside the ship, on reels like a mileage counter. */
function Readout({ months }: { months: number[] }) {
  const dates = months.map(monthParts);
  const years = [...new Set(dates.map(({ year }) => String(year)))];
  return (
    <div className={styles.readout} data-part="readout">
      <span className={`${styles.reel} font-semibold font-stretch-semi-expanded`}>
        <Strip part="month-strip" cells={dates.map(({ month }) => month)} />
      </span>
      <span className={`${styles.year} font-display`}>
        {[...years[0]].map((digit, place) => {
          const digits = years.map((year) => year[place]);
          const rolls = digits.some((other) => other !== digit);
          return (
            <span key={place} className={styles.reel}>
              {rolls ? <Strip part="year-strip" cells={digits} /> : <span>{digit}</span>}
            </span>
          );
        })}
      </span>
    </div>
  );
}

/** One reel. At rest it shows its last cell: the month the job started. */
function Strip({ part, cells }: { part: string; cells: string[] }) {
  return (
    <span className={styles.strip} data-part={part} style={{ translate: `0 ${(-100 * (cells.length - 1)) / cells.length}%` }}>
      {cells.map((cell, i) => (
        <span key={i}>{cell}</span>
      ))}
    </span>
  );
}
