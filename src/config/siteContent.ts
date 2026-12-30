import type { SocialLink } from "../types/content";

const provinceCount = (count: number) => `${count} ${count === 1 ? "province" : "provinces"}`;
const stateCount = (count: number) => `${count} ${count === 1 ? "state" : "states"}`;

export const siteContent = {
  seo: {
    title: "Eli Liang - Homepage",
    description:
      "Qifeng (Eli) Liang studies Mathematics–Computer Science and Cognitive Science at UC San Diego. His research focuses on robot learning and world models.",
    socialTitle: "Eli Liang - Homepage",
    socialDescription:
      "A researcher exploring intelligent systems and the real world—one project and one journey at a time.",
    socialImage: "/og-v2.png",
    twitterCard: "summary_large_image",
  },
  navigation: {
    brand: "Qifeng (Eli) Liang",
    brandMark: "E",
    menuLabel: "Main navigation",
    openMenuLabel: "Open navigation menu",
    closeMenuLabel: "Close navigation menu",
    items: [
      { label: "Publications", href: "#research" },
      { label: "Internship", href: "#experience" },
      { label: "Travel", href: "#interests" },
      { label: "Sports", href: "#sports" },
      { label: "Contact", href: "#contact" },
    ],
  },
  hero: {
    eyebrow: ["Researcher", "Traveler", "Student"],
    interestLabel: "Research interests",
    researchFocus: ["Embodied Intelligence", "World Models", "Robotics"],
    name: "Qifeng (Eli) Liang",
    nameParts: ["Qifeng", "(Eli)", "Liang"],
    statement: "I explore the world,\nand I teach machines to understand it.",
    education: "Undergraduate at UC San Diego",
    degrees: "Math–CS & Cognitive Science",
    specialization: "Machine Learning & Neural Computation",
    school: "University of California San Diego",
    scrollHint: "Scroll to explore",
    portraitAlt: "Portrait of Qifeng (Eli) Liang.",
    visualCenterLabel: "Intelligence",
    visualNodes: ["AI", "Robotics", "World Models", "Travel"],
  },
  about: {
    eyebrow: "01 · About",
    title: "About Me",
    paragraphs: [
      "I currently study Mathematics–Computer Science and Cognitive Science at UC San Diego. My interests sit at the intersection of artificial intelligence, robotics, embodied intelligence, and world models.",
      "I enjoy traveling, photography, mountain biking, clay target shooting, gaming, sci-fi movies, and experiencing different cultures. This space connects my academic work with my exploration of the physical world.",
    ],
    facts: {
      location: {
        value: "San Diego, CA",
        label: "Based at UC San Diego",
      },
      focus: {
        value: "AI + Robotics",
        label: "Research focus",
      },
      countries: {
        label: "Countries and counting",
      },
    },
  },
  chapterLabel: "Chapter",
  chapters: {
    publications: { numeral: "I", lead: "How machines", emphasis: "see the world.", match: ["machines", "world"] },
    experience: { numeral: "II", lead: "Where I learned", emphasis: "to build." },
    travel: { numeral: "III", lead: "The world", emphasis: "I explore." },
    sports: { numeral: "IV", label: "Sports", lead: "How I", emphasis: "interact with the world." },
    contact: { marker: "Epilogue", lead: "The next", emphasis: "chapter." },
  },
  projects: {
    publications: "Publications",
    experienceHeading: "Internships",
    cv: "Full CV",
    ongoing: { status: "In progress", title: "Robot Failure Recovery" },
    eyebrow: "02 · Research & Internship",
    title: "Research & Internship",
    cardAriaPrefix: "Research and internship item:",
  },
  journeyPreview: {
    eyebrow: "03 · Journey",
    title: "My Journey",
    subtitle: "Explore the places that have shaped my journey.",
    action: "Launch Interactive Globe",
    previewLabel: "Interactive globe preview",
    orbitLabel: "13 places, one evolving perspective",
  },
  hobbies: {
    eyebrow: "04 · Beyond Research",
    title: "Beyond Research",
  },
  contact: {
    eyebrow: "05 · Contact",
    title: "Let’s Connect",
    introduction:
      "I’m always interested in conversations about AI, robotics, research, and new ideas.",
    linksLabel: "Contact and profile links",
  },
  footer: {
    replay: "Replay intro",
    experimentTitle: "What is embodied intelligence?",
    credits: "Image credits & sources",
    dismiss: "Close",
    sourceSections: [
      { title: "About this site", text: "Portrait and travel records by Eli Liang. The binocular robot is an original concept rendered in Three.js. An ImageGen illustration is used when 3D rendering is unavailable." },
      { title: "Interactive globe", text: "Earth imagery from NASA Blue Marble. Land surface and shallow water by Reto Stöckli, NASA Goddard Space Flight Center. Topography by USGS EROS Data Center. Regional imagery from NASA Earth Observatory’s Blue Marble Next Generation.", links: [
        { label: "NASA Blue Marble", href: "https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/" },
        { label: "Blue Marble: Next Generation", href: "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/" },
      ] },
      { title: "Sports", text: "Personal photographs and race results. AI-assisted retouching on selected photographs and the trophy cutout." },
      { title: "Software", text: "Three.js is distributed under the MIT License.", links: [{ label: "Three.js license", href: "/licenses/three.txt" }] },
    ],
    copyrightOwner: "Qifeng(Eli) Liang",
    builtWith: "Built with React",
    backToTop: "Back to top",
  },
  journeyMode: {
    ariaLabel: "Interactive travel journey",
    backToHome: "Back to Home",
    backToGlobe: "Back to Globe",
    instructions: "Drag to rotate · Scroll to continue",
    provinceCount,
    stateCount,
    provincesVisited: (count: number) => `${provinceCount(count)} visited`,
    statesVisited: (count: number) => `${stateCount(count)} visited`,
    closeDetails: "Close country details",
    photoPlaceholder: "Travel photography placeholder",
    regionalNote: "Regional map coming in a future update.",
    citiesTitle: "Places",
    selectedCountryLabel: "Selected country",
  },
  chinaRegionalMode: {
    ariaLabel: "Map of China's provinces",
    eyebrow: "Province map",
    title: "China",
    loading: "Loading province map",
    loadError: "The province map could not be loaded.",
    retry: "Retry",
  },
  usaRegionalMode: {
    ariaLabel: "United States regional journey map",
    mapAriaLabel: "United States visited states map",
    alaskaInsetLabel: "Inset",
    eyebrow: "Regional map",
    title: "United States",
    loading: "Loading regional map",
    loadError: "The regional map could not be loaded.",
    retry: "Retry",
  },
} as const;

