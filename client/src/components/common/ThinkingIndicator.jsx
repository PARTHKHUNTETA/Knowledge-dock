import { useEffect, useState } from 'react'

/**
 * Rotating status text for a pending answer. Ordered as a rough pipeline so the
 * sequence reads like progress rather than a random word shuffle.
 */
const PHRASES = [
  'Thinking',
  'Analyzing',
  'Understanding your request',
  'Searching knowledge',
  'Looking it up',
  'Consulting sources',
  'Processing context',
  'Reasoning',
  'Building answer',
  'Generating response',
]

const INTERVAL_MS = 1900

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

export default function ThinkingIndicator() {
  const [index, setIndex] = useState(0)
  const reducedMotion = prefersReducedMotion()

  useEffect(() => {
    if (reducedMotion) return
    const id = setInterval(() => {
      // Stop at the last phrase instead of looping back to "Thinking".
      setIndex((prev) => Math.min(prev + 1, PHRASES.length - 1))
    }, INTERVAL_MS)
    return () => clearInterval(id)
  }, [reducedMotion])

  return (
    <div className="flex items-center gap-2.5">
      {/* One stable announcement — the rotating text would otherwise spam screen readers. */}
      <span className="sr-only" role="status">
        Generating answer
      </span>

      <span
        className="flex-none w-1.5 h-1.5 rounded-full animate-kd-pulse"
        style={{ background: '#a78bfa', boxShadow: '0 0 8px #a78bfa' }}
        aria-hidden
      />

      <span
        // Re-keying remounts the span so the fade/slide replays on every word.
        key={index}
        className={`text-base text-text-secondary ${reducedMotion ? '' : 'animate-kd-slide'}`}
        aria-hidden
      >
        {PHRASES[index]}
      </span>

      <span className="flex items-center gap-1" aria-hidden>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="w-1 h-1 rounded-full animate-kd-pulse"
            style={{
              background: 'rgba(167,139,250,.75)',
              animationDelay: `${dot * 0.18}s`,
            }}
          />
        ))}
      </span>
    </div>
  )
}
