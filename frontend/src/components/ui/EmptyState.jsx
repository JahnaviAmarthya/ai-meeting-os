export default function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center px-6 py-16 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
          <Icon size={22} />
        </div>
      )}
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-sm text-text-secondary">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
