import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Sidebar from '../components/Sidebar/Sidebar'
import StudyView from '../components/StudyView/StudyView'
import AddSourceModal from '../components/Modal/AddSourceModal'
import {
  uploadFile,
  uploadTranscript,
  getIndexJob,
  indexUrlByType,
} from '../api/indexApi'
import {
  getNotebook,
  listSources,
  renameNotebook,
  deleteSource as deleteSourceApi,
} from '../api/notebookApi'
import { SOURCE_TYPES } from '../utils/constants'
import { pollJob } from '../utils/pollJob'

// Server sourceType -> client display type. "file" covers every uploaded
// document format; the pdf/txt distinction was only ever a modal UI choice,
// not something the server preserves per source.
const SERVER_TYPE_TO_CLIENT = {
  file: SOURCE_TYPES.PDF,
  web: SOURCE_TYPES.WEB,
  youtube: SOURCE_TYPES.YOUTUBE,
  transcript: SOURCE_TYPES.VTT,
}

function toClientSource(record) {
  return {
    id: record.id,
    type: SERVER_TYPE_TO_CLIENT[record.sourceType] || SOURCE_TYPES.PDF,
    title: record.title,
    glyph: null,
    status: record.status,
    progress: record.status === 'indexed' ? 100 : 0,
    meta: record.status === 'failed' ? record.error || 'Indexing failed' : '',
    file: null,
    url: null,
    jobId: record.jobId,
  }
}

