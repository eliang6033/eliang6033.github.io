import { useCallback, useRef } from "react";
import type { GlobeMethods } from "react-globe.gl";
import { chinaRegionByCode } from "../../data/chinaRegions";
import { usaStateByCode } from "../../data/usaStates";
import PhotoSheets from "../cutting-room/PhotoSheets";
import { favoriteFrames, photoPlaces, type PhotoPlace } from "./favoriteFrames";
import { loadRoll, type Stock } from "./frameStock";
import { unfold } from "./unfold";
import "./travel-album.css";

export type PhotoTarget = PhotoPlace & { title: string };

// Keep one uninterrupted grid, but fetch the thumbnail strips only as
// their first visible tiles approach the viewport. Full photos stay on demand.
function observeRolls(el: HTMLDialogElement, rolls: Map<number, HTMLImageElement>) {
  const grid = el.querySelector<HTMLElement>(".print-scroll")!;
  const reveal = (n: number, image: HTMLImageElement) => grid.style.setProperty(`--roll-${n}`, `url("${image.src}")`);
  rolls.forEach((image, n) => reveal(n, image));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const n = Number((entry.target as HTMLElement).dataset.roll);
      observer.unobserve(entry.target);
      if (rolls.has(n)) continue;
      const image = loadRoll(n);
      rolls.set(n, image);
      image.onerror = () => {
        image.onerror = null;
        if (!el.open) return;
        const retry = loadRoll(n, true);
        rolls.set(n, retry);
        reveal(n, retry);
      };
      reveal(n, image);
    }
  }, { root: grid, rootMargin: "480px 0px" });
  for (const tile of grid.querySelectorAll<HTMLElement>("[data-roll]")) {
    if (!rolls.has(Number(tile.dataset.roll))) observer.observe(tile);
  }
  return observer;
}

interface Props {
  stock: Stock;
  globe?: GlobeMethods;
  onCovered: (covered: boolean) => void;
  onReturn: (target?: PhotoTarget) => void;
  onClose: () => void;
  onError: () => void;
}

export default function TravelAlbum({ stock, globe, onCovered, onReturn, onClose, onError }: Props) {
  const dialog = useRef<HTMLDialogElement>();
  const flight = useRef<ReturnType<typeof unfold>>();

  const enter = useCallback((el: HTMLDialogElement) => {
    dialog.current = el;
    const observer = observeRolls(el, stock.rolls);
    flight.current = unfold(el, "open", () => onCovered(true), stock, globe, onError);
    return () => {
      observer.disconnect();
      flight.current?.cancel();
      dialog.current = undefined;
    };
  }, [onCovered, stock, globe, onError]);

  function leave(index?: number, title?: string) {
    const el = dialog.current;
    if (!el || el.dataset.inFlight === "close") return;
    // Escape during the opening runs the same frames back from this instant.
    if (el.dataset.inFlight === "open") {
      flight.current?.rewind(onClose);
      return;
    }
    const place = index === undefined ? null : photoPlaces[index];
    onReturn(place && title ? { ...place, title } : undefined);
    flight.current = unfold(el, "close", onClose, stock, globe);
  }

  function locateLabel(index: number) {
    const place = photoPlaces[index];
    if (place.country === "USA") return `Show ${usaStateByCode.get(place.region)!.name} on map`;
    if (place.country === "CHN") return `Show ${chinaRegionByCode.get(place.region)!.name} on map`;
    return globe ? "Show on globe" : null;
  }

  return <PhotoSheets atlas={{ ...favoriteFrames, enter, leave, locateLabel,
    thumbnailUrl: page => stock.rolls.get(page)?.src }}/>;
}
