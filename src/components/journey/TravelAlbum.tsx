import { useCallback, useRef } from "react";
import { chinaRegionByCode } from "../../data/chinaRegions";
import { usaStateByCode } from "../../data/usaStates";
import PhotoSheets from "../cutting-room/PhotoSheets";
import { favoriteFrames, photoPlaces, type PhotoPlace } from "./favoriteFrames";
import { unfold } from "./unfold";
import "./travel-album.css";

export type PhotoTarget = PhotoPlace & { title: string };

export async function prepareSheet(page: number) {
  // Decode behind the live globe. The grid reuses the same cached contact sheet.
  const stock = new Image();
  stock.src = favoriteFrames.sheetUrl(page);
  await stock.decode();
}

interface Props {
  initialPage: number;
  canFly: boolean;
  onCovered: (covered: boolean) => void;
  onReturn: (page: number, target?: PhotoTarget) => void;
  onClose: () => void;
}

export default function TravelAlbum({ initialPage, canFly, onCovered, onReturn, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>();
  const flight = useRef<ReturnType<typeof unfold>>();

  const enter = useCallback((el: HTMLDialogElement) => {
    dialog.current = el;
    flight.current = unfold(el, "open", () => onCovered(true));
    return () => {
      flight.current?.cancel();
      dialog.current = undefined;
    };
  }, [onCovered]);

  function leave(page: number, index?: number, title?: string) {
    const el = dialog.current;
    if (!el || el.dataset.inFlight === "close") return;
    // Escape during the opening runs the same frames back from this instant.
    if (el.dataset.inFlight === "open") {
      flight.current?.rewind(onClose);
      return;
    }
    const place = index === undefined ? null : photoPlaces[index];
    onReturn(page, place && title ? { ...place, title } : undefined);
    flight.current = unfold(el, "close", onClose);
  }

  function locateLabel(index: number) {
    const place = photoPlaces[index];
    if (place.country === "USA") return `Show ${usaStateByCode.get(place.region)!.name} on map`;
    if (place.country === "CHN") return `Show ${chinaRegionByCode.get(place.region)!.name} on map`;
    return canFly ? "Show on globe" : null;
  }

  return <PhotoSheets atlas={{ ...favoriteFrames, initialPage, enter, leave, locateLabel }}/>;
}
