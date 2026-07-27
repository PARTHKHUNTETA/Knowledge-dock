import * as store from "../store.js";
import { deleteByNotebookId, deleteBySourceId } from "../qdrant.js";

// --- POST /notebooks : create a notebook ---
export async function createNotebook(req, res) {
  try {
    const notebook = await store.createNotebook(req.body?.title);
    return res.status(201).json(notebook);
  } catch (err) {
    console.error("Failed to create notebook:", err);
    return res.status(500).json({ error: "Failed to create notebook" });
  }
}

// --- GET /notebooks : list all notebooks ---
export async function listNotebooksHandler(_req, res) {
  try {
    const notebooks = await store.listNotebooks();
    return res.json(notebooks);
  } catch (err) {
    console.error("Failed to list notebooks:", err);
    return res.status(500).json({ error: "Failed to list notebooks" });
  }
}

// --- GET /notebooks/:notebookId : fetch a single notebook ---
export async function getNotebookHandler(req, res) {
  try {
    const notebook = await store.getNotebook(req.params.notebookId);
    if (!notebook) return res.status(404).json({ error: "Notebook not found" });
    return res.json(notebook);
  } catch (err) {
    console.error("Failed to fetch notebook:", err);
    return res.status(500).json({ error: "Failed to fetch notebook" });
  }
}

// --- PATCH /notebooks/:notebookId : rename a notebook ---
export async function renameNotebookHandler(req, res) {
  const title = req.body?.title;
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Body must include a non-empty 'title' string" });
  }
  try {
    const notebook = await store.renameNotebook(req.params.notebookId, title);
    if (!notebook) return res.status(404).json({ error: "Notebook not found" });
    return res.json(notebook);
  } catch (err) {
    console.error("Failed to rename notebook:", err);
    return res.status(500).json({ error: "Failed to rename notebook" });
  }
}

// --- DELETE /notebooks/:notebookId : delete a notebook and all its sources ---
export async function deleteNotebookHandler(req, res) {
  const { notebookId } = req.params;
  try {
    const notebook = await store.getNotebook(notebookId);
    if (!notebook) return res.status(404).json({ error: "Notebook not found" });

    await deleteByNotebookId(notebookId);
    await store.deleteNotebook(notebookId);
    return res.status(204).send();
  } catch (err) {
    console.error("Failed to delete notebook:", err);
    return res.status(500).json({ error: "Failed to delete notebook" });
  }
}

// --- GET /notebooks/:notebookId/sources : list persisted sources ---
export async function listSourcesHandler(req, res) {
  const { notebookId } = req.params;
  try {
    const notebook = await store.getNotebook(notebookId);
    if (!notebook) return res.status(404).json({ error: "Notebook not found" });

    const sources = await store.listSources(notebookId);
    return res.json(sources);
  } catch (err) {
    console.error("Failed to list sources:", err);
    return res.status(500).json({ error: "Failed to list sources" });
  }
}

// --- DELETE /notebooks/:notebookId/sources/:sourceId : delete one source ---
export async function deleteSourceHandler(req, res) {
  const { notebookId, sourceId } = req.params;
  try {
    const source = await store.getSource(sourceId);
    if (!source || source.notebookId !== notebookId) {
      return res.status(404).json({ error: "Source not found" });
    }

    await deleteBySourceId(sourceId);
    await store.deleteSource(sourceId, notebookId);
    return res.status(204).send();
  } catch (err) {
    console.error("Failed to delete source:", err);
    return res.status(500).json({ error: "Failed to delete source" });
  }
}
