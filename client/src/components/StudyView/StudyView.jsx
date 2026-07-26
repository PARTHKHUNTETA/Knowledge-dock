import { useEffect, useRef, useState } from 'react'
import { Zap } from 'lucide-react'
import AnswerCard from './AnswerCard'
import ActionButtons from './ActionButtons'
import SourceViewer from './SourceViewer'
import ChatInput from '../ChatInput/ChatInput'
import Button from '../common/Button'
import { submitQuery, getQueryJob } from '../../api/queryApi'
import { pollJob } from '../../utils/pollJob'

let turnId = 1

export default function StudyView({ sourceCount = 0 }) {
  const [studyTopic, setStudyTopic] = useState('Untitled notebook')
  const [draftTitle, setDraftTitle] = useState('Untitled notebook')
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [turns, setTurns] = useState([])
  const [selectedSource, setSelectedSource] = useState(null)
  const viewingMode = 'grounded answers only'
  const pollCancelsRef = useRef(new Map())

  useEffect(() => {
    return () => {
      pollCancelsRef.current.forEach((cancel) => cancel())
      pollCancelsRef.current.clear()
    }
  }, [])

  const commitTitle = () => {
    const next = draftTitle.trim() || 'Untitled notebook'
    setStudyTopic(next)
    setDraftTitle(next)
    setIsEditingTitle(false)
  }

  const handleAsk = async (question) => {
    const id = turnId++
    setTurns((prev) => [...prev, { id, question, status: 'pending' }])

    try {
      const { jobId } = await submitQuery(question)
      const cancel = pollJob(getQueryJob, jobId, (job) => {
        setTurns((prev) =>
          prev.map((turn) => {
            if (turn.id !== id) return turn
            if (job.status === 'completed') {
              return {
                ...turn,
                status: 'completed',
                answer: job.result?.answer ?? '',
                sources: job.result?.sources ?? [],
              }
            }
            if (job.status === 'failed') {
              return { ...turn, status: 'failed', error: job.error || 'Query failed' }
            }
            return turn
          })
        )
      })
      pollCancelsRef.current.set(id, cancel)
    } catch (err) {
      setTurns((prev) =>
        prev.map((turn) => (turn.id === id ? { ...turn, status: 'failed', error: err.message } : turn))
      )
    }
  }

  const isAsking = turns.some((t) => t.status === 'pending')
  const lastTurn = turns[turns.length - 1]
  const showStudyActions =
    sourceCount > 0 &&
    !isAsking &&
    (turns.length === 0 || lastTurn?.status === 'completed' || lastTurn?.status === 'failed')

  const handleStudyAction = (action) => {
    if (!action?.query || isAsking || sourceCount === 0) return
    handleAsk(action.query)
  }

  return (
    <div className="flex h-full">
      {/* Transparent so the workspace's ambient purple wash shows through. */}
      <div className="flex flex-col h-full flex-1 min-w-0">
      {/* Header */}
      <div className="border-b border-border-light px-6 py-4">
        <div className="flex items-start justify-between mb-2">
          <div className="min-w-0 flex-1 mr-4">
            {isEditingTitle ? (
              <input
                autoFocus
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitTitle()
                  }
                  if (e.key === 'Escape') {
                    setDraftTitle(studyTopic)
                    setIsEditingTitle(false)
                  }
                }}
                className="w-full bg-transparent border border-primary-purple/40 rounded-lg px-2 py-0.5 -ml-2 text-[17px] font-semibold text-text-primary tracking-[-0.2px] outline-none focus:ring-1 focus:ring-primary-purple/50"
                aria-label="Notebook title"
              />
            ) : (
              <h1
                className="text-[17px] font-semibold text-text-primary tracking-[-0.2px] cursor-text rounded-lg px-2 py-0.5 -ml-2 hover:bg-white/[0.04] transition-colors truncate"
                onClick={() => {
                  setDraftTitle(studyTopic)
                  setIsEditingTitle(true)
                }}
                title="Click to edit title"
              >
                {studyTopic}
              </h1>
            )}
            <p className="text-text-secondary text-sm font-mono text-[12px] text-white/40">
              {sourceCount} sources · {viewingMode}
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" size="md" className="flex items-center gap-2">
              <Zap size={18} />
              Studio
            </Button>
            <Button variant="ghost" size="md">
              Audio overview
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {turns.length === 0 && (
          <div className="space-y-4">
            <p className="text-text-secondary text-sm">
              {sourceCount > 0
                ? 'Ask a question, or try a study action grounded in your sources.'
                : 'Add sources, then ask a question to get a grounded answer.'}
            </p>
            {showStudyActions && (
              <ActionButtons onAction={handleStudyAction} disabled={isAsking} />
            )}
          </div>
        )}

        {turns.map((turn) => (
          <AnswerCard
            key={turn.id}
            question={turn.question}
            status={turn.status}
            answer={turn.answer}
            sources={turn.sources}
            error={turn.error}
            onSelectSource={setSelectedSource}
            selectedSource={selectedSource}
          />
        ))}

        {turns.length > 0 && showStudyActions && (
          <ActionButtons onAction={handleStudyAction} disabled={isAsking} />
        )}
      </div>

      {/* Chat Input */}
      <div className="border-t border-border-light p-6">
        <ChatInput onSubmit={handleAsk} disabled={isAsking} sourceCount={sourceCount} />
      </div>
    </div>
    {selectedSource && (
      <SourceViewer source={selectedSource} onClose={() => setSelectedSource(null)} />
    )}
    </div>
  )
}
