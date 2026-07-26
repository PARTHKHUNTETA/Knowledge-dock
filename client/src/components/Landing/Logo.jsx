const SIZES = {
  sm: { box: 'w-[18px] h-[18px] rounded-[5px]', text: 'text-[11px]', glow: 10 },
  md: { box: 'w-[27px] h-[27px] rounded-lg', text: 'text-[15px]', glow: 18 },
}

export default function Logo({ size = 'md', withWordmark = true }) {
  const { box, text, glow } = SIZES[size] ?? SIZES.md

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={box}
        style={{
          background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
          boxShadow: `0 0 ${glow}px rgba(167,139,250,.5)`,
        }}
      />
      {withWordmark && (
        <span className={`${text} font-semibold text-text-primary tracking-[-0.2px]`}>
          KnowledgeDock
        </span>
      )}
    </div>
  )
}
