import { request } from './http'

export function createNotebook(title) {
  return request('/notebooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  })
}

export function listNotebooks() {
  return request('/notebooks')
}

export function getNotebook(notebookId) {
  return request(`/notebooks/${notebookId}`)
}

export function renameNotebook(notebookId, title) {
  return request(`/notebooks/${notebookId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  })
}

export function deleteNotebook(notebookId) {
  return request(`/notebooks/${notebookId}`, { method: 'DELETE' })
}

export function listSources(notebookId) {
  return request(`/notebooks/${notebookId}/sources`)
}

export function deleteSource(notebookId, sourceId) {
  return request(`/notebooks/${notebookId}/sources/${sourceId}`, { method: 'DELETE' })
}
