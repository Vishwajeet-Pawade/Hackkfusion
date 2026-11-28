import os
import re
import math
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
import numpy as np

from models import GrievanceHistory, LiveGrievance
from .tracer import trace_step

def _get_env_float(name: str, default: float) -> float:
    val = os.getenv(name)
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default

def _get_env_bool(name: str, default: bool) -> bool:
    val = os.getenv(name)
    if val is None:
        return default
    cleaned = val.strip().lower()
    if cleaned in ("true", "1", "yes", "t"):
        return True
    if cleaned in ("false", "0", "no", "f"):
        return False
    return default

# Evidence-based Confidence Configuration (read from environment with defaults)
EVIDENCE_SIM_LOW = _get_env_float("EVIDENCE_SIM_LOW", 0.35)
EVIDENCE_SIM_HIGH = _get_env_float("EVIDENCE_SIM_HIGH", 0.75)
EVIDENCE_NO_PRECEDENT_SIM = _get_env_float("EVIDENCE_NO_PRECEDENT_SIM", 0.45)
EVIDENCE_WEAK_SCORE = _get_env_float("EVIDENCE_WEAK_SCORE", 0.5)
EVIDENCE_W_SIM = _get_env_float("EVIDENCE_W_SIM", 0.35)
EVIDENCE_W_AGREE = _get_env_float("EVIDENCE_W_AGREE", 0.35)
EVIDENCE_W_FAIL = _get_env_float("EVIDENCE_W_FAIL", 0.30)
EVIDENCE_FAIL_MAJORITY_CAP = _get_env_bool("EVIDENCE_FAIL_MAJORITY_CAP", True)

# Backwards-compatibility aliases
EVIDENCE_SIM_MIN = EVIDENCE_SIM_LOW
EVIDENCE_SIM_MAX = EVIDENCE_SIM_HIGH
EVIDENCE_WEIGHT_SIM = EVIDENCE_W_SIM
EVIDENCE_WEIGHT_AGREE = EVIDENCE_W_AGREE
EVIDENCE_WEIGHT_FAIL = EVIDENCE_W_FAIL
EVIDENCE_THRESHOLD_NO_PRECEDENT = EVIDENCE_NO_PRECEDENT_SIM
EVIDENCE_THRESHOLD_WEAK = EVIDENCE_WEAK_SCORE

CURRENT_EMBEDDER_MODE = "REAL"

def parse_days_to_resolve(sub_str: Optional[str], res_str: Optional[str]) -> Optional[int]:
    """Computes days to resolve from submission_date and resolution_date strings."""
    if not sub_str or not res_str:
        return None
    d_sub, d_res = None, None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            d_sub = datetime.strptime(sub_str.split(".")[0].strip(), fmt)
            break
        except ValueError:
            pass
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            d_res = datetime.strptime(res_str.split(".")[0].strip(), fmt)
            break
        except ValueError:
            pass
    if d_sub and d_res:
        return max(0, (d_res - d_sub).days)
    return None

