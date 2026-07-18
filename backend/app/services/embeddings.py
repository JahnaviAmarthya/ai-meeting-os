"""
Text embeddings for the Meeting Memory Engine. Uses sentence-transformers'
all-MiniLM-L6-v2 (384-dim, fast on CPU, good default for semantic search).
Lazily imported/loaded — the model weights download from Hugging Face on
first use, so nothing in the request path needs them until a meeting is
actually indexed.
"""
from functools import lru_cache


@lru_cache
def _get_encoder():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer("all-MiniLM-L6-v2")


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    encoder = _get_encoder()
    return encoder.encode(texts, convert_to_numpy=False, show_progress_bar=False).tolist()
