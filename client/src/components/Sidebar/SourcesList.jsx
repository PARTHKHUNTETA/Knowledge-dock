import SourceItem from './SourceItem'

export default function SourcesList({ sources, onDelete, onSummarize }) {
  return (
    <div className="flex-1 overflow-y-auto px-5">
      <h3 className="mb-3 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-white/30">
        Sources · {sources.length}
      </h3>
      <div className="space-y-2 pb-4">
        {sources.map((source) => (
          <SourceItem
            key={source.id}
            source={source}
            onDelete={onDelete}
            onSummarize={onSummarize}
          />
        ))}
      </div>
    </div>
  )
}
