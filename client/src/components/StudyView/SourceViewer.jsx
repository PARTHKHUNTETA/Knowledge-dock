import { ExternalLink, X } from 'lucide-react'
import { API_BASE_URL } from '../../api/http'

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

function extractYoutubeVideoId(source) {
  if (source?.videoId) return source.videoId

  const candidate = source?.watchUrl || source?.url
  if (!candidate) return null

  try {
    const parsed = new URL(candidate)
    const host = parsed.hostname.replace(/^www\./, '')
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null
    }
    if (host.includes('youtube.com')) {
      return parsed.searchParams.get('v')
    }
  } catch {
    return null
  }
  return null
}

/** Server emits 'file' | 'youtube' | 'web' | 'transcript' (see server/src/indexer.js). */
const TYPE_BADGES = {
  file: { glyph: 'DOC', color: '#c4b5fd' },
  web: { glyph: 'WEB', color: '#60a5fa' },
  youtube: { glyph: 'YT', color: '#f87171' },
  transcript: { glyph: 'CC', color: '#f5c451' },
}

function TypeBadge({ sourceType }) {
  const { glyph, color } = TYPE_BADGES[sourceType] ?? TYPE_BADGES.file

  return (
    <span
      className="flex-none px-1.5 py-1 rounded-[7px] font-mono text-[8px] font-semibold leading-none"
      style={{ border: `1.5px solid ${color}`, background: `${color}1a`, color }}
    >
      {glyph}
    </span>
  )
}

/**
 * The retrieved payload carries only the matched chunk — no surrounding page
 * text — so the page renders that chunk as the highlighted passage with
 * elision marks standing in for the rest of the document. Nothing outside the
 * highlight is invented content.
 */
function DocumentPage({ source }) {
  return (
    <article
      className="w-full max-w-[340px] h-fit rounded-md px-7 py-8"
      style={{ background: '#f5f4ef', boxShadow: '0 20px 50px -20px rgba(0,0,0,.7)' }}
    >
      <h3 className="text-[13px] font-semibold leading-snug" style={{ color: '#1a1a1a' }}>
        {source.source ?? 'Untitled document'}
      </h3>

      <p className="mt-4 font-mono text-[10px]" style={{ color: '#a3a096' }}>
        ⋯ earlier in this source
      </p>

      <div
        className="mt-3 rounded-md px-3 py-2.5"
        style={{ background: 'rgba(167,139,250,.22)', borderLeft: '3px solid #7c3aed' }}
      >
        <p
          className="text-[12.5px] leading-[1.75] whitespace-pre-wrap break-words"
          style={{ color: '#241f33' }}
        >
          {source.text}
        </p>
      </div>

      <p className="mt-3 font-mono text-[10px]" style={{ color: '#a3a096' }}>
        ⋯ continues
      </p>
    </article>
  )
}

/**
 * The single cited page, rendered server-side to an image — not the whole
 * PDF scrolled to a page, just that page, isolated. Only available when the
 * server captured a page number for this chunk (see server/src/pdfPageRenderer.js)
 * and kept the original upload on disk.
 */
function PdfPage({ source }) {
  const src = `${API_BASE_URL}${source.pageImageUrl}`
  return (
    <img
      key={src}
      src={src}
      alt={`${source.source ?? 'Document'} — page ${source.pageNumber}`}
      className="w-full h-auto rounded-md"
      style={{ boxShadow: '0 20px 50px -20px rgba(0,0,0,.7)' }}
    />
  )
}

/** The specific passage cited, shown alongside the real PDF page above it. */
function CitedExcerpt({ source }) {
  return (
    <div className="w-full">
      <p className="font-mono text-[10px] tracking-[.12em] uppercase text-text-tertiary">
        Cited passage
      </p>
      <div
        className="mt-2.5 rounded-[10px] px-3 py-2.5"
        style={{ background: 'rgba(167,139,250,.12)', border: '1px solid rgba(167,139,250,.4)' }}
      >
        <p className="text-[12px] leading-[1.7] text-text-primary/80 whitespace-pre-wrap break-words">
          {source.text}
        </p>
      </div>
    </div>
  )
}

/** Timestamped excerpt card for video/caption sources. */
function CitedMoment({ source }) {
  return (
    <div className="w-full">
      <p className="font-mono text-[10px] tracking-[.12em] uppercase text-text-tertiary">
        Cited moment
      </p>
      <div
        className="mt-2.5 flex items-start gap-3 rounded-[10px] px-3 py-2.5"
        style={{ background: 'rgba(167,139,250,.12)', border: '1px solid rgba(167,139,250,.4)' }}
      >
        {source.startSec != null && (
          <span
            className="flex-none font-mono text-[11px] font-semibold"
            style={{ color: '#c4b5fd' }}
          >
            {formatTimestamp(source.startSec)}
          </span>
        )}
        <span className="text-[12px] leading-[1.7] text-text-primary/80 whitespace-pre-wrap break-words">
          {source.text}
        </span>
      </div>
    </div>
  )
}

