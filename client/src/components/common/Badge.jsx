export default function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-border-light text-text-secondary text-xs px-2 py-1 rounded',
    success: 'bg-status-success bg-opacity-10 text-status-success text-xs px-2 py-1 rounded',
    error: 'bg-status-error bg-opacity-10 text-status-error text-xs px-2 py-1 rounded',
    warning: 'bg-orange-500 bg-opacity-10 text-orange-400 text-xs px-2 py-1 rounded',
  }

  return (
    <span className={`${variants[variant]} ${className}`}>
      {children}
    </span>
  )
}
