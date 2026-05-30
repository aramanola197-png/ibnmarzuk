import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Brain,
  Code2,
  FileText,
  Github,
  Globe,
  Image as ImageIcon,
  Rocket,
  Sparkles,
  Target,
  Trophy,
  Upload,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "APEX OS — Your AI Execution Team" },
      { name: "description", content: "Hand work to an AI execution team. Bounties, hackathons, client briefs, startup ideas — turned into research, strategy, code, and content. Shipped." },
      { property: "og:title", content: "APEX OS — Your AI Execution Team" },
      { property: "og:description", content: "Stop chatting. Start executing. APEX OS delivers complete, submission-ready work from any input." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <Hero />
      <Features />
      <HowItWorks />
      <UseCases />
      <Pricing />
      <Testimonials />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/70 border-b border-border/50">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-mono font-bold tracking-tight">
          <div className="size-7 rounded-md bg-gradient-mint flex items-center justify-center">
            <Zap className="size-4 text-primary-foreground" />
          </div>
          APEX<span className="text-primary">OS</span>
        </Link>
        <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#use-cases" className="hover:text-foreground">Use cases</a>
          <a href="#pricing" className="hover:text-foreground">Pricing</a>
          <a href="#faq" className="hover:text-foreground">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground hidden sm:inline">Sign in</Link>
          <Link to="/login">
            <Button size="sm" className="font-medium">Start Executing <ArrowRight className="size-4 ml-1" /></Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-hero opacity-80" aria-hidden />
      <div className="absolute inset-0 grid-bg opacity-50" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-6 pt-24 pb-32 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/60 px-4 py-1.5 text-xs font-mono text-muted-foreground mb-8">
          <span className="size-1.5 rounded-full bg-primary animate-pulse" />
          Execution OS · v1.0 · Live
        </div>
        <h1 className="text-balance text-5xl md:text-7xl font-bold tracking-tight leading-[1.05]">
          Your AI <span className="bg-gradient-mint bg-clip-text text-transparent">Execution Team.</span>
          <br />Not another chatbot.
        </h1>
        <p className="mt-6 text-balance text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
          Hand APEX a bounty, brief, idea, or repo. Get back research, strategy, code, content, and a
          submission-ready package — finished work, not advice.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link to="/login">
            <Button size="lg" className="h-12 px-6 text-base shadow-glow">
              Start Executing <ArrowRight className="size-5 ml-1" />
            </Button>
          </Link>
          <a href="#how">
            <Button size="lg" variant="outline" className="h-12 px-6 text-base bg-card/50">
              See how it works
            </Button>
          </a>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-mono text-muted-foreground">
          <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" /> Paste any input</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" /> 6-stage pipeline</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" /> Submission-ready output</span>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const items = [
    { icon: Brain, title: "Research Engine", desc: "Market signals, competitor mapping, opportunity surfaces — every angle covered before you commit." },
    { icon: Target, title: "Strategy Engine", desc: "Winning positioning, ranked priorities, and the sharpest path to victory for your specific input." },
    { icon: Code2, title: "Code Engine", desc: "PRDs, architecture, file trees, deployment plans. From idea to implementation in one pass." },
    { icon: FileText, title: "Content Engine", desc: "READMEs, threads, articles, docs, pitch decks. Launch materials that ship with the build." },
    { icon: Sparkles, title: "Multi-Modal Input", desc: "Text, URLs, PDFs, DOCX, images, GitHub repos. APEX ingests anything you point it at." },
    { icon: Rocket, title: "Submission-Ready", desc: "Every output is structured for the destination — hackathon, bounty, client, or launch." },
  ];
  return (
    <section id="features" className="py-32 relative">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// CAPABILITIES</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">One platform. Five engines.</h2>
          <p className="mt-4 text-muted-foreground text-lg max-w-2xl mx-auto">
            APEX OS isn't a model wrapper. It's a coordinated execution stack that delivers complete outcomes.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((f) => (
            <div key={f.title} className="group rounded-xl border border-border bg-card p-6 hover:border-primary/40 transition-colors">
              <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <f.icon className="size-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: "01", title: "Drop your input", desc: "Paste a bounty, URL, PDF, brief, or GitHub repo. Any form, any source." },
    { n: "02", title: "APEX analyzes", desc: "The 6-stage pipeline — ingest, research, strategy, code, content, audit — runs in parallel." },
    { n: "03", title: "Get a complete package", desc: "Tabs for every output: research report, strategy, technical plan, content pack, submission kit." },
    { n: "04", title: "Ship it", desc: "Copy, download, submit. Every artifact is structured for the destination, not the chat." },
  ];
  return (
    <section id="how" className="py-32 border-t border-border/50 bg-card/30">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// WORKFLOW</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">One input. Complete execution.</h2>
        </div>
        <div className="grid md:grid-cols-4 gap-6">
          {steps.map((s, i) => (
            <div key={s.n} className="relative">
              <div className="font-mono text-5xl font-bold text-primary/20 mb-4">{s.n}</div>
              <h3 className="font-semibold text-lg mb-2">{s.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              {i < steps.length - 1 && (
                <ArrowRight className="hidden md:block absolute top-6 -right-3 size-5 text-border" />
              )}
            </div>
          ))}
        </div>

        <div className="mt-20 rounded-2xl border border-border bg-background p-8 shadow-elevated">
          <div className="font-mono text-xs text-muted-foreground mb-4">$ apex.execute</div>
          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {["Ingest", "Research", "Strategy", "Code", "Content", "Audit"].map((stage, i) => (
              <div key={stage} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                  <span className="size-2 rounded-full bg-primary" />
                </div>
                <div className="font-medium text-sm">{stage}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function UseCases() {
  const cases = [
    { icon: Trophy, title: "Win bounties", desc: "Drop the bounty URL — get back research on similar wins, strategy, full implementation plan, and submission pitch." },
    { icon: Rocket, title: "Launch startups", desc: "Idea to PRD to deployment plan to launch thread in one execution. Skip weeks of pre-build work." },
    { icon: Github, title: "Ship client work", desc: "Paste a brief, generate the deliverable package the client expects: scope, architecture, docs, hand-off." },
    { icon: Zap, title: "Crush hackathons", desc: "From theme to demo script in hours, not days. Judge-pack included." },
    { icon: FileText, title: "Produce content", desc: "Articles, threads, READMEs, documentation — generated as part of every project, not bolted on." },
    { icon: Code2, title: "Generate code", desc: "Architecture, file trees, key modules, deployment. Start with structure, not a blank page." },
  ];
  return (
    <section id="use-cases" className="py-32">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// USE CASES</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">For builders who ship.</h2>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-2xl overflow-hidden border border-border">
          {cases.map((c) => (
            <div key={c.title} className="bg-background p-8 hover:bg-card transition-colors">
              <c.icon className="size-6 text-primary mb-4" />
              <h3 className="font-semibold text-lg mb-2">{c.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const tiers = [
    {
      name: "Operator",
      price: "Free",
      desc: "For solo builders getting started",
      features: ["5 projects / month", "All 5 engines", "Text & URL input", "Community support"],
      cta: "Start Executing",
    },
    {
      name: "Pro",
      price: "$29",
      period: "/month",
      desc: "For high-volume execution",
      features: ["Unlimited projects", "PDF, DOCX, GitHub input", "Priority pipeline", "Export all artifacts", "Email support"],
      cta: "Start Executing",
      featured: true,
    },
    {
      name: "Team",
      price: "$99",
      period: "/month",
      desc: "For teams shipping together",
      features: ["Everything in Pro", "5 seats included", "Shared workspaces", "API access (beta)", "Priority support"],
      cta: "Start Executing",
    },
  ];
  return (
    <section id="pricing" className="py-32 border-t border-border/50 bg-card/30">
      <div className="mx-auto max-w-6xl px-6">
        <div className="text-center mb-16">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// PRICING</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">Buy execution, not tokens.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`rounded-2xl border p-8 ${
                t.featured
                  ? "border-primary bg-card shadow-glow"
                  : "border-border bg-card/50"
              }`}
            >
              {t.featured && <div className="font-mono text-xs text-primary mb-2">// MOST POPULAR</div>}
              <h3 className="font-semibold text-lg">{t.name}</h3>
              <p className="text-sm text-muted-foreground mt-1">{t.desc}</p>
              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-bold">{t.price}</span>
                {t.period && <span className="text-muted-foreground text-sm">{t.period}</span>}
              </div>
              <ul className="mt-6 space-y-3">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="size-4 text-primary mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link to="/login" className="block mt-8">
                <Button className="w-full" variant={t.featured ? "default" : "outline"}>
                  {t.cta}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const quotes = [
    { q: "I dropped a bounty link, walked away, came back to a complete submission package. APEX shipped what would have taken me a weekend.", a: "Independent bounty hunter" },
    { q: "We use APEX for every client brief now. The research and strategy alone saves us a full discovery day per project.", a: "Founder, design studio" },
    { q: "First hackathon I've placed in. The judge pack APEX generated was tighter than anything I would have written.", a: "Hackathon winner" },
  ];
  return (
    <section className="py-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="text-center mb-16">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// SIGNAL</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">Shipped work, real builders.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {quotes.map((q, i) => (
            <blockquote key={i} className="rounded-xl border border-border bg-card p-6">
              <p className="text-sm leading-relaxed">"{q.q}"</p>
              <footer className="mt-4 font-mono text-xs text-muted-foreground">— {q.a}</footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const faqs = [
    { q: "How is APEX OS different from ChatGPT or Claude?", a: "Those are chat interfaces. APEX is a workspace that runs a coordinated 6-stage pipeline and returns a structured deliverable — research, strategy, code, content, audit — not a conversation." },
    { q: "What inputs can I drop in?", a: "Text, URLs, PDFs, DOCX files, images, GitHub repositories, or any project brief. APEX figures out the format and runs the right pipeline." },
    { q: "Who owns the output?", a: "You do. Every artifact APEX produces is yours to copy, export, ship, submit, or modify." },
    { q: "Do I need to know how to code?", a: "No. APEX produces the plan, the structure, and the implementation guidance. You can hand it to a developer or build it yourself." },
    { q: "Is there a free plan?", a: "Yes. Operator is free and includes 5 projects per month across all engines." },
  ];
  return (
    <section id="faq" className="py-32 border-t border-border/50 bg-card/30">
      <div className="mx-auto max-w-3xl px-6">
        <div className="text-center mb-16">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// FAQ</p>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight">Common questions.</h2>
        </div>
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-border">
              <AccordionTrigger className="text-left text-base font-medium hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="py-32">
      <div className="mx-auto max-w-4xl px-6">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-16 text-center">
          <div className="absolute inset-0 bg-gradient-hero opacity-60" aria-hidden />
          <div className="relative">
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-balance">
              Stop chatting. Start executing.
            </h2>
            <p className="mt-4 text-muted-foreground text-lg max-w-xl mx-auto">
              Your AI execution team is one input away. Drop your first project in under 30 seconds.
            </p>
            <Link to="/login" className="inline-block mt-8">
              <Button size="lg" className="h-12 px-8 text-base shadow-glow">
                Start Executing <ArrowRight className="size-5 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border/50 py-12">
      <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 font-mono">
          <div className="size-5 rounded bg-gradient-mint flex items-center justify-center">
            <Zap className="size-3 text-primary-foreground" />
          </div>
          APEX<span className="text-primary">OS</span>
          <span className="ml-2 text-xs">© {new Date().getFullYear()}</span>
        </div>
        <div className="font-mono text-xs">Built for builders who ship.</div>
      </div>
    </footer>
  );
}

// silence unused import in some bundles
void Upload; void Globe; void ImageIcon;
