import { useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Button from '../common/Button'
import CitationPill from '../common/CitationPill'
import ThinkingIndicator from '../common/ThinkingIndicator'
import Markdown from '../common/Markdown'

function formatTimestamp(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Order chips by citation number so they run 1, 2, 3… matching the order the
 * markers appear in the answer. The number is the chip's primary identity now,
 * so sorting by timestamp instead would render the list as a scrambled 7, 5, 6.
 * Falls back to the old timestamp/chunkIndex ordering when citations are absent.
 */
function sortSourcesForDisplay(sources) {
  return [...sources].sort((a, b) => {
    if (a.citation != null && b.citation != null) return a.citation - b.citation
    if (a.citation != null) return -1
    if (b.citation != null) return 1

    const aTimed = typeof a.startSec === 'number'
    const bTimed = typeof b.startSec === 'number'
    if (aTimed && bTimed) return a.startSec - b.startSec
    if (aTimed) return -1
    if (bTimed) return 1
    if (a.chunkIndex != null && b.chunkIndex != null) {
      return a.chunkIndex - b.chunkIndex
    }
    return 0
  })
}

/** Group citation chips by source title so we don't repeat long names. */
function groupSources(sources) {
  const groups = new Map()

  for (const s of sources) {
    const key = s.source ?? s.url ?? s.videoId ?? 'source'
    if (!groups.has(key)) {
      groups.set(key, {
        title: s.source ?? 'source',
        // Prefer base url for the group link; chips open timestamped watchUrl via viewer.
        url: s.url || s.watchUrl || null,
        sourceType: s.sourceType,
        items: [],
      })
    }
    const group = groups.get(key)
    if (s.url) group.url = s.url
    else if (!group.url && s.watchUrl) group.url = s.watchUrl
    group.items.push(s)
  }

  return [...groups.values()]
}

/**
 * Chips lead with the citation number so a [3] in the answer is findable in the
 * list below, then keep the page/timestamp/chunk detail that says *where* in
 * the source it is.
 */
function chipLabel(source, index) {
  const n = source.citation != null ? `${source.citation}` : null
  // A page or timestamp tells the reader exactly where in the source the
  // passage is. chunkIndex is an internal position in the embedding store and
  // means nothing to them, so it only appears when neither is available.
  const where =
    source.pageNumber != null
      ? `p-${source.pageNumber}`
      : typeof source.startSec === 'number'
        ? formatTimestamp(source.startSec)
        : null

  if (n) return where ? `${n} · ${where}` : n
  if (where) return where
  if (source.chunkIndex != null) return `chunk ${source.chunkIndex}`
  return `${index + 1}`
}

/** A chip lights up brighter while its passage is the one open in the viewer. */
function isSameSource(a, b) {
  if (!a || !b) return false
  return (
    a.source === b.source &&
    a.startSec === b.startSec &&
    a.chunkIndex === b.chunkIndex
  )
}

export default function AnswerCard({
  question,
  status,
  answer,
  sources,
  error,
  onSelectSource,
  selectedSource,
}) {
  const [copied, setCopied] = useState(false)
  // 'pending' = retrieval running, no text yet — show the thinking indicator.
  // Once the first token arrives the caller flips status to 'streaming', so
  // the partial answer renders immediately instead of waiting on 'completed'.
  const pending = status === 'pending'
  const streaming = status === 'streaming'
  const completed = status === 'completed'
  const failed = status === 'failed'
  const displaySources = sources?.length ? sortSourcesForDisplay(sources) : []
  const groupedSources = displaySources.length ? groupSources(displaySources) : []

  // Resolve by the server's `citation` field, not array position — the display
  // list above is re-sorted by timestamp, which would otherwise shift the mapping.
  const byCitation = useMemo(() => {
    const map = new Map()
    for (const s of sources ?? []) {
      if (s?.citation != null) map.set(s.citation, s)
    }
    return map
  }, [sources])

  const renderCitation = useMemo(() => {
    if (!byCitation.size) return undefined
    return (n, key) => {
      const source = byCitation.get(n)
      if (!source) return null // unknown number stays literal text
      const label = source.pageNumber != null ? `p-${source.pageNumber}` : n
      return (
        <CitationPill
          key={key}
          inline
          label={label}
          active={isSameSource(source, selectedSource)}
          onClick={() => onSelectSource?.(source)}
          title={source.text}
        />
      )
    }
  }, [byCitation, selectedSource, onSelectSource])

  const handleCopy = async () => {
    const text = (answer || '').trim()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="text-white text-lg font-medium">{question}</div>

      <div className="p-5 bg-border-light bg-opacity-20 rounded-lg border border-border-light">
        <div className="flex gap-4">
          <div className="w-10 h-10 bg-primary-purple rounded-full flex-shrink-0 flex items-center justify-center">
            <span className="text-white text-sm font-semibold">AI</span>
          </div>
          <div className="flex-1 min-w-0">
            {pending && <ThinkingIndicator />}

            {failed && (
              <p className="text-base" style={{ color: '#f87171' }}>
                {error || 'Something went wrong answering this question.'}
              </p>
            )}

            {!pending && !failed && (
              <>
                <Markdown renderCitation={renderCitation}>{answer}</Markdown>
                {streaming && (
                  <span
                    className="inline-block w-[7px] h-[13px] ml-0.5 align-text-bottom animate-pulse"
                    style={{ background: '#a78bfa' }}
                    aria-hidden="true"
                  />
                )}
                {groupedSources.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <p className="font-mono text-[11px] text-white/40 uppercase tracking-wide">
                      Sources
                    </p>
                    {groupedSources.map((group) => (
                      <div key={group.title} className="min-w-0 space-y-1.5">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <p className="text-[13px] text-text-primary truncate font-medium">
                            {group.title}
                          </p>
                          {group.url && (
                            <a
                              href={group.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-none font-mono text-[11px] text-primary-purple hover:text-white transition-colors"
                              title={group.url}
                              onClick={(e) => e.stopPropagation()}
                            >
                              Open ↗
                            </a>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((s, i) => (
                            <CitationPill
                              key={`${group.title}-${i}-${s.startSec ?? s.chunkIndex ?? i}`}
                              label={chipLabel(s, i)}
                              active={isSameSource(s, selectedSource)}
                              onClick={() => onSelectSource?.(s)}
                              title={s.text}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {completed && (
                  <div className="flex flex-wrap gap-3 mt-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="inline-flex items-center gap-1.5"
                      onClick={handleCopy}
                      disabled={!answer?.trim()}
                      aria-label={copied ? 'Answer copied' : 'Copy answer'}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                    <Button variant="ghost" size="sm">
                      Save to note
                    </Button>
                    <Button variant="ghost" size="sm">
                      Explain simpler
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
