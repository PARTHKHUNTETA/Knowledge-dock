import { Fragment, cloneElement, isValidElement, useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/** Matches the inline citation markers the answer prompt asks for: [1], [12]. */
const CITATION_RE = /\[(\d{1,3})\]/g

/**
 * Replace [n] markers inside rendered text with whatever `render` returns.
 *
 * Markdown leaves these as plain text, and react-markdown only lets us override
 * *elements* — so the substitution has to happen on the children of each text
 * container. Walks nested children (a citation can land inside bold, a list
 * item, a table cell) and leaves code/pre alone, since a [3] in a code sample is
 * code, not a citation.
 */
/** True for both the raw tag and the component COMPONENTS maps it to. */
function isCode(type) {
  return type === 'code' || type === 'pre' || type === COMPONENTS.code || type === COMPONENTS.pre
}

function withCitations(children, render) {
  if (!render) return children

  const walk = (node, key) => {
    if (typeof node === 'string') {
      const parts = []
      let last = 0
      let match
      CITATION_RE.lastIndex = 0
      while ((match = CITATION_RE.exec(node)) !== null) {
        if (match.index > last) parts.push(node.slice(last, match.index))
        const replaced = render(Number(match[1]), `${key}-${match.index}`)
        // Unresolvable numbers stay as literal text rather than vanishing.
        parts.push(replaced ?? match[0])
        last = match.index + match[0].length
      }
      if (!parts.length) return node
      if (last < node.length) parts.push(node.slice(last))
      return <Fragment key={key}>{parts}</Fragment>
    }

    if (Array.isArray(node)) return node.map((n, i) => walk(n, `${key}-${i}`))

    if (isValidElement(node)) {
      // Skip code. react-markdown passes the *mapped component* as `type`, not
      // the tag name, so both have to be checked — miss this and a Python
      // snippet like `arr[0]` renders as a citation pill.
      if (isCode(node.type)) return node
      if (node.props?.children == null) return node
      return cloneElement(node, { key: node.key ?? key }, walk(node.props.children, `${key}-c`))
    }

    return node
  }

  return walk(children, 'cite')
}

/**
 * Renders model answers as markdown. react-markdown does not render raw HTML
 * unless rehype-raw is added — keep it that way, the content is model output.
 *
 * Elements are mapped explicitly rather than using a prose plugin so headings,
 * code and tables stay on the app's own tokens.
 */
const COMPONENTS = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0 leading-relaxed">{children}</p>,

  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-text-primary">{children}</em>,

  h1: ({ children }) => (
    <h1 className="mt-5 mb-2 text-[19px] font-semibold text-white first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-5 mb-2 text-[17px] font-semibold text-white first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-4 mb-1.5 text-[15px] font-semibold text-white first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-4 mb-1.5 text-[14px] font-semibold text-text-primary first:mt-0">
      {children}
    </h4>
  ),

  // marker:text-* colors the bullet/number itself so it reads as an accent.
  ul: ({ children }) => (
    <ul className="my-2 ml-5 list-disc space-y-1 marker:text-primary-purple">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 ml-5 list-decimal space-y-1 marker:text-primary-purple">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1 leading-relaxed">{children}</li>,

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary-purple underline underline-offset-2 hover:text-white transition-colors"
    >
      {children}
    </a>
  ),

  blockquote: ({ children }) => (
    <blockquote
      className="my-3 pl-3.5 text-text-secondary italic"
      style={{ borderLeft: '2px solid rgba(167,139,250,.5)' }}
    >
      {children}
    </blockquote>
  ),

  // react-markdown v9+ dropped the `inline` prop, so `code` is always styled as
  // inline and `pre` strips that styling back off for fenced blocks.
  code: ({ children }) => (
    <code className="rounded px-1.5 py-0.5 font-mono text-[13px] bg-primary-purple/[0.14] text-[#c4b5fd]">
      {children}
    </code>
  ),

  pre: ({ children }) => (
    <pre
      className="my-3 overflow-x-auto rounded-lg p-3.5 [&_code]:bg-transparent [&_code]:p-0 [&_code]:rounded-none [&_code]:text-text-primary"
      style={{
        background: 'rgba(255,255,255,.04)',
        border: '1px solid rgba(255,255,255,.08)',
      }}
    >
      {children}
    </pre>
  ),

  hr: () => <hr className="my-4" style={{ borderColor: 'rgba(255,255,255,.10)' }} />,

  // Tables come from remark-gfm; wrapper scrolls instead of breaking the layout.
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th
      className="px-3 py-2 text-left font-semibold text-white"
      style={{ borderBottom: '1px solid rgba(255,255,255,.14)' }}
    >
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,.07)' }}>
      {children}
    </td>
  ),
}

// Block-level elements that can contain prose. Only these are wrapped: the walk
// already recurses into nested inline elements, so wrapping `strong`/`em` too
// would just re-scan text that has already been processed.
const CITATION_HOSTS = ['p', 'li', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'blockquote']

function componentsWith(renderCitation) {
  if (!renderCitation) return COMPONENTS

  const withCites = { ...COMPONENTS }
  for (const tag of CITATION_HOSTS) {
    const Base = COMPONENTS[tag]
    withCites[tag] = ({ children, ...rest }) => (
      <Base {...rest}>{withCitations(children, renderCitation)}</Base>
    )
  }
  return withCites
}

/**
 * @param {(n: number, key: string) => React.ReactNode} [renderCitation]
 *   Called for each [n] marker found in the text. Return null/undefined to
 *   leave the marker as literal text (e.g. the model cited a number we have
 *   no source for).
 */
export default function Markdown({ children, className = '', renderCitation }) {
  const components = useMemo(() => componentsWith(renderCitation), [renderCitation])

  return (
    <div className={`text-text-primary text-base ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
