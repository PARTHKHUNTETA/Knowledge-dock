import { ArrowUp } from 'lucide-react'
import Logo from './Logo'

const MOCK_SOURCES = [
  { glyph: 'DOC', color: '#4ade80', width: '78%' },
  { glyph: 'YT', color: '#f5c451', width: '62%', active: true },
  { glyph: 'WEB', color: '#4ade80', width: '70%' },
  { glyph: 'TXT', color: '#f87171', width: '54%' },
]

function CitationPill({ label }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-[1px] mx-[3px] rounded-md font-mono text-[9px] align-middle"
      style={{
        background: 'rgba(167,139,250,.15)',
        border: '1px solid #a78bfa',
        color: '#c4b5fd',
        boxShadow: '0 0 12px -2px rgba(167,139,250,.7)',
      }}
    >
      <span className="text-[7px]">◆</span>
      {label}
    </span>
  )
}

export default function AppPreview() {
  return (
    <div
      className="mx-auto w-full max-w-[900px] rounded-2xl overflow-hidden border"
      style={{
        borderColor: 'rgba(255,255,255,.09)',
        background: '#08080c',
        boxShadow: '0 50px 130px -30px rgba(124,58,237,.55)',
      }}
    >
      {/* Browser chrome */}
      <div
        className="flex items-center gap-2 px-4 py-3 border-b"
        style={{ borderColor: 'rgba(255,255,255,.06)', background: 'rgba(255,255,255,.02)' }}
      >
        <span className="w-[9px] h-[9px] rounded-full" style={{ background: '#f87171' }} />
        <span className="w-[9px] h-[9px] rounded-full" style={{ background: '#f5c451' }} />
        <span className="w-[9px] h-[9px] rounded-full" style={{ background: '#4ade80' }} />
        <div
          className="flex-1 mx-3 rounded-md py-[3px] text-center font-mono text-[9px] text-text-tertiary"
          style={{ background: 'rgba(255,255,255,.04)' }}
        >
          app.knowledgedock.ai/biology-unit-2
        </div>
      </div>

      <div className="flex h-[360px] sm:h-[420px]">
        {/* Sidebar */}
        <aside
          className="hidden sm:flex flex-none w-[168px] flex-col gap-3 p-3.5 border-r"
          style={{ borderColor: 'rgba(255,255,255,.06)', background: 'rgba(255,255,255,.015)' }}
        >
          <Logo size="sm" />
          <div
            className="rounded-lg py-1.5 text-center text-[10px] font-semibold text-text-primary"
            style={{ border: '1px solid rgba(167,139,250,.45)' }}
          >
            Add source
          </div>

          <div className="flex flex-col gap-2">
            {MOCK_SOURCES.map((source) => (
              <div
                key={source.glyph}
                className="flex items-center gap-2 rounded-lg px-2 py-2"
                style={{
                  border: `1px solid ${source.color}55`,
                  background: source.active ? 'rgba(255,255,255,.04)' : 'transparent',
                }}
              >
                <span
                  className="flex-none px-1 rounded font-mono text-[7px] leading-[12px]"
                  style={{ background: `${source.color}26`, color: source.color }}
                >
                  {source.glyph}
                </span>
                <span
                  className="h-[5px] rounded-full"
                  style={{ width: source.width, background: `${source.color}59` }}
                />
              </div>
            ))}
          </div>
        </aside>

        {/* Chat panel */}
        <div className="flex-1 flex flex-col p-4 sm:p-5 min-w-0">
          <p className="text-[13px] font-medium text-text-primary mb-5">Biology — Unit 2</p>

          <div className="flex justify-end mb-4">
            <div
              className="rounded-xl px-3 py-2 text-[11px] text-text-primary max-w-[70%]"
              style={{ background: 'rgba(255,255,255,.05)' }}
            >
              How does the light reaction produce ATP?
            </div>
          </div>

          <div className="flex gap-2.5">
            <div
              className="flex-none w-[18px] h-[18px] rounded-[5px] mt-[2px]"
              style={{ background: 'linear-gradient(135deg,#a78bfa,#7c3aed)' }}
            />
            <p className="text-[11px] leading-[1.75] text-text-primary">
              Light excites electrons in the thylakoid membrane; they move down a transport chain
              that pumps protons into the lumen
              <CitationPill label="p.34" />. The gradient drives ATP synthase to make ATP
              <CitationPill label="06:12" />.
            </p>
          </div>

          <div className="mt-auto pt-5">
            <div
              className="flex items-center gap-2 rounded-xl px-3 py-2.5"
              style={{
                background: 'rgba(255,255,255,.03)',
                border: '1px solid rgba(255,255,255,.08)',
              }}
            >
              <span className="flex-1 text-[11px] text-text-tertiary">
                Ask anything about your sources…
              </span>
              <span
                className="flex-none flex items-center justify-center w-[22px] h-[22px] rounded-lg"
                style={{ background: 'linear-gradient(135deg,#a78bfa,#7c3aed)' }}
              >
                <ArrowUp size={12} className="text-white" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
