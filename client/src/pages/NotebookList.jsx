import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react'
import {
  createNotebook,
  listNotebooks,
  renameNotebook,
  deleteNotebook,
} from '../api/notebookApi'

export default function NotebookList() {
  const navigate = useNavigate()
  const [notebooks, setNotebooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [draftTitle, setDraftTitle] = useState('')

  useEffect(() => {
    listNotebooks()
      .then(setNotebooks)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const handleCreate = () => {
    setCreating(true)
    createNotebook('Untitled notebook')
      .then((nb) => navigate(`/app/${nb.id}?new=1`))
      .catch((err) => {
        setError(err.message)
        setCreating(false)
      })
  }

  const startRename = (nb) => {
    setEditingId(nb.id)
    setDraftTitle(nb.title)
  }

  const commitRename = (id) => {
    const title = draftTitle.trim()
    setEditingId(null)
    if (!title) return
    renameNotebook(id, title)
      .then((updated) => setNotebooks((prev) => prev.map((n) => (n.id === id ? updated : n))))
      .catch((err) => setError(err.message))
  }

  const handleDelete = (id) => {
    if (!window.confirm('Delete this notebook and all its sources? This cannot be undone.')) return
    deleteNotebook(id)
      .then(() => setNotebooks((prev) => prev.filter((n) => n.id !== id)))
      .catch((err) => setError(err.message))
  }

  return (
    <div
      className="min-h-screen bg-background-dark text-text-primary"
      style={{
        background:
          'radial-gradient(900px 460px at 55% -10%,rgba(167,139,250,.10),transparent 60%),#0a0a0e',
      }}
    >
      <div className="mx-auto max-w-[960px] px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Link
              to="/"
              className="text-[13px] text-text-secondary hover:text-text-primary transition-colors"
            >
              ← Home
            </Link>
            <h1 className="text-2xl font-semibold tracking-[-0.3px] mt-2">Your notebooks</h1>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all hover:brightness-125 disabled:opacity-50"
            style={{
              background: 'linear-gradient(180deg,rgba(167,139,250,.18),rgba(167,139,250,.08))',
              border: '1px solid rgba(167,139,250,.4)',
              boxShadow: '0 0 20px -6px rgba(167,139,250,.6)',
              color: '#c4b5fd',
            }}
          >
            <Plus size={16} />
            {creating ? 'Creating…' : 'New notebook'}
          </button>
        </div>

        {error && (
          <p className="mb-6 text-sm text-status-error">{error}</p>
        )}

        {loading ? (
          <p className="text-text-secondary text-sm">Loading notebooks…</p>
        ) : notebooks.length === 0 ? (
          <div
            className="rounded-2xl border border-border-light px-8 py-16 text-center"
            style={{ background: 'rgba(255,255,255,.02)' }}
          >
            <p className="text-text-secondary text-sm mb-4">
              No notebooks yet. Create one to start indexing sources and asking grounded questions.
            </p>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
              style={{
                background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
                boxShadow: '0 8px 28px -8px rgba(124,58,237,.75)',
              }}
            >
              <Plus size={16} />
              {creating ? 'Creating…' : 'Create your first notebook'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {notebooks.map((nb) => (
              <div
                key={nb.id}
                className="group relative rounded-2xl border border-border-light p-5 transition-colors hover:border-primary-purple/40"
                style={{ background: 'rgba(255,255,255,.02)' }}
              >
                {editingId === nb.id ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      autoFocus
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(nb.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      className="w-full bg-transparent border border-primary-purple/40 rounded-lg px-2 py-1 text-[15px] font-semibold outline-none focus:ring-1 focus:ring-primary-purple/50"
                    />
                    <button type="button" onClick={() => commitRename(nb.id)} className="text-status-success flex-none">
                      <Check size={16} />
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} className="text-text-secondary flex-none">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <Link to={`/app/${nb.id}`} className="block mb-2">
                    <h2 className="text-[15px] font-semibold tracking-[-0.2px] truncate pr-14">
                      {nb.title}
                    </h2>
                  </Link>
                )}
                <p className="text-text-tertiary text-xs font-mono">
                  {new Date(nb.createdAt).toLocaleDateString()}
                </p>

                {editingId !== nb.id && (
                  <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => startRename(nb)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-white/[0.06]"
                      aria-label="Rename notebook"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(nb.id)}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-status-error hover:bg-white/[0.06]"
                      aria-label="Delete notebook"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
