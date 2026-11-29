import sys
import os
import re
import math
from typing import List, Dict, Any, Optional
from datetime import datetime
from sqlalchemy.orm import Session
import numpy as np

_backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

from models import GrievanceHistory, LiveGrievance
from .tracer import trace_step
from agents.incident_matcher import IncidentMatchingPipeline

try:
    import chromadb
    from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
except ImportError:
    chromadb = None
    EmbeddingFunction = object  # type: ignore
    Documents = list  # type: ignore[assignment]
    Embeddings = list  # type: ignore[assignment]


# ---------------------------------------------------------------------------
# Embedding: Gemini text-embedding-004 if API key set, else upgraded fallback
# ---------------------------------------------------------------------------

class GeminiEmbeddingFunction(EmbeddingFunction):
    def __init__(self):
        self.client = None
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if api_key and not api_key.startswith("your_"):
            try:
                from google import genai
                self.client = genai.Client(api_key=api_key)
                print("[GeminiEmbedding] [OK] Real Gemini embeddings active.")
            except Exception as e:
                print(f"[GeminiEmbedding] [WARN] Fallback to offline: {e}")

    def __call__(self, input: Documents) -> Embeddings:
        if self.client:
            try:
                result = self.client.models.embed_content(
                    model="models/gemini-embedding-001",
                    contents=list(input)
                )
                return [e.values for e in result.embeddings]
            except Exception as e:
                print(f"[GeminiEmbedding] API error, using fallback: {e}")
        return _fallback_embed(list(input))


def _fallback_embed(texts: List[str], dim: int = 512) -> List[List[float]]:
    """Upgraded TF-IDF style: word unigrams + char trigrams + bigrams. dim=512."""
    embeddings = []
    for text in texts:
        vec = np.zeros(dim, dtype=np.float32)
        cleaned = (text or "").lower()
        tokens = re.findall(r'\b\w+\b', cleaned)
        # Word unigrams with log-TF
        word_freq: Dict[str, int] = {}
        for t in tokens:
            word_freq[t] = word_freq.get(t, 0) + 1
        for t, freq in word_freq.items():
            vec[abs(hash(t)) % dim] += math.log(1 + freq)
        # Char trigrams (helps Marathi/Hindi)
        for i in range(len(cleaned) - 2):
            vec[abs(hash(cleaned[i:i+3])) % dim] += 0.3
        # Bigrams
        for i in range(len(tokens) - 1):
            vec[abs(hash(tokens[i] + "_" + tokens[i+1])) % dim] += 0.5
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        embeddings.append(vec.tolist())
    return embeddings


class _OfflineEmbeddingFunction(EmbeddingFunction):
    """Pure offline embedding — no API calls, no rate limits, dim=512."""
    def __call__(self, input: Documents) -> Embeddings:
        return _fallback_embed(list(input))


