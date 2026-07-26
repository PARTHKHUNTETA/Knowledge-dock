import { SOURCE_TYPE_INFO } from '../../utils/constants'

export default function SourceItem({ source }) {
  const info = SOURCE_TYPE_INFO[source.type] || SOURCE_TYPE_INFO.pdf
  const failed = source.status === 'failed'
  const indexing = source.status === 'indexing' || source.status === 'processing'
  const accent = indexing ? '#f5c451' : failed ? '#f87171' : '#4ade80'

  const statusLabel = failed
    ? '✕ failed · tap to retry'
    : indexing
      ? `indexing ${Math.round(source.progress ?? 0)}%`
      : 'indexed'

  return (
    <div
      className="p-3 rounded-[12px] cursor-pointer transition-colors"
      style={{
        background: failed ? 'rgba(239,68,68,.06)' : 'rgba(255,255,255,.03)',
        border: failed
          ? '1px solid rgba(239,68,68,.3)'
          : '1px solid rgba(255,255,255,.06)',
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-[8px] flex items-center justify-center font-mono text-[8px] font-semibold flex-none"
          style={{ background: info.bg, color: info.color }}
        >
          {source.glyph || info.glyph}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-text-primary text-sm font-medium truncate">
            {source.title}
          </p>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className="rounded-full flex-none"
              style={{
                width: 6,
                height: 6,
                background: accent,
                boxShadow: failed ? 'none' : `0 0 6px ${accent}`,
              }}
            />
            <span
              className="text-xs font-mono"
              style={{ color: failed ? '#f87171' : 'rgba(238,241,245,.45)' }}
            >
              {statusLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
