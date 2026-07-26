import { request } from './http'

export function submitQuery(query) {
  return request('/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
}

export function getQueryJob(jobId) {
  return request(`/query/${jobId}`)
}
