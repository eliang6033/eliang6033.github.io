import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { siteContent } from "../../config/siteContent";
import Experiment from "./Experiment";
import "./room.css";

export default function ExperimentDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = siteContent.footer.experimentTitle;

  useLayoutEffect(() => {
    const el = dialog.current!;
    const previousTitle = document.title;
    document.title = title + " — Qifeng Liang";
    el.showModal();
    el.focus({ preventScroll: true });
    return () => {
      el.close();
      document.title = previousTitle;
    };
  }, [title]);

  return <dialog className="cutting-room" ref={dialog} aria-label={title}
    onCancel={event => { event.preventDefault(); location.hash = "contact"; }}>
    <div className="edit-shell">
      <div className="edit-bar">
        <span>{title}</span>
        <button type="button" aria-label="Close and return to the epilogue" className="edit-x"
          onClick={() => { location.hash = "contact"; }}><X size={21}/></button>
      </div>
      <Experiment/>
    </div>
  </dialog>;
}
