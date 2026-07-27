import { request } from './http'
import { SOURCE_TYPES } from '../utils/constants'

export function uploadFile(notebookId, file) {
  const formData = new FormData()
  formData.append('file', file)

  return request(`/notebooks/${notebookId}/sources`, {
    method: 'POST',
    body: formData,
  })
}

export function uploadTranscript(notebookId, file, url) {
  const formData = new FormData()
  formData.append('file', file)
  if (url) formData.append('url', url)

  return request(`/notebooks/${notebookId}/sources/transcript`, {
    method: 'POST',
    body: formData,
  })
}

export function indexYoutubeUrl(notebookId, url) {
  return request(`/notebooks/${notebookId}/sources/youtube`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}

export function indexWebUrl(notebookId, url) {
  return request(`/notebooks/${notebookId}/sources/web`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}

export function indexUrlByType(notebookId, type, url) {
  if (type === SOURCE_TYPES.YOUTUBE) return indexYoutubeUrl(notebookId, url)
  if (type === SOURCE_TYPES.WEB) return indexWebUrl(notebookId, url)
  return Promise.reject(new Error(`Unsupported URL source type: ${type}`))
}

export function getIndexJob(jobId) {
  return request(`/index/${jobId}`)
}
