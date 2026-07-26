import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import SourcesList from './SourcesList'

export default function Sidebar({ sources, onAddClick }) {
  return (
    <aside
      className="w-sidebar flex-none border-r flex flex-col"
      style={{
        background: 'rgba(255,255,255,.015)',
        borderColor: 'rgba(255,255,255,.06)',
      }}
    >
      <div className="px-5 pt-5 pb-4">
        <Link to="/" className="flex items-center gap-2.5 mb-4">
          <div
            className="w-[27px] h-[27px] rounded-lg"
            style={{
              background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
              boxShadow: '0 0 18px rgba(167,139,250,.5)',
            }}
          />
          <span className="text-[15px] font-semibold text-text-primary tracking-[-0.2px]">
            KnowledgeDock
          </span>
        </Link>
        <button
          type="button"
          onClick={onAddClick}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all hover:brightness-125"
          style={{
            background: 'linear-gradient(180deg,rgba(167,139,250,.18),rgba(167,139,250,.08))',
            border: '1px solid rgba(167,139,250,.4)',
            boxShadow: '0 0 20px -6px rgba(167,139,250,.6)',
            color: '#c4b5fd',
          }}
        >
          <Plus size={16} />
          Add source
        </button>
      </div>

      <SourcesList sources={sources} />
    </aside>
  )
}
