/**
 * Citation chip for page numbers / timestamps.
 * Values mirror the `pill()` style in designs-extracted.html — notably the
 * outer glow, which is what makes citations read as "lit" against the dark UI.
 */

const GLOW = '0 0 12px -2px rgba(167,139,250,.7)'
const GLOW_ACTIVE = '0 0 18px -2px rgba(167,139,250,.9)'

export default function CitationPill({
  label,
  active = false,
  onClick,
  title,
  // Inline citations sit inside a sentence, so they drop the ◆ glyph and tighten
  // their padding — at full chip size they break up the line they annotate.
  inline = false,
}) {
  const style = active
    ? {
        background: 'rgba(167,139,250,.24)',
        border: '1px solid #c4b5fd',
        color: '#ddd6fe',
        boxShadow: GLOW_ACTIVE,
      }
    : {
        background: 'rgba(167,139,250,.15)',
        border: '1px solid #a78bfa',
        color: '#c4b5fd',
        boxShadow: GLOW,
      }

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={
        inline
          ? 'inline-flex items-center justify-center align-baseline rounded px-[5px] py-0 mx-[1px] font-mono text-[10px] font-semibold leading-[1.45] transition-all hover:brightness-125'
          : 'inline-flex items-center gap-1 align-middle rounded-md px-2 py-[3px] font-mono text-[11px] font-semibold transition-all hover:brightness-125'
      }
      style={style}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = GLOW_ACTIVE
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = active ? GLOW_ACTIVE : GLOW
      }}
    >
      {!inline && <span className="text-[8px] leading-none">◆</span>}
      {label}
    </button>
  )
}
