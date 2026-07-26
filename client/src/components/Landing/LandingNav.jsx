import { Link } from 'react-router-dom'
import Logo from './Logo'
import CreateButton from './CreateButton'

const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'For students', href: '#inside' },
  { label: 'For researchers', href: '#inside' },
  { label: 'Pricing', href: '#start' },
]

export default function LandingNav() {
  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-xl border-b"
      style={{
        background: 'rgba(10,10,14,.72)',
        borderColor: 'rgba(255,255,255,.06)',
      }}
    >
      <nav className="mx-auto max-w-[1180px] px-6 h-[62px] flex items-center justify-between">
        <Link to="/" aria-label="KnowledgeDock home">
          <Logo />
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-[13px] text-text-secondary hover:text-text-primary transition-colors"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <Link
            to="/app"
            className="text-[13px] text-text-secondary hover:text-text-primary transition-colors"
          >
            Sign in
          </Link>
          <CreateButton size="sm" />
        </div>
      </nav>
    </header>
  )
}
