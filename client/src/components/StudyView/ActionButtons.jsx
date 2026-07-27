import Button from '../common/Button'
import { STUDY_ACTIONS } from '../../utils/constants'

export default function ActionButtons({ onAction, disabled }) {
  return (
    <div className="flex gap-3 flex-wrap">
      {STUDY_ACTIONS.map((action) => (
        <Button
          key={action.id}
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => onAction?.(action)}
        >
          {action.label}
        </Button>
      ))}
    </div>
  )
}