export default function SourceViewer({ source, onClose }) {
  if (!source) return null

  const videoId = extractYoutubeVideoId(source)
  const isYoutube = source.sourceType === 'youtube' || Boolean(videoId)
  const isTranscript = source.sourceType === 'transcript'
  const isWeb =
    source.sourceType === 'web' ||
    (!isYoutube && !isTranscript && Boolean(source.url))
  const startSec = Math.max(0, Math.floor(Number(source.startSec) || 0))
  const embedUrl = videoId
    ? `https://www.youtube.com/embed/${videoId}?start=${startSec}&autoplay=1&rel=0`
    : null
  const openUrl = source.watchUrl || source.url
  const hasRealPdfPage = Boolean(source.pageImageUrl)
  const pdfOpenUrl = source.fileUrl
    ? `${API_BASE_URL}${source.fileUrl}${source.pageNumber != null ? `#page=${source.pageNumber}` : ''}`
    : null

  // Page-style presentation only makes sense for text documents.
  const showPage = !isYoutube && !isTranscript

  const locator =
    source.startSec != null
      ? formatTimestamp(source.startSec)
      : source.pageNumber != null
        ? `page ${source.pageNumber}`
        : source.chunkIndex != null
          ? `chunk ${source.chunkIndex}`
          : null

  return (
    <aside
      className="w-[420px] flex-none border-l flex flex-col animate-kd-slide"
      style={{
        background: 'rgba(255,255,255,.012)',
        borderColor: 'rgba(255,255,255,.06)',
      }}
    >
      <header
        className="flex items-center justify-between gap-3 px-[18px] py-3.5"
        style={{ borderBottom: '1px solid rgba(255,255,255,.06)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <TypeBadge sourceType={source.sourceType} />
          <span className="text-[13px] font-medium text-text-primary truncate">
            {source.source ?? 'Unknown source'}
            {locator && <span className="text-text-tertiary"> · {locator}</span>}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-[26px] h-[26px] flex-none rounded-[7px] flex items-center justify-center text-white/60 hover:text-white transition-colors"
          style={{
            background: 'rgba(255,255,255,.05)',
            border: '1px solid rgba(255,255,255,.08)',
          }}
          aria-label="Close source viewer"
        >
          <X size={13} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[22px] py-[22px] flex flex-col items-center gap-4">
        {embedUrl && (
          <div
            className="w-full overflow-hidden rounded-xl"
            style={{ border: '1px solid rgba(255,255,255,.08)', background: '#000' }}
          >
            <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
              <iframe
                key={`${videoId}-${startSec}`}
                title={source.source ?? 'YouTube source'}
                src={embedUrl}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 h-full w-full border-0"
              />
            </div>
          </div>
        )}

        {pdfOpenUrl && (
          <a
            href={pdfOpenUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start inline-flex items-center gap-1.5 text-[12px] text-primary-purple hover:text-white transition-colors"
          >
            <ExternalLink size={12} />
            Open full PDF
          </a>
        )}

        {openUrl && (
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start inline-flex items-center gap-1.5 text-[12px] text-primary-purple hover:text-white transition-colors"
          >
            <ExternalLink size={12} />
            {isYoutube
              ? 'Open on YouTube'
              : isTranscript
                ? 'Open linked video'
                : isWeb
                  ? 'Open original page'
                  : 'Open source'}
          </a>
        )}

        {hasRealPdfPage ? (
          <>
            <PdfPage source={source} />
            <CitedExcerpt source={source} />
          </>
        ) : showPage ? (
          <DocumentPage source={source} />
        ) : (
          <CitedMoment source={source} />
        )}
      </div>

      <footer
        className="flex items-center gap-2 px-[18px] py-3 text-[12px] text-text-secondary"
        style={{ borderTop: '1px solid rgba(255,255,255,.06)' }}
      >
        <span
          className="flex-none w-[7px] h-[7px] rounded-full"
          style={{ background: '#a78bfa', boxShadow: '0 0 8px #a78bfa' }}
        />
        Highlighted from your answer
        {source.score != null && (
          <span className="ml-auto font-mono text-[10.5px] text-white/35">
            {source.score.toFixed(3)}
          </span>
        )}
      </footer>
    </aside>
  )
}
