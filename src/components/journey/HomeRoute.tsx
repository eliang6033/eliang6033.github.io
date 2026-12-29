import type { CSSProperties } from "react";
import { homeStops } from "../../data/travel";
import "./home-route.css";

export function HomeRoute() {
  const legs = Math.max(1, homeStops.length - 1);
  return (
    <ol className="home-route" aria-label="Places I've called home"
      style={{ "--stops": homeStops.length, "--legs": legs } as CSSProperties}>
      {homeStops.map(({ place, chapter, from, until }, index) => (
        <li key={place + from} style={{ "--index": index } as CSSProperties}>
          <span className="home-years">{from}–{until ?? homeStops[index + 1]?.from ?? "Present"}</span>
          <strong>{place}</strong>
          <span>{chapter}</span>
        </li>
      ))}
    </ol>
  );
}
