import { request } from './http'
import { SOURCE_TYPES } from '../utils/constants'

export function uploadFile(file) {
  const formData = new FormData()
  formData.append('file', file)

  return request('/index', {
    method: 'POST',
    body: formData,
  })
}

export function uploadTranscript(file, url) {
  const formData = new FormData()
  formData.append('file', file)
  if (url) formData.append('url', url)

  return request('/index/transcript', {
    method: 'POST',
    body: formData,
  })
}

export function indexYoutubeUrl(url) {
  return request('/index/youtube', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}

export function indexWebUrl(url) {
  return request('/index/web', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}

export function indexUrlByType(type, url) {
  if (type === SOURCE_TYPES.YOUTUBE) return indexYoutubeUrl(url)
  if (type === SOURCE_TYPES.WEB) return indexWebUrl(url)
  return Promise.reject(new Error(`Unsupported URL source type: ${type}`))
}

export function getIndexJob(jobId) {
  return request(`/index/${jobId}`)
}
