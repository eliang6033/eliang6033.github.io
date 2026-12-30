import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { travelLocationByIsoCode } from "../../data/travel";
import { travelPreviewContent } from "../../data/travelPreviewContent";
import { CoconutPostcard } from "./CoconutPostcard";
import { HainanStamp } from "./HainanStamps";
import { turnPostcard } from "./turnPostcard";
import "./hainan-caption.css";

const facts = [
  {
    question: "Picture a coconut.",
    prompt: "What color came to mind?",
    answers: [
      { label: "Ready", title: "Was yours green?", text: "My favorites are red. The water tastes richer and the flesh is more tender." },
    ],
    aside: "If you’re waiting for a green one to turn red, you’re under the wrong tree.",
  },
  {
    question: "Have you ever had Hainanese chicken rice outside Hainan?",
    prompt: "Maybe in Singapore, the US, or somewhere else?",
    answers: [
      { label: "I have", title: "Was it Wenchang chicken?", text: "If it wasn’t, it wasn’t authentic Hainanese chicken rice." },
      { label: "Not yet", title: "Then let’s get your first plate right.", text: "For authentic Hainanese chicken rice, you need Wenchang chicken, a breed from my island." },
    ],
    aside: "I’m from Hainan. I get to say that.",
  },
  {
    question: "Ever heard of “Dad Tea”?",
    answers: [
      { label: "I have", title: "Then you know the drill.", text: "I’ll grab a table and order tea and pastries. You bring the gossip. We’ve got all afternoon." },
      { label: "Not yet", title: "Pull up a chair.", text: "In Hainan, “Dad Tea” is an excuse to order a pot of tea, share some pastries and spend hours catching up with friends." },
    ],
    aside: "Dads are optional.",
  },
];

function HaikouPostmark() {
  return <svg className="haikou-postmark" viewBox="0 0 146 96" aria-hidden="true" fill="none" stroke="currentColor">
    {[34, 43, 52, 61].map(y => <path key={y} d={`M1 ${y} c16 -11 30 10 53 0`} />)}
    <circle cx="98" cy="48" r="44" strokeWidth="1.6" />
    <circle cx="98" cy="48" r="40.5" />
    <circle cx="98" cy="48" r="26.5" />
    <path id="haikou-north" d="M65 48a33 33 0 0 1 66 0" stroke="none" />
    <path id="haikou-south" d="M61 48a37 37 0 0 0 74 0" stroke="none" />
    <g fill="currentColor" stroke="none" textAnchor="middle" fontSize="10" fontWeight="600" letterSpacing="2.6">
      <text><textPath href="#haikou-north" startOffset="50%">HAIKOU</textPath></text>
      <text><textPath href="#haikou-south" startOffset="50%">HAINAN</textPath></text>
      <circle cx="64" cy="48" r="1.7" /><circle cx="132" cy="48" r="1.7" />
      <path d="M79 62q9-5 20 0Zm7-2q7-10 5-23 5 13-1 23ZM91 38q-10-3-14 6 6-4 14-6-11-6-14-1 6-2 14 1-10-4-7-12 2 6 7 12 0-11 9-11-7 5-9 11 9-9 17 0-9-3-17 0 10-1 11 10-4-7-11-10Z" />
    </g>
    <path d="M103 53a7 7 0 0 1 14 0m-20 0h25m-19 4h15m-16 4h13m-8 4h4" strokeWidth="1.5" strokeLinecap="round" />
  </svg>;
}

export function HainanCaption() {
  const card = useRef<HTMLDialogElement>(null);
  const print = useRef<HTMLButtonElement>(null);
  const turn = useRef<ReturnType<typeof turnPostcard>>();
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<number[]>([]);
  const index = Math.floor(step / 2);
  const fact = facts[index];
  const answer = step % 2 ? fact.answers[choices[index]] : undefined;
  const last = step === facts.length * 2 - 1;

  function show(next: number) {
    const dialog = card.current!;
    if (dialog.hasAttribute("data-returning")) return;
    dialog.querySelector<HTMLElement>(".facts-content")!.scrollTop = 0;
    setStep(next);
  }
  function choose(option: number) {
    setChoices([...choices.slice(0, index), option]);
    show(step + 1);
  }
  function open() {
    const dialog = card.current!;
    if (!dialog.open) turn.current = turnPostcard(print.current!, dialog);
  }
  function close() {
    turn.current?.();
  }
  return (
    <>
      <button type="button" className="facts-trigger" ref={print} aria-label="Fun Facts" aria-haspopup="dialog" onClick={open}>
        <CoconutPostcard developed={choices.length > 0} />
      </button>
      <p>{travelPreviewContent.origin}</p>
      <span>{travelLocationByIsoCode.get("CHN")?.highlight}</span>
      <dialog className="hainan-facts" ref={card} aria-labelledby="hainan-facts-title"
        onClose={() => { if (last) setStep(0); }}
        onCancel={event => { event.preventDefault(); close(); }}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <div className="turn-print" aria-hidden="true">
          <svg className="postcard-art" viewBox="0 0 360 200"><use href="#coconut-print" /></svg>
        </div>
        <div className="hainan-paper">
          <button type="button" className="facts-close" aria-label="Close fun facts" onClick={close}>
            <X size={22} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <div className="facts-content">
            <div className="facts-head">
              <h2 id="hainan-facts-title">Fun <i>Facts</i></h2>
              <div className="facts-count" role="group" aria-label={`Question ${index + 1} of ${facts.length}`}>
                <b>0{index + 1}</b> / 0{facts.length}
              </div>
            </div>
            <div className="facts-scene" key={index} data-revealed={!!answer}>
              <div className="facts-stamp" aria-hidden="true">
                <HainanStamp index={index} />
                {answer && <HaikouPostmark />}
              </div>
              <div className="facts-message" aria-live="polite" aria-atomic="true">
                <div key={step}>
                  <h3>{answer?.title ?? fact.question}</h3>
                  {answer ? <p>{answer.text} <em>{fact.aside}</em></p> : fact.prompt && <p>{fact.prompt}</p>}
                </div>
              </div>
            </div>
            <div className="facts-actions">
              {step > 0 && <button className="fact-back" type="button" onClick={() => show(step - 1)}>
                <ArrowLeft aria-hidden="true" size={17} /> Back
              </button>}
              {answer
                ? <button className="fact-action" type="button" onClick={() => last ? close() : show(step + 1)}>
                    {last ? "Done" : "Next"}{!last && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                : fact.answers.map((option, i) => (
                  <button key={option.label} className="fact-action" type="button" onClick={() => choose(i)}>
                    {option.label}{index === 0 && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