function Workspace() {
  const { notebookId } = useParams()
  const navigate = useNavigate()
  // Landing/notebook-list CTAs send users here with ?new=1 so the creation flow opens straight away.
  const [searchParams, setSearchParams] = useSearchParams()
  const [isModalOpen, setIsModalOpen] = useState(searchParams.get('new') === '1')

  // Strip ?new=1 once consumed so refreshing the page doesn't reopen the modal.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('new')
        return next
      }, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [notebook, setNotebook] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [sources, setSources] = useState([])
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const stored = localStorage.getItem('kd-sidebar-open')
    return stored === null ? true : stored === 'true'
  })
  const [summarizeRequest, setSummarizeRequest] = useState(null)
  const pollCancelsRef = useRef(new Map())

  useEffect(() => {
    localStorage.setItem('kd-sidebar-open', String(isSidebarOpen))
  }, [isSidebarOpen])

  useEffect(() => {
    setNotebook(null)
    setLoadError(null)
    setSources([])
    pollCancelsRef.current.forEach((cancel) => cancel())
    pollCancelsRef.current.clear()

    Promise.all([getNotebook(notebookId), listSources(notebookId)])
      .then(([nb, sourceRecords]) => {
        setNotebook(nb)
        const clientSources = sourceRecords.map(toClientSource)
        setSources(clientSources)
        clientSources
          .filter((s) => s.status === 'indexing' && s.jobId)
          .forEach((s) => startIndexingPoll(s.id, s.jobId))
      })
      .catch(() => setLoadError('Notebook not found'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebookId])

  // Cancel any in-flight polls on unmount.
  useEffect(() => {
    return () => {
      pollCancelsRef.current.forEach((cancel) => cancel())
      pollCancelsRef.current.clear()
    }
  }, [])

  const startIndexingPoll = (id, jobId) => {
    pollCancelsRef.current.get(id)?.()
    const cancel = pollJob(getIndexJob, jobId, (job) => {
      setSources((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item
          if (job.status === 'completed') {
            const chunks = job.result?.chunks ?? 0
            return {
              ...item,
              status: 'indexed',
              progress: 100,
              meta: job.result?.message || `${chunks} chunk(s) indexed`,
            }
          }
          if (job.status === 'failed') {
            return { ...item, status: 'failed', meta: job.error || 'Indexing failed' }
          }
          return { ...item, status: 'indexing', progress: job.progress ?? item.progress }
        })
      )
    })
    pollCancelsRef.current.set(id, cancel)
  }

  const markFailed = (id, message) => {
    setSources((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: 'failed', meta: message } : item
      )
    )
  }

  // Swap a source's temporary id for the id the server actually persisted,
  // without changing its position in the list. When the server matched this
  // upload against an existing source in the notebook (same file/URL) and
  // reused its id, drop that source's old row first — otherwise it lingers
  // in the list alongside the freshly reconciled one. (A retry reuses the
  // same real id for both fromId and toId — the `item.id === fromId` guard
  // keeps that row instead of filtering it out as its own "stale" duplicate.)
  const reconcileId = (fromId, toId) => {
    setSources((prev) =>
      prev
        .filter((item) => item.id === fromId || item.id !== toId)
        .map((item) => (item.id === fromId ? { ...item, id: toId } : item))
    )
  }

  const startRealUpload = (id, file) => {
    setSources((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'indexing', progress: 0, meta: 'uploading…' }
          : item
      )
    )

    uploadFile(notebookId, file)
      .then(({ jobId, sourceId }) => {
        reconcileId(id, sourceId)
        startIndexingPoll(sourceId, jobId)
      })
      .catch((err) => markFailed(id, err.message))
  }

  const startTranscriptUpload = (id, file, url) => {
    setSources((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'indexing', progress: 0, meta: 'uploading captions…' }
          : item
      )
    )

    uploadTranscript(notebookId, file, url)
      .then(({ jobId, sourceId }) => {
        reconcileId(id, sourceId)
        startIndexingPoll(sourceId, jobId)
      })
      .catch((err) => markFailed(id, err.message))
  }

  const startUrlIndex = (id, type, url) => {
    setSources((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'indexing', progress: 0, meta: 'fetching…' }
          : item
      )
    )

    indexUrlByType(notebookId, type, url)
      .then((result) => {
        // Playlist response: one source + job per video — replace the temp row.
        if (Array.isArray(result.sources) && result.sources.length > 0) {
          const playlistSources = result.sources.map((entry) => ({
            id: entry.sourceId,
            type: SOURCE_TYPES.YOUTUBE,
            title: entry.title || entry.url,
            glyph: null,
            status: 'indexing',
            progress: 0,
            meta: result.playlistTitle
              ? `from playlist · ${result.playlistTitle}`
              : 'queued…',
            file: null,
            url: entry.url,
            jobId: entry.jobId,
          }))

          // Drop the temp row and any existing rows the server reused
          // (same video already indexed in this notebook) before prepending.
          const playlistSourceIds = new Set(playlistSources.map((s) => s.id))
          setSources((prev) => [
            ...playlistSources,
            ...prev.filter((item) => item.id !== id && !playlistSourceIds.has(item.id)),
          ])
          playlistSources.forEach((source) => {
            if (source.jobId) startIndexingPoll(source.id, source.jobId)
          })
          return
        }

        reconcileId(id, result.sourceId)
        startIndexingPoll(result.sourceId, result.jobId)
      })
      .catch((err) => markFailed(id, err.message))
  }

  const handleAddSource = ({ type, title, glyph, file, url }) => {
    const tempId = crypto.randomUUID()

    setSources((prev) => [
      {
        id: tempId,
        type,
        title,
        glyph,
        status: 'indexing',
        progress: 0,
        meta: '',
        file,
        url,
      },
      ...prev,
    ])

    if (type === SOURCE_TYPES.VTT && file) {
      startTranscriptUpload(tempId, file, url)
      return
    }

    if (file) {
      startRealUpload(tempId, file)
      return
    }

    if (url && (type === SOURCE_TYPES.YOUTUBE || type === SOURCE_TYPES.WEB)) {
      startUrlIndex(tempId, type, url)
      return
    }

    markFailed(tempId, 'Unsupported source')
  }

  const handleRetry = (id) => {
    const source = sources.find((s) => s.id === id)
    if (source?.type === SOURCE_TYPES.VTT && source?.file) {
      startTranscriptUpload(id, source.file, source.url)
      return
    }
    if (source?.file) {
      startRealUpload(id, source.file)
      return
    }
    if (
      source?.url &&
      (source.type === SOURCE_TYPES.YOUTUBE || source.type === SOURCE_TYPES.WEB)
    ) {
      startUrlIndex(id, source.type, source.url)
    }
  }

  const handleDeleteSource = (id) => {
    pollCancelsRef.current.get(id)?.()
    pollCancelsRef.current.delete(id)
    const previous = sources
    setSources((prev) => prev.filter((s) => s.id !== id))
    deleteSourceApi(notebookId, id).catch((err) => {
      console.error('Failed to delete source:', err)
      setSources(previous)
    })
  }

  const handleRenameNotebook = (title) =>
    renameNotebook(notebookId, title).then(setNotebook)

  if (loadError) {
    return (
      <div className="flex h-screen items-center justify-center bg-background-dark text-text-secondary">
        <p>{loadError} — <button className="underline" onClick={() => navigate('/app')}>back to notebooks</button></p>
      </div>
    )
  }

  if (!notebook) {
    return (
      <div className="flex h-screen items-center justify-center bg-background-dark text-text-secondary">
        <p>Loading notebook…</p>
      </div>
    )
  }

  return (
    <div
      className="flex h-screen bg-background-dark"
      style={{
        background:
          'radial-gradient(900px 460px at 55% -10%,rgba(167,139,250,.10),transparent 60%),#0a0a0e',
      }}
    >
      <Sidebar
        sources={sources}
        onAddClick={() => setIsModalOpen(true)}
        onDeleteSource={handleDeleteSource}
        onSummarizeSource={(source) =>
          setSummarizeRequest({ sourceId: source.id, title: source.title })
        }
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen((prev) => !prev)}
      />
      <main className="flex-1 flex flex-col overflow-hidden">
        <StudyView
          key={notebookId}
          notebookId={notebookId}
          notebookTitle={notebook.title}
          onRenameNotebook={handleRenameNotebook}
          sourceCount={sources.length}
          summarizeRequest={summarizeRequest}
          onSummarizeRequestHandled={() => setSummarizeRequest(null)}
        />
      </main>
      {isModalOpen && (
        <AddSourceModal
          onClose={() => setIsModalOpen(false)}
          onAddSource={handleAddSource}
          items={sources}
          onRetry={handleRetry}
          sidebarOpen={isSidebarOpen}
        />
      )}
    </div>
  )
}

export default Workspace
