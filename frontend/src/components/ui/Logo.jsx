export default function Logo({ className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-accent-gradient shadow-glow">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 6a2 2 0 0 1 2-2h9l5 5v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z"
            stroke="white"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M8 12h8M8 16h5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
      <span className="text-[15px] font-semibold tracking-tight text-text-primary">
        Meeting<span className="text-accent-hover">OS</span>
      </span>
    </div>
  );
}
