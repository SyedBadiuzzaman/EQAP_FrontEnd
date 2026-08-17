const VARIANTS = {
  primary:
    'bg-[#EAEDEF] text-black hover:bg-white shadow-[0_0_24px_rgba(234,237,239,0.12)]',
  secondary:
    'border border-white/10 bg-white/[0.04] text-neutral-200 hover:border-white/20 hover:bg-white/[0.08]',
  ghost:
    'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100',
  danger:
    'border border-[#FF4D5D]/30 bg-[#FF4D5D]/10 text-[#FF5A68] hover:bg-[#FF4D5D]/20',
};

const SIZES = {
  sm: 'h-8 px-3 text-[10px] tracking-[0.14em]',
  md: 'h-10 px-4 text-[11px] tracking-[0.16em]',
  lg: 'h-11 px-6 text-xs tracking-[0.18em]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props // onClick, disabled, aria-*, etc. all flow through here
}) {
  return (
    <button
      type={type}
      className={[
        'inline-flex select-none items-center justify-center gap-2 rounded-lg font-mono font-semibold uppercase',
        'transition-all duration-150 active:scale-[0.98]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:ring-offset-2 focus-visible:ring-offset-black',
        'disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant] ?? VARIANTS.secondary,
        SIZES[size] ?? SIZES.md,
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}