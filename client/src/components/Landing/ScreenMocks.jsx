/**
 * Small decorative mockups for the "A look inside" grid. Purely presentational —
 * they mirror the real screens (workspace, viewer, add source, studio) in miniature.
 */

const BAR = 'rounded-full'

function Bar({ width, color = 'rgba(255,255,255,.10)', height = 7 }) {
  return <span className={BAR} style={{ width, height, background: color, display: 'block' }} />
}

export function WorkspaceMock() {
  return (
    <div className="flex gap-3 h-full p-3">
      <div className="flex-none w-[42px] flex flex-col gap-2">
        <span
          className="w-[14px] h-[14px] rounded-[4px]"
          style={{ background: 'linear-gradient(135deg,#a78bfa,#7c3aed)' }}
        />
        {[
          'rgba(74,222,128,.5)',
          'rgba(245,196,81,.5)',
          'rgba(255,255,255,.10)',
        ].map((color, i) => (
          <span
            key={i}
            className="h-[18px] rounded-md"
            style={{ border: `1px solid ${color}` }}
          />
        ))}
      </div>
      <div className="flex-1 flex flex-col gap-2.5">
        <Bar width="70%" color="rgba(255,255,255,.14)" />
        <Bar width="90%" />
        <Bar width="46%" color="rgba(167,139,250,.45)" />
        <div className="mt-auto">
          <div
            className="h-[22px] rounded-lg"
            style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)' }}
          />
        </div>
      </div>
    </div>
  )
}

export function ViewerMock() {
  return (
    <div className="flex gap-4 h-full p-3">
      <div className="flex-1 flex flex-col gap-2.5">
        <Bar width="86%" color="rgba(255,255,255,.14)" />
        <Bar width="52%" color="rgba(167,139,250,.55)" />
        <Bar width="72%" />
        <Bar width="40%" />
      </div>
      <div
        className="flex-none w-[86px] rounded-md p-2 flex flex-col gap-1.5"
        style={{ background: '#f4f4f6' }}
      >
        <Bar width="100%" height={5} color="rgba(124,58,237,.85)" />
        <Bar width="80%" height={4} color="rgba(15,15,20,.22)" />
        <Bar width="92%" height={4} color="rgba(15,15,20,.22)" />
        <Bar width="60%" height={4} color="rgba(15,15,20,.22)" />
      </div>
    </div>
  )
}

const TYPE_CHIPS = [
  { label: 'PDF · drop or browse', span: 2, color: 'rgba(255,255,255,.10)', text: '#eef1f5' },
  { label: 'YT', span: 1, color: 'rgba(248,113,113,.35)', text: '#f87171' },
  { label: 'WEB', span: 1, color: 'rgba(96,165,250,.35)', text: '#60a5fa' },
  { label: 'TXT', span: 1, color: 'rgba(255,255,255,.10)', text: '#cbd5e1' },
  { label: 'VTT', span: 1, color: 'rgba(245,196,81,.35)', text: '#f5c451' },
]

export function AddSourceMock() {
  return (
    <div className="h-full p-3 flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2 flex-1">
        {TYPE_CHIPS.map((chip) => (
          <div
            key={chip.label}
            className="flex items-center justify-center rounded-lg font-mono text-[9px]"
            style={{
              gridColumn: `span ${chip.span}`,
              border: `1px solid ${chip.color}`,
              color: chip.text,
              background: 'rgba(255,255,255,.02)',
            }}
          >
            {chip.label}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span
          className="flex-none w-[7px] h-[7px] rounded-full animate-kd-pulse"
          style={{ background: '#f5c451' }}
        />
        <div
          className="flex-1 h-[5px] rounded-full overflow-hidden"
          style={{ background: 'rgba(255,255,255,.07)' }}
        >
          <div className="h-full rounded-full" style={{ width: '63%', background: '#f5c451' }} />
        </div>
        <span className="font-mono text-[9px]" style={{ color: '#f5c451' }}>
          63%
        </span>
      </div>
    </div>
  )
}

const STUDIO_TABS = ['Flashcards', 'Quiz', 'Guide', 'Audio']

export function StudioMock() {
  return (
    <div className="h-full p-3 flex flex-col gap-2.5">
      <div className="grid grid-cols-4 gap-1.5">
        {STUDIO_TABS.map((tab, i) => (
          <div
            key={tab}
            className="flex items-center justify-center h-[18px] rounded-md text-[8px] font-medium"
            style={
              i === 0
                ? { background: 'rgba(167,139,250,.22)', color: '#c4b5fd' }
                : { background: 'rgba(255,255,255,.04)', color: 'rgba(238,241,245,.5)' }
            }
          >
            {tab}
          </div>
        ))}
      </div>
      <div
        className="flex-1 rounded-lg flex flex-col items-center justify-center gap-1.5"
        style={{
          background: 'rgba(167,139,250,.07)',
          border: '1px solid rgba(167,139,250,.25)',
        }}
      >
        <span className="font-mono text-[8px] tracking-[2px] uppercase" style={{ color: '#a78bfa' }}>
          Question
        </span>
        <span className="text-[11px] font-medium text-text-primary">What drives ATP synthase?</span>
        <span className="font-mono text-[8px] text-text-tertiary">tap to flip</span>
      </div>
    </div>
  )
}
