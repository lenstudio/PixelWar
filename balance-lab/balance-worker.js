import { runBalanceTask } from './sim-harness.js';

self.onmessage = (event) => {
  const { task } = event.data || {};
  if (!task) return;
  try {
    const out = runBalanceTask(task);
    self.postMessage({ ok: true, task_index: task.task_index, data: out });
  } catch (err) {
    self.postMessage({
      ok: false,
      task_index: task.task_index,
      error: err?.stack || err?.message || String(err),
    });
  }
};
