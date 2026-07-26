import SectionHeading from './SectionHeading'
import { AddSourceMock, StudioMock, ViewerMock, WorkspaceMock } from './ScreenMocks'

const SCREENS = [
  {
    title: 'Workspace',
    description:
      'Chat with all your sources at once. Answers stream in with citation pills you can click.',
    Mock: WorkspaceMock,
  },
  {
    title: 'Document viewer',
    description:
      'Click any citation to open the source side-by-side with the cited passage highlighted.',
    Mock: ViewerMock,
  },
  {
    title: 'Add source',
    description:
      'PDFs, YouTube, web links, text and VTT — indexed into your notebook, ready to cite.',
    Mock: AddSourceMock,
  },
  {
    title: 'Studio & citations',
    description:
      'Flashcards, quizzes and audio for students; APA / MLA / BibTeX export for researchers.',
    Mock: StudioMock,
  },
]

export default function ScreensGrid() {
  return (
    <section id="inside" className="px-6 py-20">
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading eyebrow="A look inside" title="Every screen, one workspace" />

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {SCREENS.map(({ title, description, Mock }) => (
            <article
              key={title}
              className="rounded-2xl overflow-hidden"
              style={{
                background: 'rgba(255,255,255,.02)',
                border: '1px solid rgba(255,255,255,.07)',
              }}
            >
              <div
                className="h-[168px] border-b"
                style={{ borderColor: 'rgba(255,255,255,.06)', background: '#0b0b10' }}
              >
                <Mock />
              </div>
              <div className="p-5">
                <h3 className="text-[14px] font-semibold text-text-primary">{title}</h3>
                <p className="mt-2 text-[13px] leading-[1.6] text-text-secondary">{description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
