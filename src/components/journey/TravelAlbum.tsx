import { useCallback, useRef } from "react";
import type { GlobeMethods } from "react-globe.gl";
import { chinaRegionByCode } from "../../data/chinaRegions";
import { usaStateByCode } from "../../data/usaStates";
import PhotoSheets from "../cutting-room/PhotoSheets";
import { favoriteFrames, photoPlaces, type PhotoPlace } from "./favoriteFrames";
import { unfold } from "./unfold";
import "./travel-album.css";

export type PhotoTarget = PhotoPlace & { title: string };

export async function prepareSheet() {
  // Decode behind the live globe. The grid reuses the same cached contact sheet.
  const stock = new Image();
  stock.src = favoriteFrames.sheetUrl(0);
  const lens = matchMedia("(prefers-reduced-motion: reduce)").matches ? undefined :
    import("./precisionLens").then(module => module.shutterLens).catch(() => undefined);
  const [, shutter] = await Promise.all([stock.decode(), lens]);
  return { shutter, rolls: new Map([[0, stock]]) };
}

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
      const image = new Image();
      rolls.set(n, image);
      image.onerror = () => {
        image.onerror = null;
        if (!el.open) return;
        image.src = favoriteFrames.sheetUrl(n) + "?retry=1";
        reveal(n, image);
      };
      image.src = favoriteFrames.sheetUrl(n);
      reveal(n, image);
    }
  }, { root: grid, rootMargin: "480px 0px" });
  for (const tile of grid.querySelectorAll<HTMLElement>("[data-roll]")) {
    if (!rolls.has(Number(tile.dataset.roll))) observer.observe(tile);
  }
  return observer;
}

export type Stock = Awaited<ReturnType<typeof prepareSheet>>;
interface Props {
  stock: Stock;
  globe?: GlobeMethods;
  onCovered: (covered: boolean) => void;
  onReturn: (target?: PhotoTarget) => void;
  onClose: () => void;
}

export default function TravelAlbum({ stock, globe, onCovered, onReturn, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>();
  const flight = useRef<ReturnType<typeof unfold>>();

  const enter = useCallback((el: HTMLDialogElement) => {
    dialog.current = el;
    const observer = observeRolls(el, stock.rolls);
    flight.current = unfold(el, "open", () => onCovered(true), stock, globe);
    return () => {
      observer.disconnect();
      flight.current?.cancel();
      dialog.current = undefined;
    };
  }, [onCovered, stock, globe]);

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

  return <PhotoSheets atlas={{ ...favoriteFrames, enter, leave, locateLabel }}/>;
}
