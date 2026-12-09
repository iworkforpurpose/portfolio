export interface FailureNote {
  readonly code: string;
  readonly label: string;
  readonly summary: string;
}

export interface ProjectSummaryCard {
  readonly index: string;
  readonly slug: string;
  readonly title: string;
  readonly categoryLabel: string;
  readonly timelineOrStatus: string;
  readonly isInDevelopment: boolean;
  readonly leadQuestion: string;
  readonly ctaLabel: string;
  readonly failureNotes: readonly FailureNote[];
  readonly implementedItems?: readonly string[];
  readonly plannedItems?: readonly string[];
}

export interface CapabilityGroup {
  readonly code: string;
  readonly heading: string;
  readonly items: readonly string[];
}

export const SITE_META = {
  title: 'Vighnesh Nama | AI Engineer',
  description:
    'Vighnesh Nama is an AI Engineer working on conversational AI, agentic systems and evidence-grounded AI. Open to opportunities in the UAE and India.',
  robots: 'noindex, nofollow',
} as const;

export const PROFILE = {
  name: 'Vighnesh Nama',
  role: 'AI Engineer',
  editionLabel: 'ERRATA PRESS · FOLIO 01',
  heroHeadlinePrefix: 'I build things.',
  heroHeadlineBreak: 'Then I try to break them.',
  intro:
    "I work at the intersection of AI, software engineering and product development. I'm particularly interested in making intelligent systems work beyond the demo.",
  supportingLine: 'Exploring conversational AI, agentic systems and evidence-grounded AI.',
  instrumentInvitation:
    "Every system looks good when everything works. Flip the switch and see what happens when it doesn't.",
  availability: 'Open to engineering opportunities in the UAE and India.',
  cvHref: '/Vighnesh_Nama_AI_Engineer_CV.pdf',
  cvDownloadFilename: 'Vighnesh_Nama_AI_Engineer_CV.pdf',
  actions: {
    explore: 'Explore work',
    cv: 'Download CV',
    contact: 'Get in touch',
  },
} as const;

export const SELECTED_WORK_INTRO =
  'Less about the technologies I used. More about the problems I tried to solve.';

export const PROJECTS: readonly ProjectSummaryCard[] = [
  {
    index: '01',
    slug: 'conversational-ai',
    title: 'Conversational AI Platform',
    categoryLabel: 'Real-time voice systems',
    timelineOrStatus: 'March to November 2026',
    isInDevelopment: false,
    leadQuestion:
      'Building an AI receptionist is relatively straightforward. Building one that listens, responds naturally and reliably executes business actions is an entirely different problem.',
    ctaLabel: 'Read case study',
    failureNotes: [
      {
        code: 'ERR-01A',
        label: 'Listening vs. Turn-Taking',
        summary:
          'Detecting voice activity is not the same as knowing a caller is finished. Backchannel cues can trigger awkward false interruptions if treated naively.',
      },
      {
        code: 'ERR-01B',
        label: 'Prompt Grounding vs. Retrieval',
        summary:
          'Triggering semantic retrieval for every routine question adds latency before a reply even starts. Retrieval belongs on conditional branches.',
      },
      {
        code: 'ERR-01C',
        label: 'Proposal vs. Authority',
        summary:
          'A model proposing a business action cannot act as the final commit decision. Execution requires explicit checks, confirmation and safe state boundaries.',
      },
    ],
  },
  {
    index: '02',
    slug: 'vendor-policy-intelligence',
    title: 'AI Vendor Policy Intelligence',
    categoryLabel: 'Independent project',
    timelineOrStatus: 'In development',
    isInDevelopment: true,
    leadQuestion:
      "Can an AI system read a vendor's privacy policy, identify its actual commitments and tell us when the available evidence isn't sufficient?",
    ctaLabel: 'Explore case study',
    implementedItems: [
      'HTML-to-Markdown parser for policy pages (BeautifulSoup, Markdownify)',
      'Structured findings schema (Pydantic)',
      'Evaluation rubric and six draft evaluation cases covering training use, retention, uncertainty and conflicting statements',
    ],
    plannedItems: [
      'Select and test an extraction model against the draft evaluation cases',
      'Measure accuracy and failure types honestly (no accuracy claim made yet)',
      'Build a small evidence review interface with public or clearly synthetic examples',
    ],
    failureNotes: [
      {
        code: 'ERR-02A',
        label: 'Scope Laundering',
        summary:
          'A clause covering business workspaces does not answer what happens on consumer or preview tiers. Scope boundaries must travel with every finding.',
      },
      {
        code: 'ERR-02B',
        label: 'Vague Commitments',
        summary:
          'Language like "process information to provide and improve services" is not an explicit training commitment. A disciplined system abstains with "unknown".',
      },
      {
        code: 'ERR-02C',
        label: 'Potential Tension',
        summary:
          'Product-specific terms and general terms can diverge. Flagging possible scope distinction and precedence is safer than guessing a flat yes or no.',
      },
    ],
  },
];

export const CAPABILITIES: {
  readonly heading: string;
  readonly intro: string;
  readonly groups: readonly CapabilityGroup[];
} = {
  heading: 'Engineering capabilities',
  intro:
    'Core competencies across AI orchestration, real-time voice workflows and resilient backend engineering.',
  groups: [
    {
      code: '01',
      heading: 'AI Engineering',
      items: ['RAG', 'LLM orchestration', 'Embeddings', 'Tool calling', 'Structured outputs'],
    },
    {
      code: '02',
      heading: 'Conversational AI',
      items: ['LiveKit', 'WebRTC', 'STT', 'TTS', 'Turn detection'],
    },
    {
      code: '03',
      heading: 'Backend Engineering',
      items: ['Python', 'SQL', 'FastAPI', 'PostgreSQL', 'Redis', 'Celery'],
    },
    {
      code: '04',
      heading: 'Reliability and Evaluation',
      items: ['Idempotency', 'Concurrency control', 'Failure recovery', 'Evaluation frameworks'],
    },
  ],
} as const;

export const ABOUT = {
  heading: 'About',
  subhead: 'Why breaking systems comes naturally to how I build.',
  paragraphs: [
    "I'm Vighnesh, an AI engineer and a curious person who enjoys building things, questioning assumptions and occasionally making problems more complicated than they needed to be.",
    'I studied Artificial Intelligence and Machine Learning at ATLAS SkillTech University and spent nine months building conversational AI systems at an early-stage startup.',
    "What excites me is the process of taking an idea and turning it into something people can actually use. I'm interested in engineering, product development and the decisions that connect the two.",
    "I don't have everything figured out. That's part of the fun. I'd rather spend my time building something interesting, discovering why it doesn't work, and learning enough to make it work better.",
  ],
  education: {
    degree: 'BSc (Hons) in AI & ML',
    institution: 'ATLAS SkillTech University',
    year: '2026',
  },
  exploring: [
    'AI evaluation',
    'Agentic systems',
    'System design',
    'Document intelligence',
    'Product development',
  ],
} as const;

export const CONTACT = {
  heading: "Let's build something interesting.",
  body: "I'm interested in working with ambitious people who enjoy experimenting, solving difficult problems and turning ideas into useful products. If you're building something in AI, software or automation, I'd love to hear about it.",
  email: 'vighneshnama@gmail.com',
  links: [
    {
      label: 'LinkedIn',
      handle: 'in/vighneshnama',
      href: 'https://www.linkedin.com/in/vighneshnama/',
    },
    {
      label: 'GitHub',
      handle: 'iworkforpurpose',
      href: 'https://github.com/iworkforpurpose',
    },
  ],
} as const;
