export const SOURCE_TYPES = {
  PDF: 'pdf',
  YOUTUBE: 'yt',
  WEB: 'web',
  TEXT: 'txt',
  VTT: 'vtt',
}

/**
 * Feature flags for Add Source modal. Add/remove types here to enable UI.
 * PDF/TEXT use file upload; YOUTUBE/WEB use URL ingest endpoints;
 * VTT uses /index/transcript (optional video url).
 */
export const ENABLED_SOURCE_TYPES = [
  SOURCE_TYPES.PDF,
  SOURCE_TYPES.TEXT,
  SOURCE_TYPES.YOUTUBE,
  SOURCE_TYPES.WEB,
  SOURCE_TYPES.VTT,
]

export const SOURCE_TYPE_INFO = {
  [SOURCE_TYPES.PDF]: {
    label: 'Document',
    description: 'many formats',
    glyph: 'DOC',
    color: '#c4b5fd',
    bg: 'rgba(167,139,250,.16)',
    placeholder: 'Choose a document to upload…',
  },
  [SOURCE_TYPES.YOUTUBE]: {
    label: 'YouTube',
    description: 'video or playlist',
    glyph: 'YT',
    color: '#f87171',
    bg: 'rgba(239,68,68,.14)',
    placeholder: 'Paste a YouTube video or playlist URL…',
  },
  [SOURCE_TYPES.WEB]: {
    label: 'Web',
    description: 'article',
    glyph: 'WEB',
    color: '#60a5fa',
    bg: 'rgba(96,165,250,.14)',
    placeholder: 'Paste an article URL…',
  },
  [SOURCE_TYPES.TEXT]: {
    label: 'Text',
    description: 'notes',
    glyph: 'TXT',
    color: '#cbd5e1',
    bg: 'rgba(148,163,184,.16)',
    placeholder: 'Paste your text…',
  },
  [SOURCE_TYPES.VTT]: {
    label: 'Captions',
    description: '.vtt / .srt',
    glyph: 'CC',
    color: '#f5c451',
    bg: 'rgba(245,196,81,.16)',
    placeholder: 'Choose a .vtt or .srt file…',
    urlPlaceholder: 'Optional video URL…',
  },
}

export const STATUS = {
  INDEXED: 'indexed',
  INDEXING: 'indexing',
  PROCESSING: 'processing',
  FAILED: 'failed',
}

/**
 * Quick study actions — each runs through the existing /query RAG + OpenAI path
 * using the prompt as the question so answers stay grounded in indexed chunks.
 */
export const STUDY_ACTIONS = [
  {
    id: 'summarize',
    label: 'Summarize all sources',
    query:
      'Provide a clear, structured summary of all the indexed sources. Cover the main topics, key points, and important details. Group related ideas and cite which source a point comes from when helpful.',
  },
  {
    id: 'flashcards',
    label: 'Make 10 flashcards',
    query:
      'Create exactly 10 study flashcards from the indexed sources. Format each card as:\n\n1.\nQ: <question>\nA: <answer>\n\nFocus on the most important concepts, definitions, and facts. Keep questions specific and answers concise.',
  },
  {
    id: 'disagree',
    label: 'Where do sources disagree?',
    query:
      'Compare the indexed sources and identify where they disagree, conflict, or present different perspectives. For each disagreement, state what each source claims. If they mostly agree, say so and note any subtle differences.',
  },
]

export const COLORS = {
  primary: {
    purple: '#a78bfa',
    purpleDeep: '#7c3aed',
  },
  background: {
    dark: '#0a0a0e',
    darker: '#0e0d13',
    panel: '#0f0f0f',
  },
  status: {
    success: '#4ade80',
    error: '#f87171',
    indexing: '#f5c451',
  },
  text: {
    primary: '#eef1f5',
    secondary: 'rgba(238,241,245,.5)',
    tertiary: 'rgba(238,241,245,.32)',
  },
  border: {
    light: 'rgba(255,255,255,.08)',
    purple: 'rgba(167,139,250,.35)',
  },
}
