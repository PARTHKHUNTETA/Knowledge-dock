import Logo from './Logo'

const FOOTER_LINKS = ['Privacy', 'Terms', 'Contact']

export default function LandingFooter() {
  return (
    <footer
      className="px-6 py-8 border-t"
      style={{ borderColor: 'rgba(255,255,255,.06)' }}
    >
      <div className="mx-auto max-w-[1180px] flex flex-col sm:flex-row items-center justify-between gap-5">
        <Logo size="sm" />

        <p className="font-mono text-[11px] text-text-tertiary text-center">
          © 2026 KnowledgeDock · Built for students &amp; researchers
        </p>

        <div className="flex items-center gap-5">
          {FOOTER_LINKS.map((link) => (
            <a
              key={link}
              href="#start"
              className="text-[12px] text-text-secondary hover:text-text-primary transition-colors"
            >
              {link}
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
