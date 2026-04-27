"""
Optional RAG Layer — LangChain + ChromaDB
Stores past RCA results and retrieves relevant context for future analyses.
Gracefully disabled if chromadb is not installed.
"""

import os
import json
from typing import Dict, List

RAG_ENABLED = os.getenv("RAG_ENABLED", "false").lower() == "true"
CHROMA_DIR  = os.getenv("CHROMA_DIR", "./chroma_store")

# Try importing optional deps
try:
    import chromadb
    from chromadb.utils import embedding_functions
    _CHROMA_AVAILABLE = True
except ImportError:
    _CHROMA_AVAILABLE = False

# In-memory fallback when ChromaDB not available
_in_memory_store: List[Dict] = []

_client     = None
_collection = None


def _get_collection():
    """Lazy-initialize ChromaDB collection."""
    global _client, _collection
    if _collection is not None:
        return _collection

    if not _CHROMA_AVAILABLE:
        return None

    _client = chromadb.PersistentClient(path=CHROMA_DIR)
    ef = embedding_functions.DefaultEmbeddingFunction()  # uses sentence-transformers
    _collection = _client.get_or_create_collection(
        name="rca_history",
        embedding_function=ef
    )
    return _collection


def store_rca(log_text: str, rca: Dict[str, str], anomalies: List[str]) -> None:
    """Persist an RCA result so it can be retrieved as context later."""
    doc = {
        "anomalies":  anomalies,
        "root_cause": rca.get("root_cause", ""),
        "fix":        rca.get("fix", ""),
        "severity":   rca.get("severity", "")
    }

    if RAG_ENABLED and _CHROMA_AVAILABLE:
        col = _get_collection()
        if col:
            import uuid
            col.add(
                documents=[log_text[:2000]],      # truncate for embedding
                metadatas=[doc],
                ids=[str(uuid.uuid4())]
            )
    else:
        # In-memory fallback (lost on restart)
        _in_memory_store.append({"log_snippet": log_text[:500], **doc})
        if len(_in_memory_store) > 100:
            _in_memory_store.pop(0)  # keep store bounded


def retrieve_similar_context(query: str, top_k: int = 3) -> str:
    """
    Retrieve the most similar past RCA results to provide as context.
    Returns a formatted string ready to inject into the LLM prompt.
    """
    if RAG_ENABLED and _CHROMA_AVAILABLE:
        col = _get_collection()
        if col and col.count() > 0:
            results = col.query(query_texts=[query], n_results=min(top_k, col.count()))
            snippets = []
            for meta in results.get("metadatas", [[]])[0]:
                snippets.append(
                    f"Past incident: {meta.get('root_cause','')}\n"
                    f"Severity: {meta.get('severity','')}\n"
                    f"Fix applied: {meta.get('fix','')}"
                )
            return "\n---\n".join(snippets)

    # In-memory fallback: simple keyword match
    if _in_memory_store:
        q = query.lower()
        matches = [
            e for e in _in_memory_store
            if q in e.get("root_cause", "").lower()
            or any(q in a.lower() for a in e.get("anomalies", []))
        ]
        if matches:
            m = matches[-1]  # most recent match
            return (
                f"Past incident: {m.get('root_cause','')}\n"
                f"Severity: {m.get('severity','')}\n"
                f"Fix applied: {m.get('fix','')}"
            )

    return ""  # no context available
