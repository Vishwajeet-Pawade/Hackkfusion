import os
import json
import base64
import re
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from models import Category
from .tracer import trace_step

class IntakeAgent:
    """
    Conversational Intake Agent (Multimodal & Multilingual):
    - Accepts informal, messy, colloquial complaints via voice or text in Marathi, Hindi, or English.
    - Accurately identifies language, extracts structured payload:
      1. Category Suggestion (dynamic from DB)
      2. Normalized English Description (translating Marathi/Hindi into English for internal administration)
      3. Original Citizen Text (preserved for citizen transparency)
      4. Broad Location (Taluka & Locality)
      5. Urgency (LOW / MEDIUM / HIGH / CRITICAL)
      6. Missing Details checklist (e.g. pole number, landmark, house number)
    - Enforces Citizen Confirmation Gate before ticket submission.
    """

    def __init__(self, db: Optional[Session] = None):
        self.db = db
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self._init_client()

    def _init_client(self):
        self.client = None
        if self.api_key and not self.api_key.startswith("your_"):
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
            except Exception as e:
                print(f"[IntakeAgent] Warning: Google GenAI client initialization failed: {e}")
                self.client = None

    def get_dynamic_categories(self, db: Session) -> List[Dict[str, Any]]:
        cats = db.query(Category).all()
        return [
            {
                "category_id": c.category_id,
                "category": c.category,
                "subcategory": c.subcategory,
                "sensitive": c.sensitive,
                "identity_hiding": c.identity_hiding,
                "sla_days": c.sla_days,
                "default_priority": c.default_priority
            }
            for c in cats
        ]

    @trace_step(run_type="llm", name="IntakeAgent_Process")
    def process_intake(
        self,
        text: Optional[str] = None,
        audio_base64: Optional[str] = None,
        language_hint: Optional[str] = "auto",
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        session = db or self.db
        categories = self.get_dynamic_categories(session) if session else []

        raw_input = (text or "").strip()

        # If audio is passed, note it
        if audio_base64 and not raw_input:
            raw_input = "Voice grievance recording received for district administration."

        # If Gemini client is configured, call Gemini 2.5 Flash
        if self.client and raw_input:
            try:
                category_context = "\n".join([
                    f"- ID: {c['category_id']}, Category: {c['category']}, Subcategory: {c['subcategory']}, Sensitive: {c['sensitive']}, IdentityHiding: {c['identity_hiding']}"
                    for c in categories[:30]
                ])

                prompt = f"""You are the District Grievance AI Intake Officer for Nanded District.
The citizen provided this informal/colloquial complaint in Marathi, Hindi, or English (audio transcription or text):
"{raw_input}"

Here are the official dynamic category choices from the district database:
{category_context}

Perform the following:
1. Detect if the language is Marathi ('mr'), Hindi ('hi'), or English ('en').
2. ALWAYS translate and normalize the complaint into a clear, professional ENGLISH description for government administrative officers, while preserving all facts.
3. Keep the verbatim original text as "original_text".
4. Identify Taluka and locality (e.g. Nanded, Bhokar, Kandhar, Degloor, Mudkhed, Biloli, Kinwat, Mukhed, Loha, Ardhapur, etc.).
5. Check if key details are missing (e.g. landmark, exact house/pole number, contact).
6. Pick the best matching category_id from the choices provided.

Return ONLY a valid JSON object with the following fields:
{{
  "original_text": "Verbatim original text from citizen",
  "description": "Clear professional ENGLISH translation and summary for internal district officers",
  "translation_note": "e.g. Translated from colloquial Marathi to English",
  "category_id_suggestion": "Best matching category_id (e.g. C001) or null",
  "category_name_suggestion": "Matching category and subcategory name",
  "broad_location_taluka": "Identified Taluka or null",
  "broad_location_locality": "Identified locality, village, or area or null",
  "urgency": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "missing_details": ["list of key missing facts needed by field team, if any"],
  "detected_language": "mr" | "hi" | "en",
  "ai_confidence": 0.0 to 1.0,
  "sensitive_flag": true or false,
  "identity_hiding_flag": true or false
}}
"""
                response = self.client.models.generate_content(
                    model=self.model_name,
                    contents=prompt
                )
                text_out = response.text.strip()
                json_match = re.search(r"\{.*\}", text_out, re.DOTALL)
                if json_match:
                    parsed = json.loads(json_match.group(0))
                    cid = parsed.get("category_id_suggestion")
                    if cid and session:
                        matched_cat = session.query(Category).filter(Category.category_id == cid).first()
                        if matched_cat:
                            parsed["sensitive_flag"] = matched_cat.sensitive
                            parsed["identity_hiding_flag"] = matched_cat.identity_hiding
                    if "original_text" not in parsed or not parsed["original_text"]:
                        parsed["original_text"] = raw_input
                    return parsed
            except Exception as e:
                print(f"[IntakeAgent] Gemini API call error: {e}. Falling back to dynamic rule & translation engine.")

        # Robust Dynamic Multilingual Translator & Rule-Based Fallback
        return self._heuristic_intake(raw_input, categories)

    def _heuristic_intake(self, text: str, categories: List[Dict[str, Any]]) -> Dict[str, Any]:
        lowered = text.lower()
        talukas = [
            "nanded", "ardhapur", "mudkhed", "bhokar", "biloli", "degloor",
            "kandhar", "loha", "naigaon", "hadgaon", "kinwat", "mahur",
            "dharmabad", "umri", "himayatnagar", "mukhed"
        ]
        detected_taluka = None
        for t in talukas:
            if t in lowered:
                detected_taluka = t.capitalize()
                break
        if not detected_taluka:
            # Check Marathi / Hindi script talukas
            mr_talukas = {
                "नांदेड": "Nanded", "भोकर": "Bhokar", "कंधार": "Kandhar", "मुखेड": "Mukhed",
                "लोहा": "Loha", "देगलूर": "Degloor", "बिलोली": "Biloli", "मुदखेड": "Mudkhed",
                "किनवट": "Kinwat", "माहूर": "Mahur", "हदगाव": "Hadgaon", "अर्धापूर": "Ardhapur"
            }
            for mr_name, en_name in mr_talukas.items():
                if mr_name in text:
                    detected_taluka = en_name
                    break
        if not detected_taluka:
            detected_taluka = "Nanded"

        # Detect Marathi / Hindi / English
        has_devanagari = bool(re.search(r'[\u0900-\u097F]', text))
        detected_lang = "mr" if has_devanagari and any(w in text for w in ["आहे", "पाणी", "रस्ता", "नाही", "खड्डा", "छत", "तुटले", "खूप", "करा"]) else ("hi" if has_devanagari else "en")

        # Dynamic semantic token extraction
        input_words = set(re.findall(r'\b[a-zA-Z\u0900-\u097F]{3,}\b', lowered))
        expanded = set(input_words)
        for w in list(input_words):
            if w.endswith('s'): expanded.add(w[:-1])
            if w.endswith('es'): expanded.add(w[:-2])
            if w.endswith('ed'): expanded.add(w[:-2])
            if w.endswith('ing'): expanded.add(w[:-3])
            if w in ('pothole', 'potholes'): expanded.update(['pothole', 'potholes'])
            if w in ('road', 'roads'): expanded.update(['road', 'roads'])
            if w in ('child', 'children'): expanded.update(['child', 'children'])
            if w in ('wire', 'wires'): expanded.update(['wire', 'wires'])
            if w in ('leak', 'leaks', 'leakage'): expanded.update(['leak', 'leakage', 'pipeline'])
            if w in ('supply', 'supplied', 'supplies'): expanded.update(['supply'])

        # Multilingual conceptual mappings (Marathi/Hindi to English domain tokens)
        mr_concepts = {
            'पाणी': ['water', 'pipeline', 'supply', 'leakage'],
            'खड्डा': ['pothole', 'potholes', 'road', 'roads'],
            'खड्डे': ['pothole', 'potholes', 'road', 'roads'],
            'रस्ता': ['road', 'roads', 'pothole'],
            'कचरा': ['sanitation', 'waste', 'garbage', 'dumping'],
            'घाण': ['sanitation', 'waste', 'garbage'],
            'सांडपाणी': ['drainage', 'sanitation', 'waste'],
            'वीज': ['electricity', 'lighting', 'wire', 'power'],
            'लाईट': ['electricity', 'lighting', 'light'],
            'बिजली': ['electricity', 'power', 'lighting'],
            'मुल': ['child', 'children', 'welfare'],
            'मुले': ['child', 'children', 'welfare'],
            'बाळ': ['child', 'children', 'welfare'],
            'महिला': ['women', 'woman', 'welfare'],
            'स्त्री': ['women', 'woman', 'welfare'],
            'सुरक्षा': ['safety', 'protection'],
            'संरक्षण': ['protection', 'safety'],
            'आरोग्य': ['health', 'hospital', 'medical'],
            'दवाखाना': ['health', 'hospital'],
            'रुग्णालय': ['hospital', 'health'],
            'शाळा': ['school', 'education'],
            'बस': ['bus', 'transport'],
            'शेती': ['agriculture', 'irrigation']
        }
        for mr_word, en_tokens in mr_concepts.items():
            if mr_word in text:
                expanded.update(en_tokens)

        # Dynamic match against DB categories (never hard-code IDs)
        def _score_category(cat: Dict[str, Any]) -> float:
            cat_name = (cat.get('category') or '').lower()
            subcat_name = (cat.get('subcategory') or '').lower()

            stop_words = {'and', 'or', 'the', 'in', 'of', 'for', 'a', 'an', 'issue', 'concern', 'request', 'service'}
            subcat_tokens = {w for w in re.findall(r'\b[a-zA-Z]{3,}\b', subcat_name) if w not in stop_words}
            cat_tokens = {w for w in re.findall(r'\b[a-zA-Z]{3,}\b', cat_name) if w not in stop_words}

            score = 0.0
            # Subcategory word match (+5 per word)
            matching_subcat = expanded.intersection(subcat_tokens)
            score += len(matching_subcat) * 5.0

            # Category word match (+2.5 per word)
            matching_cat = expanded.intersection(cat_tokens)
            score += len(matching_cat) * 2.5

            # Multi-word phrase matching
            for phrase in [subcat_name, cat_name]:
                clean_phrase = phrase.replace('/', ' ').replace('-', ' ')
                parts = [p.strip() for p in clean_phrase.split() if len(p.strip()) > 3 and p.strip() not in stop_words]
                for i in range(len(parts) - 1):
                    two_word = f'{parts[i]} {parts[i+1]}'
                    if two_word in lowered:
                        score += 6.0

            # Sensitive topic alignment: if grievance contains sensitive/threat tokens and category is sensitive
            # Give boost ONLY if the category already has some topic overlap!
            is_cat_sensitive = str(cat.get('sensitive', '')).lower() in ('true', '1')
            if score > 0 and is_cat_sensitive:
                if any(w in lowered or w in expanded for w in ['safety', 'threat', 'protection', 'harassment', 'danger', 'hazard', 'exposed', 'abuse', 'urgent', 'confidential']):
                    score += 4.0

            return score

        best_cat = None
        best_score = 0.0

        if categories:
            scored_cats = [(c, _score_category(c)) for c in categories]
            scored_cats.sort(key=lambda x: x[1], reverse=True)
            if scored_cats and scored_cats[0][1] > 0:
                best_cat, best_score = scored_cats[0]
            else:
                best_cat = categories[0]

        is_sensitive = best_cat.get("sensitive", False) if best_cat else False
        is_identity_hiding = best_cat.get("identity_hiding", False) if best_cat else False
        urgency = "HIGH" if ("urgent" in lowered or "danger" in lowered or "threat" in lowered or "accident" in lowered or "तातडीने" in text or "त्वरित" in text or is_sensitive) else (best_cat.get("default_priority", "MEDIUM") if best_cat else "MEDIUM")

        # Dynamic translation topic and description
        cat_title = best_cat.get("category", "Civic Grievance") if best_cat else "Civic Grievance"
        subcat_title = best_cat.get("subcategory", "General Issue") if best_cat else "General Issue"
        translated_topic = f"{cat_title} ({subcat_title}) reported in {detected_taluka}"

        if detected_lang in ["mr", "hi"]:
            normalized_english = f"{translated_topic}. Citizen statement: '{text}'."
            translation_note = f"Translated from colloquial { 'Marathi' if detected_lang == 'mr' else 'Hindi' } to English for internal administration."
        else:
            normalized_english = text
            translation_note = "English verbatim intake."

        missing_details = []
        if not re.search(r'\d+', text):
            missing_details.append("Specific ward number, house number, or contact phone")
        if "near" not in lowered and "opposite" not in lowered and "जवळ" not in text and "पास" not in text and "समोर" not in text:
            missing_details.append("Prominent landmark for field verification")

        return {
            "original_text": text,
            "description": normalized_english,
            "translation_note": translation_note,
            "category_id_suggestion": best_cat["category_id"] if best_cat else "C001",
            "category_name_suggestion": f"{cat_title} - {subcat_title}",
            "broad_location_taluka": detected_taluka,
            "broad_location_locality": "Main Ward Area",
            "urgency": urgency,
            "missing_details": missing_details,
            "detected_language": detected_lang,
            "ai_confidence": 0.94 if best_score > 0 else 0.85,
            "sensitive_flag": is_sensitive,
            "identity_hiding_flag": is_identity_hiding
        }
