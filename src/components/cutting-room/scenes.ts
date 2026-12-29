type Note = {
  title: string;
  text: string;
  shots: [id: string, caption: string][];
  reveal?: string;
};

type Chapter = {
  subject: string;
  marker: string;
  cover: string;
  notes: Note[];
};

export const clips = new Set(["rule", "pronoun", "strip", "mosaic", "initial", "words", "projector", "globe", "hainan", "straight"]);

export const schoolYears = [7, 8, 9, 10, 12, "UCSD"] as const;

export const reels: Chapter[] = [
  {
    subject: "Opening", marker: "Prologue", cover: "emerald",
    notes: [
      {
        title: "The robot borrowed my glasses",
        text: "I gave the robot my frames as a little Easter egg. I wonder how many people noticed.",
        shots: [["wipe", "Before & after"], ["frames", "My glasses"], ["emerald", "The robot’s"]],
      },
      {
        title: "Choosing photos that look different",
        text: "I thought the more countries I included, the more varied the opening would look. Then I took the names off these four photos. At a glance, I could barely tell them apart.",
        reveal: "Four countries, and I’d taken almost the same picture in each one. I started arranging the opening by hand, looking at the shapes and colors next to each other instead of the pins on the map.",
        shots: [["distance", "Without labels"], ["reveal", "Show places"]],
      },
      {
        title: "Why the frames stay still",
        text: "I loved the idea of a moving filmstrip until I tried to read the place names. It made me dizzy. Keeping the frames still and changing the photos let me show more places, and I could finally look at them.",
        shots: [["strip", "The moving filmstrip"], ["mosaic", "The opening now"]],
      },
    ],
  },
  {
    subject: "Home", marker: "The cover", cover: "hero",
    notes: [
      {
        title: "Researcher, Traveler, Student",
        text: "I chose these three words because I think they’ll always fit me. I might be asking different questions in a few years, about AI or about what to do with my life. I hope I’ll still be traveling, and still be humble enough to learn from whoever’s sitting next to me.",
        shots: [["hero", "Home"]],
      },
    ],
  },
  {
    subject: "Publications", marker: "Chapter I", cover: "papers",
    notes: [
      {
        title: "If you came for a paper",
        text: "You shouldn’t have to sit through my film to read my research. I put Skip on the opening and Publications in the top menu. I also moved the chapter title onto the page with the papers, so the first scroll gets you straight to the list.",
        shots: [["papers", "Publications"], ["skip", "The Skip button"]],
      },
      {
        title: "Why I kept the title",
        text: "“I explore the world, and I teach machines to understand it.” I liked that I could turn that line into the question behind my research: How do machines see the world? Watch “world” and “machines” trade places.",
        shots: [["words", "The transition"], ["hero", "Home"], ["papers", "Chapter I"]],
      },
    ],
  },
  {
    subject: "Internships", marker: "Chapter II", cover: "internships",
    notes: [
      {
        title: "Two scrolls for one letter",
        text: "I wanted to try an Apple-style transition. The I in “In progress” flew up into “Where I learned to build.” It was hard to follow, and it took another scroll to reach the internships. I kept the headings on the page and let a thin line do the work.",
        shots: [["initial", "The old cut"], ["rule", "The new cut"], ["internships", "All internships"]],
      },
      {
        title: "I did sneak one in",
        text: "I couldn’t quite let go of that I. Watch the first letter of “Internships” above the title. It becomes the I in “The world I explore.”",
        shots: [["pronoun", "Into Travel"], ["internships", "Find the I"]],
      },
    ],
  },
  {
    subject: "Travel", marker: "Chapter III", cover: "hainan",
    notes: [
      {
        title: "A small island gets top billing",
        text: "I was born on Hainan. It’s easy to miss on a globe, so for a few seconds I gave it the whole screen.",
        shots: [["hainan", "Hainan"], ["globe", "Zoom out"]],
      },
      {
        title: "Watch the last plane",
        text: "I lined up all 13 takeoffs by year, starting with home in China. Then come Japan, Canada and the US. See that last plane turning south? That’s Singapore, 2026.",
        shots: [["globe", "From Hainan, year by year"]],
      },
      {
        title: "A closer look at the globe",
        text: "I grew up in both China and the US. Two dots on the globe didn’t say much about that. Click China or the US in Travel and the globe opens up into the provinces and states I’ve visited.",
        shots: [["china-map", "China"], ["us-map", "United States"], ["globe", "The globe"]],
      },
      {
        title: "What happened to 11th grade?",
        text: "I moved from Hainan to San Jose at 12, between sixth and seventh grade. I went straight from tenth to twelfth and started at UC San Diego five years after the move.",
        shots: [["school-years", "Hainan → San Jose → San Diego"]],
      },
    ],
  },
  {
    subject: "Sports", marker: "Chapter IV", cover: "straight",
    notes: [
      {
        title: "Why a projector?",
        text: "Each button on the projector takes me back to a different part of my life. Pick skeet shooting and I’m on my high school team. Pick show jumping and I’m back in elementary school.",
        shots: [["straight", "Loading a reel"], ["sports-screen", "At the start"]],
      },
      {
        title: "The valley I never rode through",
        text: "I asked AI to help me make four first-person games. You could shoot clay targets, ride a trail, jump a fence on horseback or kick a soccer ball. But I’d never been to this valley. AI could help me build a game. It couldn’t give me a memory of riding there.",
        shots: [["sports-valley", "AI valley"], ["sports-game", "The prototype"], ["sports-screen", "My actual bike"]],
      },
    ],
  },
  {
    subject: "Contact", marker: "Epilogue", cover: "contact",
    notes: [
      {
        title: "Why “The next chapter”?",
        text: "I could have put “The End” on the screen. But I like to think there’s always another chapter ahead. For all I know, it might start with an email from you.",
        shots: [["projector", "The last transition"], ["contact", "Contact"]],
      },
    ],
  },
];
