export default function ProcessingItem({ item, onRetry }) {
  const failed = item.status === 'failed'
  const indexing = item.status === 'indexing' || item.status === 'processing'
  const accent = indexing ? '#f5c451' : failed ? '#f87171' : '#4ade80'
  const progress = Math.round(item.progress ?? 0)

  const statusText = indexing
    ? `indexing ${progress}%`
    : failed
      ? '✕ failed'
      : 'indexed'

  const metaText = failed
    ? (item.meta || "couldn't fetch — 404")
    : (item.meta || item.metaText || 'ready to cite')

  return (
    <div
      className="flex items-center gap-3 rounded-xl"
      style={{
        padding: '12px 14px',
        background: indexing
          ? 'rgba(245,196,81,.06)'
          : failed
            ? 'rgba(239,68,68,.06)'
            : 'rgba(74,222,128,.06)',
        border: indexing
          ? '1px solid rgba(245,196,81,.25)'
          : failed
            ? '1px solid rgba(239,68,68,.3)'
            : '1px solid rgba(74,222,128,.25)',
      }}
    >
      <span
        className={`rounded-full flex-none ${indexing ? 'animate-kd-pulse' : ''}`}
        style={{
          width: 10,
          height: 10,
          background: accent,
          boxShadow: failed || indexing ? 'none' : `0 0 10px ${accent}`,
        }}
      />

      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-text-primary truncate">
          {item.title || item.name}
        </div>
        {indexing && (
          <div
            className="mt-1.5 h-1 rounded-sm overflow-hidden"
            style={{ background: 'rgba(245,196,81,.2)' }}
          >
            <div
              className="h-full transition-[width] duration-500"
              style={{
                width: `${progress}%`,
                background: '#f5c451',
                boxShadow: '0 0 8px #f5c451',
              }}
            />
          </div>
        )}
        <div className="mt-[5px] font-mono text-[11px] text-white/45">
          {metaText}
        </div>
      </div>

      {failed && (
        <button
          type="button"
          onClick={() => onRetry?.(item.id)}
          className="flex-none px-3 py-1.5 rounded-lg text-[11px] font-semibold"
          style={{
            background: 'rgba(239,68,68,.12)',
            border: '1px solid rgba(239,68,68,.4)',
            color: '#fca5a5',
          }}
        >
          Retry
        </button>
      )}

      <span
        className="flex-none font-mono text-[11px] font-medium"
        style={{ color: accent }}
      >
        {statusText}
      </span>
    </div>
  )
}
