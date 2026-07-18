import EmptyState from "../components/ui/EmptyState";

export default function ComingSoon({ icon, title, phase, body }) {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-text-primary">{title}</h1>
      <EmptyState
        icon={icon}
        title={`${title} ships in ${phase}`}
        body={body || "This section is scaffolded and routed — functionality lands in the next build phase."}
      />
    </div>
  );
}
