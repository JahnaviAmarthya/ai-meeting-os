import { ArrowRight, Brain, Check, Radar, Search, Sparkles, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../components/ui/Logo";

const STATS = [
  { label: "Meetings indexed / mo", value: "40K+" },
  { label: "Avg. summary accuracy", value: "96%" },
  { label: "Hours saved per team / wk", value: "12" },
  { label: "Action items auto-tracked", value: "180K" },
];

const FEATURES = [
  {
    icon: Brain,
    title: "AI Meeting Copilot",
    body: "Ask what was decided, what's assigned to you, or what's still unresolved — answered straight from the transcript.",
  },
  {
    icon: Search,
    title: "Meeting Memory Engine",
    body: "Every transcript lives in a vector store. Semantic search across months of meetings in one query.",
  },
  {
    icon: Zap,
    title: "Action Item Intelligence",
    body: "Owner, deadline, priority, and dependencies extracted automatically from natural conversation.",
  },
  {
    icon: Radar,
    title: "Smart Analytics",
    body: "Productivity scores, participation trends, and decision velocity — tracked meeting over meeting.",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: "$0",
    period: "/mo",
    blurb: "For individuals trying out AI meeting intelligence.",
    features: ["5 meetings / month", "AI summaries", "Basic search", "7-day memory"],
    cta: "Start free",
  },
  {
    name: "Team",
    price: "$24",
    period: "/user/mo",
    blurb: "For teams that live in meetings and need the memory to match.",
    features: ["Unlimited meetings", "Meeting Copilot (RAG)", "Full semantic memory", "Analytics dashboard", "Document export"],
    cta: "Start free trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    blurb: "For orgs that need governance, SSO, and a knowledge base at scale.",
    features: ["SSO & audit logs", "Custom retention policy", "Dedicated knowledge base", "Priority support"],
    cta: "Talk to sales",
  },
];

const FAQS = [
  {
    q: "How is this different from Zoom or Webex's built-in AI?",
    a: "We don't run the video call — we plug into any meeting source and focus entirely on what happens with the recording: transcription, memory, RAG-based Q&A, and organizational knowledge that compounds over time.",
  },
  {
    q: "Where does the transcript data live?",
    a: "Transcripts and embeddings are stored in your own Postgres and vector database instances — nothing is shared across organizations.",
  },
  {
    q: "Can I ask questions across meetings from months ago?",
    a: "Yes — that's the Meeting Memory Engine. Every transcript is embedded and semantically searchable, so you can ask about a decision from three months back and get a grounded answer.",
  },
  {
    q: "Do you support speaker separation?",
    a: "Yes, via diarization during transcription, so summaries and action items are attributed to the right person automatically.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      {/* Floating nav */}
      <header className="sticky top-4 z-50 mx-auto flex w-[min(1100px,92%)] items-center justify-between rounded-2xl border border-border-subtle bg-bg-secondary/70 px-5 py-3 backdrop-blur-xl">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm text-text-secondary md:flex">
          <a href="#features" className="transition-colors hover:text-text-primary">Features</a>
          <a href="#pricing" className="transition-colors hover:text-text-primary">Pricing</a>
          <a href="#faq" className="transition-colors hover:text-text-primary">FAQ</a>
        </nav>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary">
            Log in
          </Link>
          <Link to="/register" className="btn-accent !px-4 !py-2 text-sm">
            Get started <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto mt-20 w-[min(920px,92%)] text-center">
        <div className="mx-auto mb-6 flex w-fit items-center gap-2 rounded-full border border-border-subtle bg-accent-soft px-4 py-1.5 text-xs font-medium text-accent-hover">
          <Sparkles size={13} /> Meeting intelligence, not just meeting notes
        </div>
        <h1 className="text-balance text-5xl font-extrabold leading-[1.08] tracking-tight text-text-primary sm:text-6xl">
          Your meetings already have the answers.
          <br />
          <span className="bg-accent-gradient bg-clip-text text-transparent">Now they can talk back.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-text-secondary">
          AI Meeting OS turns every recording into searchable memory, extracted action items,
          and a copilot that answers questions from what was actually said.
        </p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Link to="/register" className="btn-accent">
            Start free <ArrowRight size={16} />
          </Link>
          <a href="#features" className="btn-ghost">See how it works</a>
        </div>
      </section>

      {/* Product preview card */}
      <section className="mx-auto mt-16 w-[min(1000px,92%)]">
        <div className="glass-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border-subtle px-5 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
            <span className="ml-3 text-xs text-text-secondary">meeting-os.app/dashboard</span>
          </div>
          <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-xl border border-border-subtle bg-bg-secondary/60 p-4">
                <div className="text-2xl font-bold text-text-primary">{s.value}</div>
                <div className="mt-1 text-xs text-text-secondary">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto mt-28 w-[min(1100px,92%)]">
        <h2 className="text-center text-3xl font-bold tracking-tight">Built for what happens after the call</h2>
        <p className="mx-auto mt-3 max-w-lg text-center text-text-secondary">
          Four systems that turn raw recordings into organizational knowledge.
        </p>
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="glass-card p-5 transition-transform duration-200 hover:-translate-y-1">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-hover">
                <Icon size={18} />
              </div>
              <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto mt-28 w-[min(1100px,92%)]">
        <h2 className="text-center text-3xl font-bold tracking-tight">Simple, usage-aligned pricing</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`glass-card p-6 ${plan.highlighted ? "border-accent/50 shadow-glow" : ""}`}
            >
              {plan.highlighted && (
                <div className="mb-4 w-fit rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-hover">
                  Most popular
                </div>
              )}
              <h3 className="text-lg font-semibold text-text-primary">{plan.name}</h3>
              <p className="mt-1 text-sm text-text-secondary">{plan.blurb}</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-text-primary">{plan.price}</span>
                <span className="text-sm text-text-secondary">{plan.period}</span>
              </div>
              <ul className="mt-6 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-text-secondary">
                    <Check size={15} className="shrink-0 text-success" /> {f}
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={`mt-7 block text-center ${plan.highlighted ? "btn-accent w-full" : "btn-ghost w-full"}`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto mt-28 w-[min(760px,92%)]">
        <h2 className="text-center text-3xl font-bold tracking-tight">Frequently asked</h2>
        <div className="mt-10 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="glass-card group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-text-primary">
                {f.q}
                <span className="ml-4 text-text-secondary transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto mt-28 w-[min(1100px,92%)] border-t border-border-subtle py-10">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <Logo />
          <p className="text-xs text-text-secondary">© {new Date().getFullYear()} AI Meeting OS. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
