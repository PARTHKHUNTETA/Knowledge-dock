import { SOURCE_TYPE_INFO } from '../../utils/constants'

export default function SourceTypeButton({ type, isSelected, disabled = false, onClick }) {
  const info = SOURCE_TYPE_INFO[type]

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? 'Coming soon' : undefined}
      className="flex flex-col justify-between gap-[9px] p-[14px] rounded-[13px] text-left transition-all duration-150 disabled:cursor-not-allowed"
      style={{
        background: isSelected ? 'rgba(167,139,250,.1)' : 'rgba(255,255,255,.03)',
        border: isSelected
          ? '1px solid rgba(167,139,250,.5)'
          : '1px solid rgba(255,255,255,.08)',
        boxShadow: isSelected ? '0 0 24px -8px rgba(167,139,250,.6)' : 'none',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <div
        className="w-9 h-9 rounded-[10px] flex items-center justify-center font-mono text-[9px] font-semibold"
        style={{ background: info.bg, color: info.color }}
      >
        {info.glyph}
      </div>
      <div>
        <div className="font-semibold text-[13px] text-text-primary">{info.label}</div>
        <div className="font-mono text-[10.5px] text-white/40">
          {disabled ? 'coming soon' : info.description}
        </div>
      </div>
    </button>
  )
}
