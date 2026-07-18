"""
Meeting Memory Engine storage: chunks a transcript (via LangChain's
RecursiveCharacterTextSplitter), embeds each chunk (sentence-transformers),
and stores it in a per-deployment ChromaDB collection with owner/meeting
metadata so searches stay scoped to one user's own meetings.
"""
import uuid
from functools import lru_cache

from app.core.config import settings
from app.services.embeddings import embed_texts

COLLECTION_NAME = "meeting_memory"
CHUNK_SIZE = 800
CHUNK_OVERLAP = 100


@lru_cache
def _get_collection():
    import chromadb

    client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
    return client.get_or_create_collection(COLLECTION_NAME)


def _chunk_transcript(segments: list[dict]) -> list[str]:
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    full_text = "\n".join(f"[{s['speaker']}] {s['text']}" for s in segments)
    splitter = RecursiveCharacterTextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
    return splitter.split_text(full_text)


def index_meeting(meeting_id: uuid.UUID, owner_id: uuid.UUID, meeting_title: str, segments: list[dict]) -> int:
    """Chunks + embeds a meeting's transcript and upserts it into the vector store.
    Returns the number of chunks indexed."""
    chunks = _chunk_transcript(segments)
    if not chunks:
        return 0

    collection = _get_collection()
    embeddings = embed_texts(chunks)
    ids = [f"{meeting_id}:{i}" for i in range(len(chunks))]
    metadatas = [
        {"meeting_id": str(meeting_id), "owner_id": str(owner_id), "meeting_title": meeting_title, "chunk_index": i}
        for i in range(len(chunks))
    ]

    # Remove any prior chunks for this meeting first (re-indexing on retry/update).
    delete_meeting(meeting_id)
    collection.add(ids=ids, embeddings=embeddings, documents=chunks, metadatas=metadatas)
    return len(chunks)


def delete_meeting(meeting_id: uuid.UUID) -> None:
    collection = _get_collection()
    collection.delete(where={"meeting_id": str(meeting_id)})


def semantic_search(owner_id: uuid.UUID, query: str, top_k: int = 6, meeting_id: uuid.UUID | None = None) -> list[dict]:
    collection = _get_collection()
    where = {"owner_id": str(owner_id)}
    if meeting_id:
        where = {"$and": [{"owner_id": str(owner_id)}, {"meeting_id": str(meeting_id)}]}

    [query_embedding] = embed_texts([query])
    results = collection.query(query_embeddings=[query_embedding], n_results=top_k, where=where)

    hits = []
    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]
    for doc, meta, dist in zip(docs, metas, distances):
        hits.append({"text": doc, "meeting_id": meta["meeting_id"], "meeting_title": meta["meeting_title"], "score": 1 - dist})
    return hits
