import Button from '../common/Button'

export default function ActionButtons() {
  return (
    <div className="flex gap-3 flex-wrap">
      <Button variant="secondary" size="sm">
        Summarize all sources
      </Button>
      <Button variant="secondary" size="sm">
        Make 10 flashcards
      </Button>
      <Button variant="secondary" size="sm">
        Where do sources disagree?
      </Button>
    </div>
  )
}
