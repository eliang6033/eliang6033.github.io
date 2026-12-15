import type {
  InternshipCategoryContent,
  InternshipEntry,
  ResearchCategoryContent,
  ResearchEntry,
} from "../types/content";

export const researchCategory: ResearchCategoryContent = {
  number: "01",
  label: "Research",
  listTitle: "Publication",
  emptyState: "Selected research and publications coming soon.",
};

export const internshipCategory: InternshipCategoryContent = {
  number: "02",
  label: "Internships",
};

export const researchEntries: ResearchEntry[] = [
  {
    id: "w0",
    credit: "Co-first author",
    status: "Preprint · 2026",
    title:
      "Ropedia W0: Scaling Loco-Manipulation World Models across Embodiments with Human Experience",
    authors: [
      { name: "Tianqi Liu", marker: "*" },
      { name: "Hanfei Zhao", marker: "*" },
      { name: "Qifeng Liang", marker: "*", highlight: true },
      { name: "Hui En Pang" },
      { name: "Jiarui Xu" },
      { name: "Sayang Mu" },
      { name: "Penghao Qiu" },
      { name: "YingSheng Zhang" },
      { name: "Jun Wang" },
      { name: "Ziang Cao" },
      { name: "Mingze Sun" },
      { name: "Yukang Cao" },
      { name: "Fangzhou Hong" },
      { name: "Zhaoxi Chen" },
      { name: "Ziwei Liu" },
    ],
    authorNote: "* Equal contribution",
    links: [
      { label: "Paper", url: "https://arxiv.org/abs/2610.26855" },
      { label: "Project", url: "https://ropedia.github.io/ropedia-w0/" },
    ],
  },
  {
    id: "nex",
    credit: "Co-author",
    status: "TPAMI revision · Under review",
    title: "4DNeX: Feed-Forward 4D Generative Modeling Made Easy",
    authors: [
      { name: "Zhaoxi Chen" },
      { name: "Tianqi Liu" },
      { name: "Long Zhuo" },
      { name: "Jiawei Ren" },
      { name: "Zeng Tao" },
      { name: "He Zhu" },
      { name: "Qifeng Liang", highlight: true },
      { name: "Hanfei Zhao" },
      { name: "Fangzhou Hong" },
      { name: "Liang Pan" },
      { name: "Ziwei Liu" },
    ],
    authorNote: "Authors shown for the TPAMI revision. The linked preprint is the original 2025 version.",
    links: [
      { label: "2025 preprint", url: "https://arxiv.org/abs/2508.13154" },
      { label: "Project", url: "https://4dnex.github.io/" },
    ],
  },
  {
    id: "csd",
    credit: "Co-author",
    status: "Under review",
    title: "Certified Self-Distillation for Safe Execution of Generated Plans",
    authors: [
      { name: "Azra Begzadić", marker: "*" },
      { name: "Boyang Li", marker: "*" },
      { name: "Shengfan Cao", marker: "*" },
      { name: "Qifeng Liang", highlight: true },
      { name: "Sylvia Herbert" },
      { name: "Jorge Cortés" },
    ],
    authorNote: "* Equal contribution",
  },
];

export const internshipEntries: InternshipEntry[] = [
  {
    role: "AI Research Intern",
    year: "Jun – Sep 2026",
    institution: "Ropedia",
    tags: ["World Models"],
    links: [
      {
        label: "Ropedia",
        url: "https://ropedia.com/",
      },
    ],
  },
  {
    year: "Jan – Oct 2026",
    role: "Undergraduate Researcher",
    institution: "Safe Autonomous Systems Lab, UC San Diego",
    tags: ["Safe Generative Planning"],
    links: [{ label: "SAS Lab", url: "https://sylviaherbert.com/" }],
  },
  {
    year: "Summer 2025",
    role: "Full-Stack Development Intern",
    institution: "Centre for Entrepreneurship, TU Berlin",
    tags: ["Full Stack"],
    links: [{ label: "Leapsome", url: "https://www.leapsome.com/" }],
  },
];
