import { Link } from 'react-router-dom'

// Every CTA on the landing page lands on the workspace with the creation flow open.
export const CREATE_ROUTE = '/app?new=1'

const SIZES = {
  sm: 'px-3.5 py-1.5 text-[12px] rounded-[10px]',
  md: 'px-5 py-2.5 text-[13px] rounded-xl',
  lg: 'px-7 py-3.5 text-[15px] rounded-xl',
}

export default function CreateButton({ size = 'md', className = '', children = 'Create KnowledgeDock' }) {
  return (
    <Link
      to={CREATE_ROUTE}
      className={`inline-flex items-center justify-center font-semibold text-white transition-all hover:brightness-110 ${SIZES[size] ?? SIZES.md} ${className}`}
      style={{
        background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
        boxShadow: '0 8px 28px -8px rgba(124,58,237,.75)',
      }}
    >
      {children}
    </Link>
  )
}
