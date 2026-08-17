import Logo from '../../../file.svg';

export function Header({ wsReady, onBack }) {
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-black/90 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        {/* home → logo · prediction → back button (same slot) */}
        <div className="flex items-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
            >
              ← Back
            </button>
          ) : (
            <img
              src={Logo}
              alt=""
              draggable={false}
              className="h-16 w-auto select-none object-contain"
            />
          )}
        </div>

        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors ${
            wsReady
              ? 'border-white/10 bg-white/[0.06] text-neutral-100'
              : 'border-[#FF4D5D]/20 bg-[#FF4D5D]/[0.06] text-neutral-500'
          }`}
        >
          <span className="relative flex size-2">
            {wsReady && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neutral-100 opacity-40" />
            )}
            <span className={`relative inline-flex size-2 rounded-full ${wsReady ? 'bg-neutral-100' : 'bg-[#FF4D5D]'}`} />
          </span>
          {wsReady ? 'Live Data' : 'Disconnected'}
        </div>
      </div>
    </header>
  );
}