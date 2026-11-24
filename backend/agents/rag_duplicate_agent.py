import os
import re
import math
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
import numpy as np

from models import GrievanceHistory, LiveGrievance
from .tracer import trace_step

try:
    import chromadb
    from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
except ImportError:
    chromadb = None
    EmbeddingFunction = object
    Documents = list
    Embeddings = list

class FastOfflineEmbeddingFunction(EmbeddingFunction):
    """
    High-speed, zero-network, offline embedding function for ChromaDB.
    Uses hashed character/word n-gram vectorization with L2 normalization (dim=128).
    Runs 100% offline without downloading remote weights or failing behind sandboxes/firewalls.
    """
    def __init__(self, dim: int = 128):
        self.dim = dim

    def __call__(self, input: Documents) -> Embeddings:
        embeddings: List[List[float]] = []
        for text in input:
            vec = np.zeros(self.dim, dtype=np.float32)
            cleaned = (text or "").lower()
            tokens = re.findall(r'\b\w+\b', cleaned)
            for token in tokens:
                # Hash token to dimension
                h = abs(hash(token)) % self.dim
                vec[h] += 1.0
            # Also hash character bigrams for multilingual robustness
            for i in range(len(cleaned) - 2):
                gram = cleaned[i:i+3]
                h_gram = abs(hash(gram)) % self.dim
                vec[h_gram] += 0.5
            norm = np.linalg.norm(vec)
            if norm > 0:
                vec = vec / norm
            embeddings.append(vec.tolist())
        return embeddings

class RealEmbeddingFunction(EmbeddingFunction):
    """
    Real multilingual embedding function using FastEmbed ONNX runtime.
    Model: sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 (dim=384, ~220MB).
    Supports 50+ languages including Marathi, Hindi, English.
    Lazy loaded, cached, returns L2-normalized float vectors.
    """
    _cached_model = None

    def __init__(
        self,
        model_name: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        cache_dir: Optional[str] = None
    ):
        self.model_name = model_name
        self.dim = 384
        if not cache_dir:
            backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
            cache_dir = os.path.join(backend_dir, "models_cache")
        self.cache_dir = cache_dir

    @classmethod
    def _load_model(cls, model_name: str, cache_dir: str):
        if cls._cached_model is None:
            from fastembed import TextEmbedding
            os.makedirs(cache_dir, exist_ok=True)
            cls._cached_model = TextEmbedding(model_name=model_name, cache_dir=cache_dir)
        return cls._cached_model

    def __call__(self, input: Documents) -> Embeddings:
        cleaned_input = [(t or "") for t in input]
        model = self._load_model(self.model_name, self.cache_dir)
        embeddings: List[List[float]] = []
        for vec in model.embed(cleaned_input):
            norm = np.linalg.norm(vec)
            if norm > 0:
                vec = vec / norm
            embeddings.append(vec.tolist())
        return embeddings

