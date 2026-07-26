import ProcessingItem from './ProcessingItem'

export default function ProcessingTray({ items, onRetry }) {
  if (!items?.length) return null

  return (
    <div className="mt-[22px]">
      <div className="mb-2.5 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-white/30">
        Processing tray
      </div>
      <div className="flex flex-col gap-2.5">
        {items.map((item) => (
          <ProcessingItem key={item.id} item={item} onRetry={onRetry} />
        ))}
      </div>
    </div>
  )
}