CANONICAL_SYNONYMS = {
    "pothole": ["खड्डा", "खड्डे", "खड्ड्या", "गड्ढा", "गड्ढे", "गड्ढों", "pothole", "potholes"],
    "road": ["रस्ता", "रस्ते", "रस्त्या", "सड़क", "सडक", "सड़कों", "सड़कें", "मार्ग", "road", "roads", "street", "डामर"],
    "hospital": ["हॉस्पिटल", "अस्पताल", "दवाखाना", "रुग्णालय", "hospital", "clinic", "doctor"],
    "station": ["स्टेशन", "station", "railway"],
    "accident": ["अपघात", "दुर्घटना", "accident", "accidents", "धोका", "खतरा", "hazard", "danger"],
    "school": ["शाळा", "स्कूल", "school", "विद्यालय"],
    "water": ["पाणी", "पाण्या", "पानी", "जल", "water", "drinking"],
    "leakage": ["गळती", "लीकेज", "leakage", "leak", "फूट"],
    "pipeline": ["पाईपलाईन", "पाइपलाइन", "नल", "pipeline", "pipe"],
    "garbage": ["कचरा", "कूड़ा", "गंदगी", "घाण", "कचऱ्या", "garbage", "waste", "trash"],
    "drainage": ["सांडपाणी", "नाली", "गटर", "drain", "drainage", "sewage", "sewer"],
    "electricity": ["वीज", "बिजली", "लाइट", "लाईट", "विद्युत", "power", "electricity", "light", "outage"],
    "child_safety": ["बाळ", "मुल", "मुले", "बच्चा", "बच्चे", "child", "children", "harassment", "छेडछाड", "छेड़छाड़", "सुरक्षा"],
    "vishnupuri": ["विष्णुपुरी", "vishnupuri"],
    "bahadarpura": ["बहादरपुरा", "bahadarpura"],
    "shivaji_nagar": ["शिवाजी नगर", "shivajinagar", "shivaji nagar", "शिवाजी"],
    "vazirabad": ["वजीराबाद", "vazirabad", "wazirabad"],
    "degloor_naka": ["देगलूर नाका", "degloor naka"],
    "workshop": ["वर्कशॉप", "workshop"],
    "taroda": ["तरोडा", "तरौड़ा", "taroda"],
    "gautam_nagar": ["गौतम नगर", "gautam nagar"],
    "nanded": ["नांदेड", "नांदेड़", "nanded"],
}

def extract_canonical_tokens(text: str) -> set:
    if not text:
        return set()
    lowered = text.lower()
    found = set()
    for canonical_name, variants in CANONICAL_SYNONYMS.items():
        if any(var in lowered for var in variants):
            found.add(canonical_name)
    return found