export const socialLinks: SocialLink[] = [
  { label: "Resume", href: "/resume.pdf", icon: "resume" },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/qifeng-liang/",
    icon: "linkedin",
  },
  { label: "Email", href: "mailto:eliliang6033@gmail.com", icon: "email" },
  {
    label: "Google Scholar",
    href: "https://scholar.google.com/citations?user=OsXf7tUAAAAJ&hl=en",
    icon: "scholar",
  },
];

/**
 * Component-level status text lives here so temporary UI states never become
 * scattered hard-coded copy. Edit these alongside the rest of the site copy.
 */
export const uiStatusText = {
  loadingJourney: "Preparing the interactive globe…",
  initializingGlobe: "Initializing globe…",
  journeyLoadError: "The Journey interface could not be loaded.",
  countryDataError: "The world map could not be loaded.",
  retryGlobe: "Retry",
  notVisited: "Not yet part of the journey.",
  linkPlaceholder: "Placeholder link — update it in src/config/siteContent.ts",
  unavailableLink: "This link is ready for your real URL.",
} as const;

export const themeTokens = {
  colors: {
    page: "#EEF3F8",
    surface: "#F8FAFC",
    surfaceBlue: "#E3F2F7",
    ink: "#07111F",
    muted: "#526174",
    dark: "#030A16",
    darkSurface: "#071423",
    cyan: "#1CC8E5",
    brightCyan: "#38D9F5",
    electricBlue: "#397BFF",
    gold: "#D9A73E",
    border: "rgba(18, 75, 105, 0.16)",
  },
} as const;
