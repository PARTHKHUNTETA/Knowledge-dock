import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createNotebook } from '../../api/notebookApi'

const SIZES = {
  sm: 'px-3.5 py-1.5 text-[12px] rounded-[10px]',
  md: 'px-5 py-2.5 text-[13px] rounded-xl',
  lg: 'px-7 py-3.5 text-[15px] rounded-xl',
}

export default function CreateButton({ size = 'md', className = '', children = 'Create KnowledgeDock' }) {
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  const handleClick = () => {
    if (creating) return
    setCreating(true)
    createNotebook('Untitled notebook')
      .then((nb) => navigate(`/app/${nb.id}?new=1`))
      .catch(() => navigate('/app'))
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={creating}
      className={`inline-flex items-center justify-center font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60 ${SIZES[size] ?? SIZES.md} ${className}`}
      style={{
        background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
        boxShadow: '0 8px 28px -8px rgba(124,58,237,.75)',
      }}
    >
      {creating ? 'Creating…' : children}
    </button>
  )
}
