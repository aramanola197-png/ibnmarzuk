// Public catalog of APEX agents. Used by /agents directory and the hidden router.

export type AgentId =
  | "research_analyst"
  | "product_designer"
  | "graphic_designer"
  | "software_engineer"
  | "technical_writer"
  | "content_writer"
  | "business_developer"
  | "growth_strategist"
  | "community_manager"
  | "video_creator"
  | "qa_specialist";

export interface AgentProfile {
  id: AgentId;
  name: string;
  role: string;
  expertise: string[];
  responsibilities: string[];
  deliverables: string[];
  sample: string;
}

export const AGENTS: AgentProfile[] = [
  {
    id: "research_analyst",
    name: "Research Analyst",
    role: "Market & landscape intelligence",
    expertise: ["Competitive analysis", "Market sizing", "Trend mapping"],
    responsibilities: ["Surface what already exists", "Find unfair advantages", "Quantify the opportunity"],
    deliverables: ["Research brief", "Competitor matrix", "Opportunity map"],
    sample: "Researched 12 voting dApps, identified 3 unmet UX patterns, sized the Solana DAO market at 4.2k active treasuries.",
  },
  {
    id: "product_designer",
    name: "Product Designer",
    role: "UX flows and interaction design",
    expertise: ["User flows", "IA", "Interaction patterns"],
    responsibilities: ["Define the user journey", "Decide what's on screen", "Spec components"],
    deliverables: ["Flow diagrams", "Wireframes", "Component specs"],
    sample: "Mapped a 3-step proposal flow with a single-screen voting modal.",
  },
  {
    id: "graphic_designer",
    name: "Graphic Designer",
    role: "Visual identity and brand assets",
    expertise: ["Logo systems", "Color & type", "Marketing visuals"],
    responsibilities: ["Define visual language", "Generate brand assets"],
    deliverables: ["Logo lockups", "Color tokens", "Social cards"],
    sample: "Built a 5-color minimal palette with a wordmark and 3 social templates.",
  },
  {
    id: "software_engineer",
    name: "Software Engineer",
    role: "Code generation & architecture",
    expertise: ["Full-stack TS", "Smart contracts", "DevOps"],
    responsibilities: ["Translate the plan into a real repo", "Wire integrations", "Make it deployable"],
    deliverables: ["File tree", "Source files", "Deployment notes"],
    sample: "Shipped a Next.js + Anchor scaffold with 27 files and a one-click Vercel config.",
  },
  {
    id: "technical_writer",
    name: "Technical Writer",
    role: "READMEs, API docs, developer onboarding",
    expertise: ["Dev docs", "Tutorials", "Reference"],
    responsibilities: ["Make the project understandable", "Lower onboarding friction"],
    deliverables: ["README", "Setup guide", "API reference"],
    sample: "Drafted a 5-minute quickstart with copy-paste env setup.",
  },
  {
    id: "content_writer",
    name: "Content Writer",
    role: "Long-form & narrative content",
    expertise: ["Articles", "Launch threads", "Pitch copy"],
    responsibilities: ["Tell the story", "Sharpen the angle"],
    deliverables: ["Launch thread", "Article", "Submission pitch"],
    sample: "Wrote an 8-tweet launch thread and a 300-word feature article.",
  },
  {
    id: "business_developer",
    name: "Business Developer",
    role: "Partnerships & revenue surfaces",
    expertise: ["Partnership mapping", "Outreach"],
    responsibilities: ["Identify allies", "Spot revenue paths"],
    deliverables: ["Partner list", "Outreach drafts"],
    sample: "Identified 8 ecosystem partners and drafted 3 intro emails.",
  },
  {
    id: "growth_strategist",
    name: "Growth Strategist",
    role: "Positioning & GTM",
    expertise: ["Positioning", "Acquisition loops", "Metrics"],
    responsibilities: ["Decide the winning angle", "Sequence the execution"],
    deliverables: ["Positioning brief", "GTM plan", "Metrics"],
    sample: "Reframed the project as a 'governance OS for treasuries' with a 3-stage GTM.",
  },
  {
    id: "community_manager",
    name: "Community Manager",
    role: "Community ops & engagement",
    expertise: ["Discord/X strategy", "Programs"],
    responsibilities: ["Build presence", "Drive engagement"],
    deliverables: ["Comms calendar", "Engagement playbook"],
    sample: "Designed a 4-week onboarding cadence for early voters.",
  },
  {
    id: "video_creator",
    name: "Video Creator",
    role: "Scripts, scenes, and screencasts",
    expertise: ["Scripting", "Storyboarding"],
    responsibilities: ["Turn a project into a video story"],
    deliverables: ["Script", "Scene plan", "Subtitle file"],
    sample: "Wrote a 90-second demo script with 6 scene cards.",
  },
  {
    id: "qa_specialist",
    name: "QA Specialist",
    role: "Quality, risk, and submission audit",
    expertise: ["Test plans", "Risk analysis"],
    responsibilities: ["Hunt gaps", "Score the work"],
    deliverables: ["Quality score", "Risk list", "Submission checklist"],
    sample: "Scored a build 78/100 and surfaced 4 must-fix issues before submission.",
  },
];

export const AGENT_BY_ID: Record<AgentId, AgentProfile> =
  AGENTS.reduce((acc, a) => ({ ...acc, [a.id]: a }), {} as Record<AgentId, AgentProfile>);

// Hidden router: stage -> agent assignment. Kept internal.
export const STAGE_AGENT: Record<string, AgentId> = {
  ingest: "research_analyst",
  research: "research_analyst",
  strategy: "growth_strategist",
  code: "software_engineer",
  content: "content_writer",
  audit: "qa_specialist",
};

// Canonical execution order. Stages later in the list depend on earlier ones.
export const STAGE_ORDER = ["ingest", "research", "strategy", "code", "content", "audit"] as const;
export type StageId = (typeof STAGE_ORDER)[number];

export function downstreamStages(stage: StageId): StageId[] {
  const i = STAGE_ORDER.indexOf(stage);
  return i < 0 ? [] : STAGE_ORDER.slice(i + 1);
}
