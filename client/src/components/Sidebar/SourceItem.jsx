import { Trash2, FileText } from 'lucide-react'
import { SOURCE_TYPE_INFO } from '../../utils/constants'

export default function SourceItem({ source, onDelete, onSummarize }) {
  const info = SOURCE_TYPE_INFO[source.type] || SOURCE_TYPE_INFO.pdf
  const failed = source.status === 'failed'
  const indexing = source.status === 'indexing' || source.status === 'processing'
  const indexed = source.status === 'indexed'
  const accent = indexing ? '#f5c451' : failed ? '#f87171' : '#4ade80'

  const statusLabel = failed
    ? '✕ failed · tap to retry'
    : indexing
      ? `indexing ${Math.round(source.progress ?? 0)}%`
      : 'indexed'

  const handleDelete = (e) => {
    e.stopPropagation()
    if (window.confirm(`Remove "${source.title}" from this notebook?`)) {
      onDelete?.(source.id)
    }
  }

  const handleSummarize = (e) => {
    e.stopPropagation()
    onSummarize?.(source)
  }

  return (
    <div
      className="group p-3 rounded-[12px] cursor-pointer transition-colors"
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
      {(onSummarize || onDelete) && (
        <div className="flex items-center gap-1 mt-2 pt-2 opacity-0 max-h-0 group-hover:max-h-8 group-hover:opacity-100 overflow-hidden transition-all" style={{ borderTop: '1px solid rgba(255,255,255,.06)' }}>
          {onSummarize && indexed && (
            <button
              type="button"
              onClick={handleSummarize}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-text-tertiary hover:text-primary-purple hover:bg-white/[0.06] transition-colors"
              aria-label={`Summarize ${source.title}`}
            >
              <FileText size={12} />
              Summarize
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-text-tertiary hover:text-status-error hover:bg-white/[0.06] transition-colors ml-auto"
              aria-label={`Remove ${source.title}`}
            >
              <Trash2 size={12} />
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  )
}