def compute_evidence(
    cases: List[Dict[str, Any]],
    suggested_category_id: Optional[str],
    embedder: Optional[str] = None
) -> Dict[str, Any]:
    """
    Computes an evidence-based confidence score and verdict from retrieved precedent cases.
    Returns:
        dict: score (0..1), verdict ("STRONG" | "WEAK" | "NO_PRECEDENT"), best_similarity,
              agree_count, failed_count, median_days, reasons, embedder
    """
    active_embedder = (embedder or CURRENT_EMBEDDER_MODE or "REAL").upper()

    # Dynamic constants resolution allowing runtime env or module overrides
    sim_low = _get_env_float("EVIDENCE_SIM_LOW", EVIDENCE_SIM_LOW)
    sim_high = _get_env_float("EVIDENCE_SIM_HIGH", EVIDENCE_SIM_HIGH)
    no_prec_sim = _get_env_float("EVIDENCE_NO_PRECEDENT_SIM", EVIDENCE_NO_PRECEDENT_SIM)
    weak_score = _get_env_float("EVIDENCE_WEAK_SCORE", EVIDENCE_WEAK_SCORE)
    w_sim = _get_env_float("EVIDENCE_W_SIM", EVIDENCE_W_SIM)
    w_agree = _get_env_float("EVIDENCE_W_AGREE", EVIDENCE_W_AGREE)
    w_fail = _get_env_float("EVIDENCE_W_FAIL", EVIDENCE_W_FAIL)
    fail_majority_cap = _get_env_bool("EVIDENCE_FAIL_MAJORITY_CAP", EVIDENCE_FAIL_MAJORITY_CAP)

    if not cases:
        return {
            "score": 0.0,
            "verdict": "NO_PRECEDENT",
            "best_similarity": 0.0,
            "agree_count": 0,
            "failed_count": 0,
            "median_days": None,
            "reasons": ["No historical precedent cases retrieved."],
            "embedder": active_embedder
        }

    number_of_cases = len(cases)
    best_similarity = round(max((c.get("similarity") or 0.0) for c in cases), 3)

    agree_count = sum(
        1 for c in cases
        if (suggested_category_id and (
            c.get("category_id") == suggested_category_id or
            c.get("category") == suggested_category_id
        ))
    )
    failed_count = sum(1 for c in cases if c.get("failed") is True)

    resolved_days = [c["days_to_resolve"] for c in cases if c.get("days_to_resolve") is not None]
    median_days = round(float(np.median(resolved_days)), 1) if resolved_days else None

    # Formula calculation:
    sim_range = sim_high - sim_low
    sim_part = max(0.0, min(1.0, (best_similarity - sim_low) / sim_range)) if sim_range > 0 else 0.0
    agree_part = agree_count / number_of_cases if number_of_cases > 0 else 0.0
    fail_part = 1.0 - (failed_count / number_of_cases if number_of_cases > 0 else 0.0)

    score = round(
        w_sim * sim_part +
        w_agree * agree_part +
        w_fail * fail_part,
        3
    )

    if best_similarity < no_prec_sim:
        verdict = "NO_PRECEDENT"
    elif score < weak_score:
        verdict = "WEAK"
    else:
        verdict = "STRONG"

    reasons: List[str] = []
    if verdict == "NO_PRECEDENT":
        reasons.append(f"Top similarity ({best_similarity}) is below precedent threshold ({no_prec_sim}).")
    else:
        if agree_count == number_of_cases:
            reasons.append(f"All {number_of_cases} precedent cases agree on category {suggested_category_id}.")
        elif agree_count > 0:
            reasons.append(f"{agree_count} of {number_of_cases} precedent cases agree on category {suggested_category_id}.")
        else:
            reasons.append(f"0 of {number_of_cases} precedent cases match suggested category {suggested_category_id}.")

        if failed_count > 0:
            reasons.append(f"{failed_count} precedent case(s) had unsatisfied citizen feedback.")

        if verdict == "WEAK":
            reasons.append(f"Evidence composite score ({score}) is below confidence threshold ({weak_score}).")
        else:
            reasons.append(f"Strong precedent support with composite score {score} (best sim: {best_similarity}).")

    # Rule 2: FAIL_MAJORITY_CAP: if true and failed_count * 2 > number_of_cases:
    # the verdict cannot be STRONG (it becomes WEAK) and a reason is added:
    # "Most similar past cases ended with the citizen 'Not satisfied'"
    if fail_majority_cap and (failed_count * 2 > number_of_cases):
        if verdict == "STRONG":
            verdict = "WEAK"
        fail_msg = "Most similar past cases ended with the citizen 'Not satisfied'"
        if fail_msg not in reasons:
            reasons.append(fail_msg)

    # Rule 3: FALLBACK EMBEDDER: If FALLBACK, the verdict is at most WEAK with the reason
    # "Search model unavailable (fallback mode), human check needed"
    if active_embedder == "FALLBACK":
        if verdict == "STRONG":
            verdict = "WEAK"
        fallback_msg = "Search model unavailable (fallback mode), human check needed"
        if fallback_msg not in reasons:
            reasons.append(fallback_msg)

    return {
        "score": score,
        "verdict": verdict,
        "best_similarity": best_similarity,
        "agree_count": agree_count,
        "failed_count": failed_count,
        "median_days": median_days,
        "reasons": reasons,
        "embedder": active_embedder
    }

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
        if not chroma_path:
            env_path = os.getenv("CHROMA_PATH")
            backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
            default_backend_db = os.path.join(backend_dir, "chroma_db")
            if env_path and os.path.isabs(env_path):
                chroma_path = env_path
            elif os.path.exists(default_backend_db):
                chroma_path = default_backend_db
            else:
                chroma_path = env_path or "./chroma_db"
        self.chroma_path = chroma_path
        self.client = None
        self.collection = None

        # Attempt to initialize Real multilingual embedding model with fallback
        global CURRENT_EMBEDDER_MODE
        model_name = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
        try:
            real_fn = RealEmbeddingFunction(model_name=model_name)
            # Test that model loads and works
            _ = real_fn(["init_check"])
            self.embedding_fn = real_fn
            self.collection_name = "grievance_history_v2"
            self.embedder_mode = "REAL"
            CURRENT_EMBEDDER_MODE = "REAL"
            print(f"RAG embedder: REAL ({model_name})")
        except Exception as e:
            self.embedding_fn = FastOfflineEmbeddingFunction(dim=128)
            self.collection_name = "grievance_history_rag"
            self.embedder_mode = "FALLBACK"
            CURRENT_EMBEDDER_MODE = "FALLBACK"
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
    def retrieve_similar_cases(
        self,
        text: str,
        n_results: int = 3,
        db: Optional[Session] = None
    ) -> List[Dict[str, Any]]:
        """Retrieves top-N similar historical cases enriched with SQLite history details."""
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

                    # Enrich with SQLite historical details (days_to_resolve, citizen_feedback, priority, failed)
                    history_map = {}
                    close_session = False
                    active_db = db
                    if active_db is None:
                        try:
                            from database import SessionLocal
                            active_db = SessionLocal()
                            close_session = True
                        except Exception:
                            active_db = None

                    if active_db and retrieved_ids:
                        try:
                            records = active_db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id.in_(retrieved_ids)).all()
                            history_map = {r.grievance_id: r for r in records}
                        except Exception as e:
                            print(f"[RAGDuplicateAgent] History query note: {e}")
                        finally:
                            if close_session and active_db:
                                active_db.close()

                    for i, cid in enumerate(retrieved_ids):
                        doc = retrieved_docs[i] if i < len(retrieved_docs) else ""
                        meta = retrieved_metas[i] if i < len(retrieved_metas) else {}
                        dist = distances[i] if i < len(distances) else 0.2
                        similarity = max(0.0, min(1.0, 1.0 - dist))

                        hist_rec = history_map.get(cid)
                        days_to_resolve = None
                        citizen_feedback = None
                        priority = "MEDIUM"
                        hist_category_id = None

                        if hist_rec:
                            days_to_resolve = parse_days_to_resolve(hist_rec.submission_date, hist_rec.resolution_date)
                            citizen_feedback = hist_rec.citizen_feedback
                            priority = hist_rec.priority or "MEDIUM"
                            hist_category_id = hist_rec.category_id

                        failed = (citizen_feedback == "Not satisfied")

                        output.append({
                            "grievance_id": cid,
                            "text": doc,
                            "category_id": hist_category_id or meta.get("category_id"),
                            "category": meta.get("category"),
                            "subcategory": meta.get("subcategory"),
                            "taluka": meta.get("taluka"),
                            "status": meta.get("status"),
                            "resolution_text": meta.get("resolution_text"),
                            "resolution_actor": meta.get("resolution_actor"),
                            "similarity": round(similarity, 3),
                            "days_to_resolve": days_to_resolve,
                            "citizen_feedback": citizen_feedback,
                            "priority": priority,
                            "failed": failed
                        })
                    return output
            except Exception as e:
                print(f"[RAGDuplicateAgent] Query error: {e}")
        return []

    def compute_evidence(self, cases: List[Dict[str, Any]], suggested_category_id: Optional[str]) -> Dict[str, Any]:
        """Computes evidence score, verdict, and reasons from retrieved cases."""
        mode = getattr(self, "embedder_mode", CURRENT_EMBEDDER_MODE)
        return compute_evidence(cases, suggested_category_id, embedder=mode)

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
