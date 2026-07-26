import { Activity, Link2, Quote, Sparkles } from 'lucide-react'
import SectionHeading from './SectionHeading'

const FEATURES = [
  {
    icon: Link2,
    color: '#a78bfa',
    title: 'Grounded citations',
    description:
      'Every answer links to the exact page or timestamp. Click to open the source and see the highlighted passage.',
  },
  {
    icon: Activity,
    color: '#f5c451',
    title: 'Live indexing',
    description:
      "Watch each source process in real time — yellow while indexing, green when it's ready to cite, red if it needs a retry.",
  },
  {
    icon: Sparkles,
    color: '#a78bfa',
    title: 'Studio',
    description:
      'Turn sources into flashcards, quizzes, a study guide, or an audio deep-dive — generated and grounded automatically.',
  },
  {
    icon: Quote,
    color: '#60a5fa',
    title: 'Cite in one click',
    description:
      'Export references in APA, MLA or BibTeX. Built for scholars who need a clean bibliography, not just a chat.',
  },
]

export default function Features() {
  return (
    <section id="product" className="px-6 py-20">
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading
          eyebrow="Why KnowledgeDock"
          title="Everything you need to learn from your sources"
        />

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, color, title, description }) => (
            <article
              key={title}
              className="rounded-2xl p-6 transition-colors hover:bg-white/[.03]"
              style={{
                background: 'rgba(255,255,255,.02)',
                border: '1px solid rgba(255,255,255,.07)',
              }}
            >
              <div
                className="flex items-center justify-center w-9 h-9 rounded-[10px]"
                style={{ background: `${color}24`, color }}
              >
                <Icon size={17} />
              </div>
              <h3 className="mt-5 text-[15px] font-semibold text-text-primary">{title}</h3>
              <p className="mt-2.5 text-[13px] leading-[1.65] text-text-secondary">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
