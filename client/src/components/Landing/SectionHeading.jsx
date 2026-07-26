export default function SectionHeading({ eyebrow, title }) {
  return (
    <div className="text-center">
      <p className="font-mono text-[11px] tracking-[3px] uppercase" style={{ color: '#a78bfa' }}>
        {eyebrow}
      </p>
      <h2 className="mt-4 text-[28px] sm:text-[36px] font-bold tracking-[-1px] text-text-primary">
        {title}
      </h2>
    </div>
  )
}
