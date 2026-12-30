import type { Career } from "@/lib/cosmos/career";
import { CURVE_H, CURVE_W, curveDots, curveLine, curveX, curveYears } from "@/lib/cosmos/lightcurve";
import { Flip } from "./Flip";

/** The star's brightness over the years. Every dip is a job. */
export function LightCurve({ career }: { career: Career }) {
  const at = (month: number) => (curveX(career, month) / CURVE_W) * 100;
  return (
    <div className="curve" data-curve>
      <div className="curve-drawing" aria-hidden>
        <Flip>
          <svg viewBox={`0 0 ${CURVE_W} ${CURVE_H}`} preserveAspectRatio="none">
            <path className="curve-dots" d={curveDots(career)} />
            <path className="curve-line" d={curveLine(career)} />
          </svg>
          <i className="curve-cursor" />
          {curveYears(career).map(({ year, x }) => (
            <span key={year} className="curve-year" style={{ left: `clamp(17px, ${x}%, calc(100% - 17px))` }}>
              {year}
            </span>
          ))}
        </Flip>
      </div>
      <ul aria-label="Jump to a job">
        {career.transits.map((t) => (
          <li
            key={t.id}
            data-dip
            style={{
              left: `${at(t.from)}%`,
              width: `${at(t.to) - at(t.from)}%`,
              // When jobs overlap, the shorter one stays reachable.
              zIndex: 1000 - Math.round(t.to - t.from),
            }}
          >
            <a href={`#${t.id}`} aria-label={`${t.company}, ${t.period}`}>
              <span>{t.company}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
