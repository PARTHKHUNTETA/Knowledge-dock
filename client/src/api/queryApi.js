import { API_BASE_URL } from './http'

/**
 * POST /notebooks/:notebookId/query and stream the Server-Sent Events response
 * back as it arrives. EventSource can't be used here — it's GET-only and this
 * needs a JSON body — so this reads the response body as a stream and parses
 * the `event:`/`data:` frames by hand.
 *
 * Returns a cancel function that aborts the underlying fetch (and, server-side,
 * the in-flight OpenAI stream) — call it on unmount or when a new question
 * supersedes this one.
 *
 * @param {string} notebookId
 * @param {string} query
 * @param {string} [sourceId]
 * @param {{
 *   onStatus?: (data: { stage: string }) => void,
 *   onSources?: (sources: object[]) => void,
 *   onToken?: (text: string) => void,
 *   onDone?: (data: { answer: string }) => void,
 *   onError?: (err: Error) => void,
 * }} handlers
 * @returns {() => void} cancel
 */
export function streamQuery(notebookId, query, sourceId, handlers = {}) {
  const { onStatus, onSources, onToken, onDone, onError } = handlers
  const controller = new AbortController()

  ;(async () => {
    let res
    try {
      res = await fetch(`${API_BASE_URL}/notebooks/${notebookId}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sourceId ? { query, sourceId } : { query }),
        signal: controller.signal,
      })
    } catch (err) {
      if (err.name === 'AbortError') return
      onError?.(err)
      return
    }

    if (!res.ok || !res.body) {
      const isJson = res.headers.get('content-type')?.includes('application/json')
      const body = isJson ? await res.json().catch(() => null) : null
      onError?.(new Error(body?.error || `Request failed with status ${res.status}`))
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let sepIndex
        while ((sepIndex = buffer.indexOf('\n\n')) !== -1) {
          const rawEvent = buffer.slice(0, sepIndex)
          buffer = buffer.slice(sepIndex + 2)
          dispatchEvent(rawEvent, { onStatus, onSources, onToken, onDone, onError })
        }
      }
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) return
      onError?.(err)
    }
  })()

  return () => controller.abort()
}

function dispatchEvent(rawEvent, { onStatus, onSources, onToken, onDone, onError }) {
  const eventMatch = rawEvent.match(/^event: (.*)$/m)
  const dataMatch = rawEvent.match(/^data: (.*)$/m)
  if (!dataMatch) return

  const event = eventMatch?.[1] ?? 'message'
  let data
  try {
    data = JSON.parse(dataMatch[1])
  } catch {
    return
  }

  if (event === 'status') onStatus?.(data)
  else if (event === 'sources') onSources?.(data)
  else if (event === 'token') onToken?.(data.text)
  else if (event === 'done') onDone?.(data)
  else if (event === 'error') onError?.(new Error(data.message || 'Query failed'))
}
