// Polls a BullMQ job-status endpoint (shared shape between /index/:id and
// /query/:id) until it settles into 'completed' or 'failed'.
//
// A single failed fetch (e.g. the dev server briefly restarting under
// nodemon) doesn't mean the job failed — only report 'failed' after several
// consecutive fetch failures in a row.
export function pollJob(fetchStatus, jobId, onUpdate, intervalMs = 1500, maxConsecutiveErrors = 5) {
  let cancelled = false
  let consecutiveErrors = 0

  const tick = async () => {
    if (cancelled) return
    try {
      const job = await fetchStatus(jobId)
      if (cancelled) return
      consecutiveErrors = 0
      onUpdate(job)
      if (job.status !== 'completed' && job.status !== 'failed') {
        setTimeout(tick, intervalMs)
      }
    } catch (err) {
      if (cancelled) return
      consecutiveErrors += 1
      if (consecutiveErrors >= maxConsecutiveErrors) {
        onUpdate({ status: 'failed', error: err.message })
      } else {
        setTimeout(tick, intervalMs)
      }
    }
  }

  tick()

  return () => {
    cancelled = true
  }
}
