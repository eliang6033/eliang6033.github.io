import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { siteContent } from "../config/siteContent";

export function Navbar({ onTravel }: { onTravel: () => void }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = siteContent.navigation;
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (e.target instanceof Node && !header.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  return <header ref={header}>
    <div className="wrap mast">
      <a href="#home" className="identity" onClick={() => setOpen(false)}>
        <i aria-hidden="true">{nav.brandMark}</i><span>{nav.brand}</span>
      </a>
      <button ref={toggle} id="menu" type="button" aria-controls="menu-links"
        aria-label={open ? nav.closeMenuLabel : nav.openMenuLabel} aria-expanded={open}
        onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav id="menu-links" aria-label={nav.menuLabel}>
        {nav.items.map(item => item.href === "#travel"
          ? <button key={item.href} type="button" aria-haspopup="dialog" onClick={e => {
              (open ? toggle.current : e.currentTarget)?.focus({preventScroll:true});
              setOpen(false); onTravel();
            }}>{item.label}</button>
          : <a key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</a>)}
      </nav>
    </div>
  </header>;
}
