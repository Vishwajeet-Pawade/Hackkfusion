import os
import sys
import json
import re
from typing import Dict, Any, List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

_backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

from models import Category, Department, LiveGrievance, ChatSession
from .tracer import trace_step
from .rag_duplicate_agent import RAGDuplicateAgent
from .sensitivity_guard import assess_sensitivity

class ExtractedGrievance(BaseModel):
    category_id: Optional[str] = None
    category_name: Optional[str] = None
    problem_type: Optional[str] = None
    description: Optional[str] = None
    original_text: Optional[str] = None
    taluka: Optional[str] = None
    locality: Optional[str] = None
    landmark: Optional[str] = None
    severity: str = "MEDIUM" # LOW, MEDIUM, HIGH, CRITICAL
    impact: Optional[str] = None
    missing_fields: List[str] = Field(default_factory=list)
    ready_for_submission: bool = False
    bot_reply: str = ""
    detected_language: str = "mr" # mr, hi, en

class ChatbotAgent:
    """
    Multilingual AI Citizen Chatbot for Complaint Registration:
    - Supports Marathi, Hindi, English, and mixed colloquial code-switching.
    - Intelligent questioning: asks ONLY for genuinely missing or ambiguous details.
    - Manages persistent conversation state across turns.
    - Checks for existing incident duplicates using RAG duplicate agent.
    - Generates a structured review card before final citizen confirmation.
    """

    def __init__(self, db: Optional[Session] = None):
        self.db = db
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.rag_agent = RAGDuplicateAgent()
        self._init_client()

    def _init_client(self):
        self.client = None
        if self.api_key and not self.api_key.startswith("your_"):
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
            except Exception as e:
                print(f"[ChatbotAgent] Client initialization error: {e}")

    def get_categories(self, db: Session) -> List[Dict[str, Any]]:
        cats = db.query(Category).all()
        return [
            {
                "category_id": c.category_id,
                "category": c.category,
                "subcategory": c.subcategory,
                "department_id": c.responsible_department_id,
                "department_name": c.responsible_department or "Designated Department",
                "default_priority": c.default_priority,
                "sla_days": c.sla_days
            }
            for c in cats
        ]

    def get_or_create_session(self, session_id: str, language: str, db: Session) -> ChatSession:
        session = db.query(ChatSession).filter(ChatSession.session_id == session_id).first()
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        if not session:
            session = ChatSession(
                session_id=session_id,
                language=language or "mr",
                collected_data_json="{}",
                messages_json="[]",
                is_submitted=False,
                created_at=now_str,
                updated_at=now_str
            )
            db.add(session)
            db.commit()
            db.refresh(session)
        elif language and language != session.language:
            session.language = language
            session.updated_at = now_str
            db.commit()
            db.refresh(session)
        return session

    @trace_step(run_type="llm", name="ChatbotAgent_ProcessTurn")
    def process_turn(
        self,
        session_id: str,
        user_message: str,
        language: str,
        db: Session,
        citizen_profile: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Processes a single conversational turn:
        1. Loads accumulated session state and compact recent messages.
        2. Prompts Gemini with accumulated state + new citizen message.
        3. Validates category, department, and severity against DB master data.
        4. Evaluates duplicate detection via RAG agent if problem + location are identified.
        5. Updates persistent session state in DB.
        6. Returns structured response with reply message, state, and optional review card.
        """
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        session = self.get_or_create_session(session_id, language, db)
        categories = self.get_categories(db)
        cat_map = {c["category_id"]: c for c in categories}
        cat_name_map = {c["category"].lower(): c for c in categories}

        # Parse existing collected state and message history
        try:
            current_state = json.loads(session.collected_data_json or "{}")
        except Exception:
            current_state = {}

        try:
            messages = json.loads(session.messages_json or "[]")
        except Exception:
            messages = []

        # Append incoming user message
        messages.append({
            "sender": "citizen",
            "text": user_message,
            "timestamp": now_str
        })

        # Compact message history for LLM (last 6 messages max)
        recent_history = messages[-6:]

        active_lang = language or session.language or "mr"

        # AI Extraction & Dialogue generation
        extracted = self._generate_ai_turn(
            user_message=user_message,
            recent_history=recent_history,
            current_state=current_state,
            categories=categories,
            active_lang=active_lang,
            citizen_profile=citizen_profile
        )

        # Merge extracted state with accumulated state
        merged_state = dict(current_state)
        for k in ["category_id", "category_name", "problem_type", "description", 
                  "taluka", "locality", "landmark", "severity", "impact"]:
            val = getattr(extracted, k, None)
            if val and str(val).strip() and str(val).strip().lower() not in ["null", "none", "unknown"]:
                merged_state[k] = val

        # Ensure original text accumulates or keeps verbatim
        if not merged_state.get("original_text"):
            merged_state["original_text"] = user_message
        else:
            if user_message not in merged_state["original_text"]:
                merged_state["original_text"] += " " + user_message

        # Validate category_id against DB
        cid = merged_state.get("category_id")
        if cid and cid in cat_map:
            merged_state["category_name"] = cat_map[cid]["category"]
            merged_state["department_id"] = cat_map[cid]["department_id"]
            merged_state["department_name"] = cat_map[cid]["department_name"]
            merged_state["sla_days"] = cat_map[cid]["sla_days"]
        else:
            # Try to match by category name
            cname = (merged_state.get("category_name") or "").lower()
            matched = cat_name_map.get(cname)
            if matched:
                merged_state["category_id"] = matched["category_id"]
                merged_state["category_name"] = matched["category"]
                merged_state["department_id"] = matched["department_id"]
                merged_state["department_name"] = matched["department_name"]
                merged_state["sla_days"] = matched["sla_days"]
            else:
                # Default to Roads and Infrastructure (C001) if problem looks like road/pothole
                if "pothole" in str(merged_state.get("problem_type", "")).lower() or "खड्डा" in user_message or "road" in user_message.lower():
                    matched = cat_map.get("C001", categories[0])
                else:
                    matched = categories[0]
                merged_state["category_id"] = matched["category_id"]
                merged_state["category_name"] = matched["category"]
                merged_state["department_id"] = matched["department_id"]
                merged_state["department_name"] = matched["department_name"]
                merged_state["sla_days"] = matched["sla_days"]

        # Default taluka if missing
        if not merged_state.get("taluka"):
            if citizen_profile and citizen_profile.get("taluka"):
                merged_state["taluka"] = citizen_profile["taluka"]
            else:
                merged_state["taluka"] = "Nanded"

        # Check required fields
        missing = []
        if not merged_state.get("problem_type") and not merged_state.get("description"):
            missing.append("problem_description")
        if not merged_state.get("locality") and not merged_state.get("landmark"):
            missing.append("specific_location_or_landmark")

        # Ready for submission when problem + location/taluka are known
        is_ready = len(missing) == 0 and bool(merged_state.get("problem_type") or merged_state.get("description"))
        merged_state["ready_for_submission"] = is_ready
        merged_state["missing_fields"] = missing

        # Duplicate check integration (NEVER run or link if sensitivity safety net triggers)
        duplicate_info = None
        if merged_state.get("problem_type") or merged_state.get("description"):
            taluka_to_check = merged_state.get("taluka") or "Nanded"
            text_to_check = merged_state.get("original_text") or user_message
            cat_id_now = merged_state.get("category_id")
            cat_row = db.query(Category).filter(Category.category_id == cat_id_now).first() if cat_id_now else None
            sens_check = assess_sensitivity(
                text=text_to_check,
                category_sensitive=bool(cat_row and cat_row.sensitive),
                intake_sensitive=False,
                intake_identity_hiding=False,
                similar_cases=[],
            )
            if not sens_check.get("triggered") and not (cat_row and cat_row.identity_hiding):
                try:
                    dup_match = self.rag_agent.match_grievance(
                        new_complaint=text_to_check,
                        taluka=taluka_to_check,
                        db=db,
                        category_id=cat_id_now,
                        normalized_text=merged_state.get("description")
                    )
                    if dup_match.get("decision") in ("MATCH", "REVIEW"):
                        group_id = dup_match.get("incident_group_id") or dup_match.get("suggested_incident_id")
                        if group_id:
                            merged_state["incident_group_id"] = group_id
                            duplicate_info = {
                                "is_duplicate": True,
                                "incident_group_id": group_id,
                                "group_id": group_id,
                                "confidence": dup_match.get("confidence", 0.85),
                                "matched_ticket_id": dup_match.get("matched_grievance_id"),
                                "notice": self._get_duplicate_notice(active_lang, group_id)
                            }
                except Exception as e:
                    print(f"[ChatbotAgent] Duplicate check warning: {e}")

        # Build Review Card if ready (strictly grounded in citizen-stated + DB category facts)
        review_card = None
        if is_ready:
            review_card = {
                "problem": merged_state.get("problem_type") or "Civic Grievance",
                "description": merged_state.get("description") or user_message,
                "original_text": merged_state.get("original_text") or user_message,
                "location": f"{merged_state.get('locality') or 'Specified Area'}, {merged_state.get('taluka') or 'Nanded'}",
                "taluka": merged_state.get("taluka") or "Nanded",
                "locality": merged_state.get("locality") or "",
                "landmark": merged_state.get("landmark") or "",
                "department": merged_state.get("department_name") or "Assigned Department",
                "department_id": merged_state.get("department_id") or "D001",
                "category": merged_state.get("category_name") or "General",
                "category_id": merged_state.get("category_id") or "C001",
                "severity": merged_state.get("severity") or "MEDIUM",
                "impact": merged_state.get("impact") or "",
                "sla_days": merged_state.get("sla_days", 7)
            }

        # Format bot reply
        bot_reply = extracted.bot_reply.strip()
        if not bot_reply:
            bot_reply = self._default_reply(active_lang, is_ready, missing, merged_state)

        # If duplicate detected and not already noted in bot reply, append note
        if duplicate_info and duplicate_info["notice"] not in bot_reply:
            bot_reply += f"\n\nℹ️ {duplicate_info['notice']}"

        # If ready for submission, append confirmation prompt
        if is_ready:
            confirm_prompt = {
                "mr": "\n\nआपल्या तक्रारीचा तपशील खालीलप्रमाणे तयार केला आहे. कृपया तपासा आणि तक्रार अधिकृतपणे दाखल करण्यासाठी 'तक्रार नोंदवा' वर क्लिक करा.",
                "hi": "\n\nआपकी शिकायत का विवरण नीचे तैयार किया गया है। कृपया समीक्षा करें और आधिकारिक रूप से दर्ज करने के लिए 'शिकायत दर्ज करें' पर क्लिक करें।",
                "en": "\n\nI have prepared your grievance summary card below. Please review it and click 'Confirm & Submit' to officially register your complaint."
            }.get(active_lang, "Please review your complaint summary card below and click Confirm to submit.")
            if confirm_prompt.strip() not in bot_reply:
                bot_reply += confirm_prompt

        # Append bot reply to messages history
        messages.append({
            "sender": "bot",
            "text": bot_reply,
            "timestamp": now_str,
            "is_ready": is_ready,
            "review_card": review_card
        })

        # Save session back to DB
        session.collected_data_json = json.dumps(merged_state, ensure_ascii=False)
        session.messages_json = json.dumps(messages[-20:], ensure_ascii=False) # store last 20 messages
        session.updated_at = now_str
        db.commit()

        # Generate quick replies suggestions based on state
        quick_replies = self._generate_quick_replies(active_lang, is_ready, missing, merged_state)

        return {
            "session_id": session_id,
            "reply_text": bot_reply,
            "language": active_lang,
            "extracted_state": merged_state,
            "missing_fields": missing,
            "ready_for_confirmation": is_ready,
            "review_card": review_card,
            "potential_duplicate": duplicate_info,
            "quick_replies": quick_replies
        }

    def _generate_ai_turn(
        self,
        user_message: str,
        recent_history: List[Dict[str, Any]],
        current_state: Dict[str, Any],
        categories: List[Dict[str, Any]],
        active_lang: str,
        citizen_profile: Optional[Dict[str, Any]]
    ) -> ExtractedGrievance:
        """Calls Gemini with strict schema for intelligent dialogue & extraction."""
        cat_context = "\n".join([
            f"- ID: {c['category_id']} | Category: {c['category']} | Subcategory: {c['subcategory']} | Dept: {c['department_name']} (ID: {c['department_id']})"
            for c in categories[:25]
        ])

        history_str = "\n".join([
            f"{'Citizen' if m['sender'] == 'citizen' else 'Assistant'}: {m['text']}"
            for m in recent_history
        ])

        state_str = json.dumps(current_state, ensure_ascii=False)

        prompt = f"""You are the District Public Grievance AI Assistant for Nanded District, Government of Maharashtra (Maharashtra RTS Act 2015).
Your role is to converse politely with citizens in their chosen language ({active_lang}), understand their civic complaint, and extract structured grievance details.

Citizen active language preference: {active_lang} (mr = Marathi, hi = Hindi, en = English).
The citizen may use Marathi, Hindi, English, or mixed-language (e.g. "Hospital ke paas road pe khadda hai", "आमच्या area मध्ये पाणी leak होत आहे").
Maintain the citizen's active language ({active_lang}) in your bot_reply!

CRITICAL CONVERSATIONAL INTELLIGENCE RULES:
1. DO NOT ask rigid, robotic questions in a fixed sequence.
2. Analyze what the citizen has ALREADY told you in their message or previous state:
   - If they gave problem + location + landmark in one sentence, DO NOT ask "What is your complaint?" or "Where is it?".
   - Ask ONLY for genuinely missing or clarifying details (e.g., "हा खड्डा मुख्य रस्त्यावर आहे की अंतर्गत गल्लीत?", "जवळचा विशिष्ट लँडमार्क कोणता आहे?").
3. If all core facts (Problem type, Locality/Area, Taluka) are already clear, DO NOT ask further questions! Set "ready_for_submission": true and summarize warmly.
4. Keep bot_reply warm, empathetic, and concise (1 to 3 sentences maximum).
5. STRICT FACTUAL GROUNDING: NEVER invent ticket IDs (GRV-...), SLA due dates, inspection results, officer names, or locations not stated by the citizen. Only quote categories from OFFICIAL CATEGORIES MASTER DATA and facts explicitly provided in PREVIOUSLY ACCUMULATED STATE or LATEST CITIZEN MESSAGE.

OFFICIAL CATEGORIES MASTER DATA:
{cat_context}

PREVIOUSLY ACCUMULATED STATE:
{state_str}

RECENT CONVERSATION HISTORY:
{history_str}

LATEST CITIZEN MESSAGE:
"{user_message}"

Extract and reply strictly in valid JSON format matching this schema:
{{
  "category_id": "Valid category ID from choices (e.g. C001) or null",
  "category_name": "Official category name from choices",
  "problem_type": "Short problem summary (e.g. Pothole / खड्डा / Water leak)",
  "description": "Clear normalized professional ENGLISH translation and summary for administrative officers",
  "taluka": "Nanded, Mukhed, Degloor, Biloli, Kandhar, Bhokar, Loha, Hadgaon, Kinwat, Mudkhed, Ardhapur, etc.",
  "locality": "Village, ward, area, or street name (e.g. Vishnupuri, Station Road, Vazirabad)",
  "landmark": "Nearest landmark if mentioned (e.g. Government Hospital, Railway Station, Bus Stand)",
  "severity": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "impact": "Specific safety or community impact",
  "missing_fields": ["list of genuinely missing essentials if any"],
  "ready_for_submission": true or false,
  "bot_reply": "Polite conversational reply to the citizen in {active_lang}",
  "detected_language": "mr" | "hi" | "en"
}}
"""
        # Call Gemini client with resilient candidate fallback
        if self.client:
            candidate_models = [self.model_name]
            for m in ["gemini-2.5-flash", "gemini-2.5-flash-lite"]:
                if m not in candidate_models:
                    candidate_models.append(m)

            for candidate in candidate_models:
                try:
                    response = self.client.models.generate_content(
                        model=candidate,
                        contents=prompt
                    )
                    if response and response.text:
                        text_out = response.text.strip()
                        m = re.search(r"\{.*\}", text_out, re.DOTALL)
                        if m:
                            data = json.loads(m.group(0))
                            return ExtractedGrievance(**data)
                except Exception as e:
                    print(f"[ChatbotAgent] Model {candidate} error: {e}, attempting next...")

        # Deterministic fallback when Gemini is unreachable
        return self._heuristic_fallback(user_message, current_state, categories, active_lang)

    def _heuristic_fallback(
        self,
        user_message: str,
        current_state: Dict[str, Any],
        categories: List[Dict[str, Any]],
        active_lang: str
    ) -> ExtractedGrievance:
        """Deterministic semantic rule-based fallback ensuring zero downtime."""
        text_lower = user_message.lower()

        # Category determination
        matched_cat = categories[0]
        if any(w in text_lower or w in user_message for w in ["खड्डा", "रस्ता", "गड्ढा", "road", "pothole", "डांबर"]):
            matched_cat = next((c for c in categories if c["category_id"] == "C001"), categories[0])
            problem = "Road Pothole / Damaged Road"
        elif any(w in text_lower or w in user_message for w in ["पाणी", "पानी", "water", "गळती", "leak"]):
            matched_cat = next((c for c in categories if "water" in c["category"].lower()), categories[0])
            problem = "Drinking Water Supply Issue"
        elif any(w in text_lower or w in user_message for w in ["कचरा", "garbage", "waste", "सफाई", "दुर्गंधी"]):
            matched_cat = next((c for c in categories if "waste" in c["category"].lower() or "sanitation" in c["category"].lower()), categories[0])
            problem = "Garbage Accumulation & Sanitation"
        elif any(w in text_lower or w in user_message for w in ["लाईट", "लाइट", "light", "दिवा", "पथदिवा", "विद्युत"]):
            matched_cat = next((c for c in categories if "light" in c["category"].lower() or "elec" in c["category"].lower()), categories[0])
            problem = "Streetlight Outage"
        else:
            problem = current_state.get("problem_type") or "Civic Grievance"

        # Taluka detection
        talukas = ["Nanded", "Mukhed", "Degloor", "Biloli", "Kandhar", "Bhokar", "Loha", "Hadgaon", "Kinwat", "Mudkhed", "Ardhapur"]
        detected_taluka = current_state.get("taluka")
        for t in talukas:
            if t.lower() in text_lower:
                detected_taluka = t
                break
        if not detected_taluka:
            detected_taluka = "Nanded"

        # Locality detection
        localities = ["Vishnupuri", "Station Road", "Vazirabad", "Shivaji Chowk", "Main Market", "Gandhi Chowk", "Bus Stand"]
        detected_locality = current_state.get("locality")
        for loc in localities:
            if loc.lower() in text_lower:
                detected_locality = loc
                break

        ready = bool(problem and (detected_locality or detected_taluka))

        if active_lang == "mr":
            bot_reply = "आपल्या तक्रारीची नोंद घेतली आहे. खालील तपशील तपासा." if ready else "कृपया समस्येचे विशिष्ट ठिकाण किंवा जवळचा लँडमार्क सांगा."
        elif active_lang == "hi":
            bot_reply = "आपकी शिकायत का विवरण दर्ज कर लिया गया है। कृपया नीचे समीक्षा करें।" if ready else "कृपया समस्या का विशिष्ट स्थान या नजदीकी लैंडमार्क बताएं।"
        else:
            bot_reply = "I have noted your complaint details. Please review the summary below." if ready else "Please mention the specific street or nearest landmark for this issue."

        return ExtractedGrievance(
            category_id=matched_cat["category_id"],
            category_name=matched_cat["category"],
            problem_type=problem,
            description=f"{problem} reported in {detected_locality or 'Central Area'}, {detected_taluka}.",
            taluka=detected_taluka,
            locality=detected_locality,
            severity="MEDIUM",
            ready_for_submission=ready,
            bot_reply=bot_reply,
            detected_language=active_lang
        )

    def _default_reply(self, lang: str, is_ready: bool, missing: List[str], state: Dict[str, Any]) -> str:
        loc = state.get("locality") or state.get("taluka") or "Nanded"
        prob = state.get("problem_type") or "तक्रार"
        if lang == "mr":
            if is_ready:
                return f"धन्यवाद. {loc} येथील {prob} बाबत आपल्या तक्रारीचा सर्व आवश्यक तपशील प्राप्त झाला आहे."
            return "आपली तक्रार समजली. कृपया समस्येचे अचूक ठिकाण किंवा जवळचा लँडमार्क सांगा."
        elif lang == "hi":
            if is_ready:
                return f"धन्यवाद। {loc} में {prob} के संबंध में आपकी शिकायत का आवश्यक विवरण प्राप्त हो गया है।"
            return "आपकी समस्या समझ आ गई है। कृपया सटीक स्थान या नजदीकी लैंडमार्क बताएं।"
        else:
            if is_ready:
                return f"Thank you. I have captured all necessary details for your complaint regarding {prob} at {loc}."
            return "I understand your issue. Could you please specify the exact location or nearest landmark?"

    def _get_duplicate_notice(self, lang: str, group_id: str) -> str:
        if lang == "mr":
            return f"या समस्येबाबत आपल्या भागात आधीच तक्रार नोंदवली गेली आहे (Group ID: {group_id}). आपण आपली तक्रार नोंदवून या समस्येला पाठिंबा देऊ शकता."
        elif lang == "hi":
            return f"इस समस्या के संबंध में आपके क्षेत्र में पहले से शिकायत दर्ज है (Group ID: {group_id})। आप अपनी शिकायत दर्ज करके इस मुद्दे का समर्थन कर सकते हैं।"
        else:
            return f"Similar complaints regarding this issue have already been reported in your area (Group ID: {group_id}). You can still register your complaint to support the existing incident."

    def _generate_quick_replies(self, lang: str, is_ready: bool, missing: List[str], state: Dict[str, Any]) -> List[str]:
        if is_ready:
            if lang == "mr":
                return ["✅ तक्रार तपासा व नोंदवा", "✏️ स्थान बदला", "❌ रद्द करा"]
            elif lang == "hi":
                return ["✅ शिकायत दर्ज करें", "✏️ स्थान बदलें", "❌ रद्द करें"]
            else:
                return ["✅ Confirm & Submit", "✏️ Edit Details", "❌ Cancel"]

        if lang == "mr":
            return ["विष्णुपुरी, हॉस्पिटल जवळ", "स्टेशन रोड, मुख्य चौक", "नांदेड सिटी", "दुरुस्ती तातडीची आहे"]
        elif lang == "hi":
            return ["विष्णुपुरी, अस्पताल के पास", "स्टेशन रोड, मुख्य चौराहा", "नांदेड शहर", "मरम्मत तत्काल चाहिए"]
        else:
            return ["Near Government Hospital", "Station Road Market", "Urgent public safety risk", "Vishnupuri area"]

