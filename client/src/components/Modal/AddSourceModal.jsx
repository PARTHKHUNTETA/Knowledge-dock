import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import SourceTypeButton from './SourceTypeButton'
import ProcessingTray from '../ProcessingTray/ProcessingTray'
import {
  SOURCE_TYPES,
  SOURCE_TYPE_INFO,
  ENABLED_SOURCE_TYPES,
} from '../../utils/constants'

const ENABLED_TYPES = new Set(ENABLED_SOURCE_TYPES)

const URL_TYPES = new Set([SOURCE_TYPES.YOUTUBE, SOURCE_TYPES.WEB])

// Keep in sync with server/src/constants/utils.js's supportedFileTypes.
const ACCEPTED_FILE_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.rtf,.epub,.txt,.md,.csv,.json'

const ACCEPTED_TRANSCRIPT_EXTENSIONS = '.vtt,.srt'

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function titleFromUrl(url) {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname === '/' ? '' : parsed.pathname
    return `${parsed.hostname.replace(/^www\./, '')}${path}`.slice(0, 80)
  } catch {
    return url.slice(0, 80)
  }
}

export default function AddSourceModal({ onClose, onAddSource, items, onRetry, sidebarOpen = true }) {
  const [selectedType, setSelectedType] = useState(SOURCE_TYPES.PDF)
  const [selectedFile, setSelectedFile] = useState(null)
  const [pastedText, setPastedText] = useState('')
  const [pastedUrl, setPastedUrl] = useState('')
  const [optionalVideoUrl, setOptionalVideoUrl] = useState('')
  const fileInputRef = useRef(null)
  const transcriptInputRef = useRef(null)

  const isTextType = selectedType === SOURCE_TYPES.TEXT
  const isUrlType = URL_TYPES.has(selectedType)
  const isTranscriptType = selectedType === SOURCE_TYPES.VTT
  const urlLooksValid = isValidHttpUrl(pastedUrl.trim())
  const optionalUrlTrimmed = optionalVideoUrl.trim()
  const optionalUrlOk =
    !optionalUrlTrimmed || isValidHttpUrl(optionalVideoUrl.trim())

  const handleSelectType = (type) => {
    if (!ENABLED_TYPES.has(type)) return
    setSelectedType(type)
    setSelectedFile(null)
    setPastedText('')
    setPastedUrl('')
    setOptionalVideoUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (transcriptInputRef.current) transcriptInputRef.current.value = ''
  }

  const handleUpload = () => {
    if (!selectedFile) return
    onAddSource({
      type: SOURCE_TYPES.PDF,
      title: selectedFile.name,
      glyph: SOURCE_TYPE_INFO[SOURCE_TYPES.PDF].glyph,
      file: selectedFile,
    })
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAddTranscript = () => {
    if (!selectedFile || !optionalUrlOk) return
    onAddSource({
      type: SOURCE_TYPES.VTT,
      title: selectedFile.name,
      glyph: SOURCE_TYPE_INFO[SOURCE_TYPES.VTT].glyph,
      file: selectedFile,
      url: optionalUrlTrimmed || undefined,
    })
    setSelectedFile(null)
    setOptionalVideoUrl('')
    if (transcriptInputRef.current) transcriptInputRef.current.value = ''
  }

  const handleAddText = () => {
    const trimmed = pastedText.trim()
    if (!trimmed) return
    const title = trimmed.split('\n')[0].slice(0, 60) || 'Pasted note'
    const safeName = title.replace(/[^\w \-]+/g, '').trim() || 'note'
    const file = new File([trimmed], `${safeName}.txt`, { type: 'text/plain' })
    onAddSource({
      type: SOURCE_TYPES.TEXT,
      title,
      glyph: SOURCE_TYPE_INFO[SOURCE_TYPES.TEXT].glyph,
      file,
    })
    setPastedText('')
  }

  const handleAddUrl = () => {
    const trimmed = pastedUrl.trim()
    if (!isValidHttpUrl(trimmed)) return
    onAddSource({
      type: selectedType,
      title: titleFromUrl(trimmed),
      glyph: SOURCE_TYPE_INFO[selectedType].glyph,
      url: trimmed,
    })
    setPastedUrl('')
  }

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  const inputShellStyle = {
    background: 'rgba(255,255,255,.04)',
    border: '1px solid rgba(167,139,250,.35)',
    boxShadow: '0 0 26px -12px rgba(167,139,250,.5)',
  }

  const primaryButtonStyle = {
    background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
    boxShadow: '0 0 18px -4px rgba(167,139,250,.6)',
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-8 animate-kd-fade ${sidebarOpen ? 'pl-sidebar' : 'pl-12'}`}
      style={{
        background: 'rgba(8,9,11,.72)',
        backdropFilter: 'blur(4px)',
      }}
      onClick={handleOverlayClick}
    >
      <div
        className="w-full max-w-[760px] max-h-full overflow-auto rounded-[18px] px-[34px] py-[30px] animate-kd-slide"
        style={{
          background: '#0e0d13',
          border: '1px solid rgba(167,139,250,.25)',
          boxShadow: '0 30px 80px -20px rgba(0,0,0,.9)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[21px] font-semibold text-text-primary tracking-[-0.3px]">
              Add a source
            </h2>
            <p className="mt-1.5 text-[13px] text-white/50">
              Upload a document, captions, paste notes, or add a YouTube / web URL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-[30px] h-[30px] flex-none rounded-[9px] flex items-center justify-center text-white/60 hover:text-white transition-colors"
            style={{
              background: 'rgba(255,255,255,.05)',
              border: '1px solid rgba(255,255,255,.08)',
            }}
            aria-label="Close"
          >
            <X size={14} />
          </button>
        </div>

        <div className="mt-[22px] grid grid-cols-5 gap-3">
          {Object.keys(SOURCE_TYPE_INFO).map((type) => (
            <SourceTypeButton
              key={type}
              type={type}
              isSelected={type === selectedType}
              disabled={!ENABLED_TYPES.has(type)}
              onClick={() => handleSelectType(type)}
            />
          ))}
        </div>

        {isTextType ? (
          <div className="mt-4 rounded-[13px] p-3" style={inputShellStyle}>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={SOURCE_TYPE_INFO[SOURCE_TYPES.TEXT].placeholder}
              rows={5}
              className="w-full resize-none bg-transparent border-none outline-none text-[14px] text-text-primary placeholder:text-white/35"
            />
            <div className="flex justify-end mt-2">
              <button
                type="button"
                onClick={handleAddText}
                disabled={!pastedText.trim()}
                className="h-10 px-[18px] rounded-[10px] text-[13px] font-semibold text-white flex-none disabled:opacity-40 disabled:cursor-not-allowed"
                style={primaryButtonStyle}
              >
                Add
              </button>
            </div>
          </div>
        ) : isUrlType ? (
          <div
            className="mt-4 flex items-center gap-2.5 pl-[18px] pr-1.5 py-1.5 rounded-[13px]"
            style={inputShellStyle}
          >
            <input
              type="url"
              value={pastedUrl}
              onChange={(e) => setPastedUrl(e.target.value)}
              placeholder={SOURCE_TYPE_INFO[selectedType].placeholder}
              className="flex-1 bg-transparent border-none outline-none text-[14px] text-text-primary placeholder:text-white/35"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddUrl()
              }}
            />
            <button
              type="button"
              onClick={handleAddUrl}
              disabled={!urlLooksValid}
              className="h-10 px-[18px] rounded-[10px] text-[13px] font-semibold text-white flex-none disabled:opacity-40 disabled:cursor-not-allowed"
              style={primaryButtonStyle}
            >
              Add
            </button>
          </div>
        ) : isTranscriptType ? (
          <div className="mt-4 space-y-2.5">
            <div
              className="flex items-center gap-2.5 pl-[18px] pr-1.5 py-1.5 rounded-[13px]"
              style={inputShellStyle}
            >
              <input
                ref={transcriptInputRef}
                type="file"
                accept={ACCEPTED_TRANSCRIPT_EXTENSIONS}
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="hidden"
                id="transcript-file-input"
              />
              <label
                htmlFor="transcript-file-input"
                className="flex-1 cursor-pointer text-[14px] truncate"
                style={{ color: selectedFile ? undefined : 'rgba(255,255,255,.35)' }}
              >
                <span className={selectedFile ? 'text-text-primary' : ''}>
                  {selectedFile
                    ? selectedFile.name
                    : SOURCE_TYPE_INFO[SOURCE_TYPES.VTT].placeholder}
                </span>
              </label>
              <button
                type="button"
                onClick={handleAddTranscript}
                disabled={!selectedFile || !optionalUrlOk}
                className="h-10 px-[18px] rounded-[10px] text-[13px] font-semibold text-white flex-none disabled:opacity-40 disabled:cursor-not-allowed"
                style={primaryButtonStyle}
              >
                Upload
              </button>
            </div>
            <div
              className="flex items-center gap-2.5 pl-[18px] pr-1.5 py-1.5 rounded-[13px]"
              style={{
                background: 'rgba(255,255,255,.03)',
                border: optionalUrlOk
                  ? '1px solid rgba(255,255,255,.08)'
                  : '1px solid rgba(239,68,68,.45)',
              }}
            >
              <input
                type="url"
                value={optionalVideoUrl}
                onChange={(e) => setOptionalVideoUrl(e.target.value)}
                placeholder={SOURCE_TYPE_INFO[SOURCE_TYPES.VTT].urlPlaceholder}
                className="flex-1 bg-transparent border-none outline-none text-[14px] text-text-primary placeholder:text-white/35"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTranscript()
                }}
              />
            </div>
            {!optionalUrlOk && (
              <p className="text-[12px] text-red-400 pl-1">
                Video URL must be a valid http(s) link
              </p>
            )}
          </div>
        ) : (
          <div
            className="mt-4 flex items-center gap-2.5 pl-[18px] pr-1.5 py-1.5 rounded-[13px]"
            style={inputShellStyle}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_FILE_EXTENSIONS}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="hidden"
              id="pdf-file-input"
            />
            <label
              htmlFor="pdf-file-input"
              className="flex-1 cursor-pointer text-[14px] truncate"
              style={{ color: selectedFile ? undefined : 'rgba(255,255,255,.35)' }}
            >
              <span className={selectedFile ? 'text-text-primary' : ''}>
                {selectedFile
                  ? selectedFile.name
                  : SOURCE_TYPE_INFO[SOURCE_TYPES.PDF].placeholder}
              </span>
            </label>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile}
              className="h-10 px-[18px] rounded-[10px] text-[13px] font-semibold text-white flex-none disabled:opacity-40 disabled:cursor-not-allowed"
              style={primaryButtonStyle}
            >
              Upload
            </button>
          </div>
        )}

        <ProcessingTray items={items} onRetry={onRetry} />
      </div>
    </div>
  )
}
