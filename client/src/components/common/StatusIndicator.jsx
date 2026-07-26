// Colors match tailwind's status.* tokens; the glow mirrors the design reference,
// where every status dot casts light rather than sitting flat on the panel.
const STATUS_STYLES = {
  indexed: { color: '#4ade80', pulse: false },
  indexing: { color: '#f5c451', pulse: true },
  processing: { color: '#f5c451', pulse: true },
  failed: { color: '#f87171', pulse: false },
}

export default function StatusIndicator({ status = 'indexed', className = '' }) {
  const { color, pulse } = STATUS_STYLES[status] || STATUS_STYLES.indexed

  return (
    <div
      className={`w-2 h-2 rounded-full ${pulse ? 'animate-kd-pulse' : ''} ${className}`}
      style={{
        background: color,
        boxShadow: `0 0 8px ${color}, 0 0 2px ${color}`,
      }}
      role="status"
      aria-label={`Status: ${status}`}
    />
  )
}