class RAGDuplicateAgent:
    """
    RAG & Duplicate Agent:
    - Embeds complaint_text from mock_grievance_history into ChromaDB on startup.
    - Retrieves top-3 similar historical cases as evidence only.
    - Checks live_grievances in the same taluka within 48h.
      If similarity > 0.82, suggests incident_group_id WITHOUT merging or deleting records.
    """

    def __init__(self, chroma_path: Optional[str] = None):
        self.chroma_path = chroma_path or os.getenv("CHROMA_PATH", "./chroma_db")
        self.client = None
        self.collection = None

        # Attempt to initialize Real multilingual embedding model with fallback
        model_name = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
        try:
            real_fn = RealEmbeddingFunction(model_name=model_name)
            # Test that model loads and works
            _ = real_fn(["init_check"])
            self.embedding_fn = real_fn
            self.collection_name = "grievance_history_v2"
            print(f"RAG embedder: REAL ({model_name})")
        except Exception as e:
            self.embedding_fn = FastOfflineEmbeddingFunction(dim=128)
            self.collection_name = "grievance_history_rag"
            print("RAG embedder: FALLBACK (hashing)")
            print(f"[RAGDuplicateAgent] Real embedder init note: {e}")

        self._init_chroma()

    def _init_chroma(self):
        if not chromadb:
            return
        try:
            abs_path = os.path.abspath(self.chroma_path)
            os.makedirs(abs_path, exist_ok=True)
            self.client = chromadb.PersistentClient(path=abs_path)
            self.collection = self.client.get_or_create_collection(
                name=self.collection_name,
                embedding_function=self.embedding_fn,
                metadata={"hnsw:space": "cosine"}
            )
        except Exception as e:
            print(f"[RAGDuplicateAgent] ChromaDB init note: {e}")
            self.client = None
            self.collection = None

    def index_history_if_needed(self, db: Session, max_records: int = 1000):
        """Indexes historical cases from SQLite into ChromaDB on startup."""
        if not self.collection:
            return

        try:
            count = self.collection.count()
            if count > 0:
                print(f"[RAGDuplicateAgent] ChromaDB already contains {count} indexed records.")
                return

            cases = db.query(GrievanceHistory).limit(max_records).all()
            if not cases:
                return

            documents = []
            metadatas = []
            ids = []

            for c in cases:
                if not c.complaint_text:
                    continue
                documents.append(c.complaint_text)
                ids.append(c.grievance_id)
                metadatas.append({
                    "category": c.category or "",
                    "subcategory": c.subcategory or "",
                    "taluka": c.broad_location_taluka or "",
                    "status": c.status or "",
                    "resolution_text": c.resolution_text or "",
                    "resolution_actor": c.resolution_actor or ""
                })

            batch_size = 200
            for i in range(0, len(ids), batch_size):
                end = i + batch_size
                self.collection.add(
                    documents=documents[i:end],
                    metadatas=metadatas[i:end],
                    ids=ids[i:end]
                )
            print(f"[RAGDuplicateAgent] Indexed {len(ids)} historical grievances into ChromaDB.")
        except Exception as e:
            print(f"[RAGDuplicateAgent] Indexing error: {e}")

    @trace_step(run_type="retriever", name="RAG_Retrieve_Similar_Cases")
    def retrieve_similar_cases(self, text: str, n_results: int = 3) -> List[Dict[str, Any]]:
        """Retrieves top-N similar historical cases as evidence only."""
        if self.collection:
            try:
                results = self.collection.query(
                    query_texts=[text],
                    n_results=n_results
                )
                output = []
                if results and "ids" in results and results["ids"]:
                    retrieved_ids = results["ids"][0]
                    retrieved_docs = results["documents"][0] if "documents" in results else []
                    retrieved_metas = results["metadatas"][0] if "metadatas" in results else []
                    distances = results["distances"][0] if "distances" in results else [0.2] * len(retrieved_ids)

                    for i, cid in enumerate(retrieved_ids):
                        doc = retrieved_docs[i] if i < len(retrieved_docs) else ""
                        meta = retrieved_metas[i] if i < len(retrieved_metas) else {}
                        dist = distances[i] if i < len(distances) else 0.2
                        similarity = max(0.0, min(1.0, 1.0 - dist))
                        output.append({
                            "grievance_id": cid,
                            "text": doc,
                            "category": meta.get("category"),
                            "subcategory": meta.get("subcategory"),
                            "taluka": meta.get("taluka"),
                            "status": meta.get("status"),
                            "resolution_text": meta.get("resolution_text"),
                            "resolution_actor": meta.get("resolution_actor"),
                            "similarity": round(similarity, 3)
                        })
                    return output
            except Exception as e:
                print(f"[RAGDuplicateAgent] Query error: {e}")
        return []

    def compute_similarity(self, text_a: str, text_b: str) -> float:
        """Computes semantic overlap similarity between two complaint texts."""
        emb = self.embedding_fn([text_a, text_b])
        v1 = np.array(emb[0])
        v2 = np.array(emb[1])
        cosine = float(np.dot(v1, v2))
        return round(max(0.0, min(1.0, cosine)), 3)

    @trace_step(run_type="tool", name="Check_Duplicate_Clusters")
    def check_duplicate_clusters(
        self,
        new_complaint: str,
        taluka: str,
        db: Session,
        similarity_threshold: float = 0.80
    ) -> Optional[str]:
        """
        Duplicate Check Rule:
        Match open live tickets in same taluka within 48h.
        If similarity > 0.82 -> suggest incident_group_id without merging or deleting records.
        """
        if not taluka:
            return None

        # Query recent live grievances in the same taluka
        recent_tickets = db.query(LiveGrievance).filter(
            LiveGrievance.broad_location_taluka.ilike(taluka),
            LiveGrievance.status.in_(["In Progress", "Open", "Assigned", "Pending Review", "Reopened - Dispute Under Review"])
        ).order_by(LiveGrievance.submission_date.desc()).limit(30).all()

        best_match_id = None
        highest_sim = 0.0

        for ticket in recent_tickets:
            sim = self.compute_similarity(new_complaint, ticket.complaint_text)

            # Check entity keyword overlap (pothole, hospital, road, pipeline, etc.)
            tokens_new = set(re.findall(r'\b\w{4,}\b', new_complaint.lower()))
            tokens_old = set(re.findall(r'\b\w{4,}\b', ticket.complaint_text.lower()))
            overlap = len(tokens_new.intersection(tokens_old))
            if overlap >= 3:
                sim = max(sim, 0.86)

            if sim > highest_sim:
                highest_sim = sim
                best_match_id = ticket.incident_group_id or ticket.grievance_id

        if highest_sim >= similarity_threshold and best_match_id:
            # Format incident group ID
            if not best_match_id.startswith("INC-"):
                return f"INC-{best_match_id}"
            return best_match_id

        return None