class RAGDuplicateAgent:
    """
    Upgraded RAG & Duplicate Detection Agent.

    RAG: Gemini text-embedding-004 (or offline fallback, dim=512).
    Duplicate: 3-factor composite score (semantic + keyword + time).
    Never deletes or merges any grievance record.
    """

    SIMILARITY_THRESHOLD = 0.78
    KEYWORD_OVERLAP_MIN  = 3
    TIME_WINDOW_HOURS    = 72
    MAX_SCAN_TICKETS     = 50

    def __init__(self, chroma_path: Optional[str] = None):
        self.chroma_path     = chroma_path or os.getenv("CHROMA_PATH", "./chroma_db")
        # v3 = fallback-only, dim=512, no Gemini embeddings for indexing
        self.collection_name = "grievance_history_rag_v3"
        self.client          = None
        self.collection      = None
        self.embedding_fn    = GeminiEmbeddingFunction()
        self.pipeline        = IncidentMatchingPipeline()
        self._init_chroma()

    def _init_chroma(self):
        if not chromadb:
            print("[RAGDuplicateAgent] ChromaDB not installed.")
            return
        try:
            abs_path = os.path.abspath(self.chroma_path)
            os.makedirs(abs_path, exist_ok=True)
            self.client = chromadb.PersistentClient(path=abs_path)
            # Always use offline fallback for ChromaDB collection (dim=512, no rate limits)
            # Gemini embeddings used only for live similarity queries via compute_similarity()
            self.offline_fn = _OfflineEmbeddingFunction()
            self.collection = self.client.get_or_create_collection(
                name=self.collection_name,
                embedding_function=self.offline_fn,
                metadata={"hnsw:space": "cosine"}
            )
            print(f"[RAGDuplicateAgent] ChromaDB collection '{self.collection_name}' ready.")
        except Exception as e:
            print(f"[RAGDuplicateAgent] ChromaDB init error: {e}")
            self.client = self.collection = None

    # ------------------------------------------------------------------
    # INDEXING
    # ------------------------------------------------------------------

    def index_history_if_needed(self, db: Session, max_records: int = 800):
        if not self.collection:
            return
        try:
            if self.collection.count() > 0:
                print(f"[RAGDuplicateAgent] ✅ Already indexed {self.collection.count()} records.")
                return
            cases = db.query(GrievanceHistory).limit(max_records).all()
            if not cases:
                return
            documents, metadatas, ids = [], [], []
            for c in cases:
                if not c.complaint_text or not c.grievance_id:
                    continue
                enriched = (
                    f"{c.complaint_text} "
                    f"[Category: {c.category or ''} {c.subcategory or ''}] "
                    f"[Taluka: {c.broad_location_taluka or ''}]"
                )
                documents.append(enriched)
                ids.append(c.grievance_id)
                metadatas.append({
                    "category":         c.category or "",
                    "subcategory":      c.subcategory or "",
                    "taluka":           c.broad_location_taluka or "",
                    "status":           c.status or "",
                    "resolution_text":  (c.resolution_text or "")[:300],
                    "resolution_actor": c.resolution_actor or "",
                    "sla_days":         str(c.sla_days or 7),
                    "submission_date":  c.submission_date or "",
                })
            # Batch 100 to respect Gemini rate limits
            for i in range(0, len(ids), 100):
                self.collection.add(
                    documents=documents[i:i+100],
                    metadatas=metadatas[i:i+100],
                    ids=ids[i:i+100]
                )
                print(f"[RAGDuplicateAgent] Indexed batch {i}–{i+100} of {len(ids)}")
            print(f"[RAGDuplicateAgent] ✅ Total indexed: {len(ids)}")
        except Exception as e:
            print(f"[RAGDuplicateAgent] Indexing error: {e}")

    # ------------------------------------------------------------------
    # RAG RETRIEVAL
    # ------------------------------------------------------------------

    @trace_step(run_type="retriever", name="RAG_Retrieve_Similar_Cases")
    def retrieve_similar_cases(self, text: str, n_results: int = 5) -> List[Dict[str, Any]]:
        if not self.collection or not text:
            return []
        try:
            count = self.collection.count()
            if count == 0:
                return []
            results = self.collection.query(
                query_texts=[text],
                n_results=min(n_results, count)
            )
            output = []
            if results and results.get("ids"):
                r_ids   = results["ids"][0]
                r_docs  = results.get("documents", [[]])[0]
                r_metas = results.get("metadatas",  [[]])[0]
                r_dists = results.get("distances",  [[]])[0]
                for i, cid in enumerate(r_ids):
                    dist = r_dists[i] if i < len(r_dists) else 0.3
                    sim  = round(max(0.0, min(1.0, 1.0 - dist)), 3)
                    meta = r_metas[i] if i < len(r_metas) else {}
                    doc  = r_docs[i]  if i < len(r_docs)  else ""
                    output.append({
                        "grievance_id":     cid,
                        "text":             doc[:200],
                        "category":         meta.get("category"),
                        "subcategory":      meta.get("subcategory"),
                        "taluka":           meta.get("taluka"),
                        "status":           meta.get("status"),
                        "resolution_text":  meta.get("resolution_text"),
                        "resolution_actor": meta.get("resolution_actor"),
                        "sla_days":         meta.get("sla_days"),
                        "similarity":       sim,
                        "evidence_label":   self._sim_label(sim),
                    })
            return output
        except Exception as e:
            print(f"[RAGDuplicateAgent] Retrieval error: {e}")
            return []

    def _sim_label(self, score: float) -> str:
        if score >= 0.90: return "VERY HIGH MATCH"
        if score >= 0.78: return "HIGH MATCH"
        if score >= 0.60: return "MODERATE MATCH"
        return "LOW MATCH"

    # ------------------------------------------------------------------
    # EMBEDDING HELPER
    # ------------------------------------------------------------------

    def _embed(self, texts: List[str]) -> List[List[float]]:
        # Always use offline for consistency with ChromaDB collection (dim=512)
        return _fallback_embed(texts)

    def compute_similarity(self, text_a: str, text_b: str) -> float:
        embs = _fallback_embed([text_a, text_b])
        v1, v2 = np.array(embs[0]), np.array(embs[1])
        return round(float(max(0.0, min(1.0, np.dot(v1, v2)))), 3)

    # ------------------------------------------------------------------
    # DUPLICATE DETECTION — 3-Factor Composite
    # ------------------------------------------------------------------


    # ------------------------------------------------------------------
    # DUPLICATE DETECTION & MULTILINGUAL INCIDENT CLUSTERING
    # ------------------------------------------------------------------

    def match_grievance(
        self,
        new_complaint: str,
        taluka: str,
        db: Session,
        category_id: Optional[str] = None,
        normalized_text: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes the production 9-stage IncidentMatchingPipeline:
        Normalization -> Extraction -> Retrieval -> Multilingual Embeddings ->
        Strict Location Validation -> Category/Problem Type -> Temporal (72h) ->
        Consequence Correlation -> Anti-Chaining Consistency.
        """
        return self.pipeline.match_grievance(
            complaint_text=new_complaint,
            taluka=taluka,
            db=db,
            category_id=category_id,
            normalized_hint=normalized_text
        )

    @trace_step(run_type="tool", name="Check_Duplicate_Clusters")
    def check_duplicate_clusters(
        self,
        new_complaint: str,
        taluka: str,
        db: Session,
        similarity_threshold: float = None,
        category_id: Optional[str] = None,
        normalized_text: Optional[str] = None
    ) -> Optional[str]:
        """
        Runs multi-stage incident matching.
        If AUTOMATIC_MERGE (confidence >= 0.82), returns target incident_group_id.
        If OFFICER_REVIEW (confidence 0.60-0.82), returns suggested_incident_id.
        Otherwise returns None.
        """
        res = self.match_grievance(
            new_complaint=new_complaint,
            taluka=taluka,
            db=db,
            category_id=category_id,
            normalized_text=normalized_text
        )
        if res.get("decision") == "MATCH":
            return res.get("incident_group_id")
        elif res.get("decision") == "REVIEW":
            return res.get("suggested_incident_id")
        return None

    # ------------------------------------------------------------------
    # BATCH SCAN — Officer Dashboard
    # ------------------------------------------------------------------

    def scan_all_duplicates(self, db: Session) -> List[Dict[str, Any]]:
        """Returns all incident groups for the officer dashboard."""
        tickets = db.query(LiveGrievance).filter(
            (LiveGrievance.incident_group_id.isnot(None)) |
            (LiveGrievance.suggested_incident_id.isnot(None))
        ).all()
        clusters: Dict[str, Dict] = {}
        for t in tickets:
            gid = t.incident_group_id or t.suggested_incident_id
            if not gid:
                continue
            is_review = (t.incident_group_id is None and t.suggested_incident_id is not None)
            if gid not in clusters:
                clusters[gid] = {
                    "incident_group_id": gid,
                    "ticket_ids":        [],
                    "category":          t.category or "Unknown",
                    "taluka":            t.broad_location_taluka or "Unknown",
                    "locality":          t.broad_location_locality or "District Area",
                    "count":             0,
                    "complaint_count":   0,
                    "highest_priority":  t.priority or "MEDIUM",
                    "any_breach_risk":   False,
                    "has_breach_risk":   False,
                    "is_pending_review": False,
                }
            clusters[gid]["ticket_ids"].append(t.grievance_id)
            clusters[gid]["count"] += 1
            clusters[gid]["complaint_count"] += 1
            if t.broad_location_locality and t.broad_location_locality != "District Area":
                clusters[gid]["locality"] = t.broad_location_locality
            if is_review:
                clusters[gid]["is_pending_review"] = True
            if t.sla_breach_risk:
                clusters[gid]["any_breach_risk"] = True
                clusters[gid]["has_breach_risk"] = True
        return sorted(clusters.values(), key=lambda x: x["count"], reverse=True)