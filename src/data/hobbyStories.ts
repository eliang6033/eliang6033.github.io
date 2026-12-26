export interface HobbyPhoto {
  src: string;
  clip?: { src: string; description: string };
  alt: string;
  caption: string;
  crop?: "square" | "wide" | "trophy" | "interview" | "shore";
}

interface HobbyStory {
  id: string;
  label: string;
  context: string;
  title: [string, string?];
  text: string;
  photos: HobbyPhoto[];
  results?: { src: string; alt: string };
}

export const hobbyStories: HobbyStory[] = [
  {
    id: "skeet", label: "Skeet shooting",
    context: "At the range",
    title: ["Skeet", "Shooting"],
    text: "For two years, I competed every week during the season on my high school’s varsity skeet team. Each score counted toward the statewide standings in California. I was honored to finish first on my team in spring 2023.",
    photos: [
      { src: "/hobbies/range-portrait.webp", caption: "At the range", crop: "wide",
        clip: { src: "/hobbies/skeet-clip.mp4", description: "I take two shots as the clays fly above the trees." },
        alt: "Two orange clay fragments against a cloudy sky at the shooting range." },
      { src: "/hobbies/trophy-studio.webp", caption: "Best Shot in School", crop: "trophy",
        alt: "My trophy for Best Shot in School, spring 2023 skeet team." },
    ],
  },
  {
    id: "cycling", label: "Mountain biking",
    context: "On the trails",
    title: ["Mountain", "Biking"],
    text: "I ride trails and sometimes race. One of those races was the 2022 Cycle of Hope, which drew 50 riders. At 15, I placed second in the adult division.",
    results: {
      src: "/hobbies/results-top-three.webp",
      alt: "Cycle of Hope results. First, age 27, 48:19. Second, Qifeng Liang, age 15, 51:39. Third, age 55, 53:24.",
    },
    photos: [
      { src: "/hobbies/cycling.webp", caption: "At the start", crop: "square",
        alt: "On my mountain bike in a red helmet, with the Cycle of Hope banner behind me." },
      { src: "/hobbies/interview.webp", caption: "An interview after finishing second", crop: "interview",
        alt: "Being interviewed beside the course, still wearing my helmet." },
    ],
  },
  {
    id: "riding", label: "Show jumping",
    context: "In the arena",
    title: ["Show", "Jumping"],
    text: "In elementary school, I trained in show jumping, learning to ride a horse over a course of fences.",
    photos: [
      { src: "/hobbies/riding.webp", caption: "At the training grounds",
        alt: "Looking back with a smile from the saddle." },
      { src: "/hobbies/beach.webp", crop: "shore", caption: "Along the shoreline",
        alt: "Riding toward the camera along the beach, with the sea beside us." },
    ],
  },
  {
    id: "football", label: "Soccer",
    context: "From the field to the stands",
    title: ["Soccer"],
    text: "I played on my elementary school’s soccer team in Haikou.",
    photos: [
      { src: "/hobbies/football-team-full.webp", caption: "My team in Haikou",
        alt: "Our team in black shirts and red socks, gathered around a soccer ball." },
      { src: "/hobbies/world-cup.webp", caption: "World Cup · Santa Clara",
        alt: "The field and the stands under floodlights at the World Cup." },
      { src: "/hobbies/cup-la.webp", caption: "World Cup · Los Angeles",
        alt: "Inside the Los Angeles World Cup stadium, looking up at the ring-shaped screen." },
    ],
  },
];
