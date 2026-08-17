export function Loader({ label = 'Loading market data' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 backdrop-blur-[3px]"
    >
      <div className="flex flex-col items-center gap-4">
        {/* ring with track + spinning arc */}
        <div className="relative size-9" aria-hidden>
          <div className="absolute inset-0 rounded-full border-2 border-white/10" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-white/80" />
        </div>

        {/* label */}
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-neutral-500">
          {label}
        </span>

        {/* heartbeat dots */}
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-1 animate-pulse rounded-full bg-white/40" />
          <span className="size-1 animate-pulse rounded-full bg-white/40 [animation-delay:150ms]" />
          <span className="size-1 animate-pulse rounded-full bg-white/40 [animation-delay:300ms]" />
        </div>
      </div>

      <span className="sr-only">{label}</span>
    </div>
  );
}