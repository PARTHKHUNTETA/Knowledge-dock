import { Play } from 'lucide-react'
import CreateButton from './CreateButton'
import AppPreview from './AppPreview'

const META = ['Free to start', 'PDF', 'YouTube', 'Web', 'Text', 'VTT']

export default function Hero() {
  return (
    <section className="relative px-6 pt-20 pb-24 overflow-hidden">
      {/* Ambient purple glow behind the preview */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[1100px] h-[720px]"
        style={{
          background:
            'radial-gradient(50% 50% at 50% 50%, rgba(124,58,237,.30) 0%, rgba(124,58,237,0) 70%)',
        }}
      />

      <div className="relative mx-auto max-w-[1180px] text-center">
        <span
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono text-[11px] text-text-secondary"
          style={{
            background: 'rgba(167,139,250,.08)',
            border: '1px solid rgba(167,139,250,.28)',
          }}
        >
          <span style={{ color: '#a78bfa' }}>✦</span>
          AI notebook for students &amp; researchers
        </span>

        <h1 className="mt-7 text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.08] font-bold tracking-[-2px] text-text-primary">
          Ask your sources.
          <br />
          Get answers you can{' '}
          <span
            style={{
              background: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            cite
          </span>
          .
        </h1>

        <p className="mx-auto mt-6 max-w-[560px] text-[15px] leading-[1.7] text-text-secondary">
          Drop in PDFs, YouTube videos, web pages, notes and transcripts. KnowledgeDock indexes them
          and answers only from what you added — every claim linked back to the source.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <CreateButton size="lg" />
          <a
            href="#inside"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-[15px] font-medium text-text-primary transition-colors hover:bg-white/5"
            style={{ border: '1px solid rgba(255,255,255,.12)' }}
          >
            <Play size={14} />
            Watch the demo
          </a>
        </div>

        <p className="mt-6 font-mono text-[11px] text-text-tertiary">
          {META.join('  ·  ')}
        </p>

        <div className="mt-16">
          <AppPreview />
        </div>
      </div>
    </section>
  )
}
