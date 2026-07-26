import CreateButton from './CreateButton'

export default function FinalCTA() {
  return (
    <section id="start" className="px-6 py-20">
      <div
        className="relative mx-auto max-w-[720px] rounded-3xl px-8 py-16 text-center overflow-hidden"
        style={{
          background: 'rgba(255,255,255,.02)',
          border: '1px solid rgba(255,255,255,.08)',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-32 h-64"
          style={{
            background:
              'radial-gradient(50% 60% at 50% 50%, rgba(124,58,237,.28) 0%, rgba(124,58,237,0) 70%)',
          }}
        />
        <div className="relative">
          <h2 className="text-[28px] sm:text-[34px] font-bold tracking-[-1px] text-text-primary">
            Start your first notebook
          </h2>
          <p className="mx-auto mt-4 max-w-[380px] text-[14px] leading-[1.7] text-text-secondary">
            Add a source, ask a question, get a cited answer. Free to try — no card required.
          </p>
          <div className="mt-8">
            <CreateButton size="lg">→ Create KnowledgeDock</CreateButton>
          </div>
        </div>
      </div>
    </section>
  )
}
