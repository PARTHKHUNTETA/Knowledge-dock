import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Sidebar from '../components/Sidebar/Sidebar'
import StudyView from '../components/StudyView/StudyView'
import AddSourceModal from '../components/Modal/AddSourceModal'
import {
  uploadFile,
  uploadTranscript,
  getIndexJob,
  indexUrlByType,
} from '../api/indexApi'
import { SOURCE_TYPES } from '../utils/constants'
import { pollJob } from '../utils/pollJob'

let sourceId = 1

function Workspace() {
  // Landing page sends users here with ?new=1 so the creation flow opens straight away.
  const [searchParams] = useSearchParams()
  const [isModalOpen, setIsModalOpen] = useState(searchParams.get('new') === '1')
  const [sources, setSources] = useState([])
  const pollCancelsRef = useRef(new Map())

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

  const startRealUpload = (id, file) => {
    setSources((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'indexing', progress: 0, meta: 'uploading…' }
          : item
      )
    )

    uploadFile(file)
      .then(({ jobId }) => startIndexingPoll(id, jobId))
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

    uploadTranscript(file, url)
      .then(({ jobId }) => startIndexingPoll(id, jobId))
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

    indexUrlByType(type, url)
      .then(({ jobId }) => startIndexingPoll(id, jobId))
      .catch((err) => markFailed(id, err.message))
  }

  const handleAddSource = ({ type, title, glyph, file, url }) => {
    const id = sourceId++

    setSources((prev) => [
      {
        id,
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
      startTranscriptUpload(id, file, url)
      return
    }

    if (file) {
      startRealUpload(id, file)
      return
    }

    if (url && (type === SOURCE_TYPES.YOUTUBE || type === SOURCE_TYPES.WEB)) {
      startUrlIndex(id, type, url)
      return
    }

    markFailed(id, 'Unsupported source')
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
      />
      <main className="flex-1 flex flex-col overflow-hidden">
        <StudyView sourceCount={sources.length} />
      </main>
      {isModalOpen && (
        <AddSourceModal
          onClose={() => setIsModalOpen(false)}
          onAddSource={handleAddSource}
          items={sources}
          onRetry={handleRetry}
        />
      )}
    </div>
  )
}

export default Workspace
