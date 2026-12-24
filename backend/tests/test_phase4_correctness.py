"""
Phase 4 Core Feature Correctness tests and evaluations.
Task 4.1: Remove silent "Nanded" taluka default; ask citizen when taluka is missing.
"""

import main
import chatbot_routes
from fastapi.testclient import TestClient


def test_phase4_1_mukhed_complaint_routes_to_mukhed(db_session, citizen_session, monkeypatch):
    """Mukhed complaint in chatbot, intake, and grievance creation preserves taluka='Mukhed'."""
    monkeypatch.setattr(main.intake_agent, "client", None)
    monkeypatch.setattr(chatbot_routes.chatbot_agent, "client", None)

    client = TestClient(main.app)

    r_chat = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "मुखेड मुख्य रस्त्यावर मोठा खड्डा पडला आहे", "language": "mr"},
    )
    assert r_chat.status_code == 200, r_chat.text
    d = r_chat.json()
    assert d["ready_for_confirmation"] is True
    assert d["extracted_state"]["taluka"] == "Mukhed"
    assert d["review_card"]["taluka"] == "Mukhed"

    r_intake = client.post(
        "/api/intake",
        headers=citizen_session["headers"],
        json={"text": "Broken water pipe near Main Market in Mukhed", "language": "en"},
    )
    assert r_intake.status_code == 200, r_intake.text
    assert r_intake.json()["broad_location_taluka"] == "Mukhed"

    r_post = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Garbage heap overflowing near Bus Stand in Mukhed",
            "broad_location_locality": "Bus Stand",
        },
    )
    assert r_post.status_code == 201, r_post.text
    assert r_post.json()["broad_location_taluka"] == "Mukhed"


def test_phase4_1_locality_only_complaint_asks_for_taluka_no_nanded_default(db_session, citizen_session, monkeypatch):
    """
    Locality-only complaints must NEVER silently default to Nanded:
    - Chatbot keeps taluka empty, sets ready_for_confirmation=False, includes 'taluka' in missing_fields,
      asks the citizen which taluka it belongs to, and completes once citizen replies with 'Mukhed'.
    - /api/intake returns broad_location_taluka=None and asks for Taluka in missing_details.
    - POST /api/grievances without taluka stores 'Unspecified' + HUMAN_REVIEW_REQUIRED (never 'Nanded').
    """
    monkeypatch.setattr(main.intake_agent, "client", None)
    monkeypatch.setattr(chatbot_routes.chatbot_agent, "client", None)

    client = TestClient(main.app)

    # Marathi locality-only complaint
    r_mr = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "स्टेशन रोडवर मोठा खड्डा पडला आहे", "language": "mr"},
    )
    assert r_mr.status_code == 200, r_mr.text
    d_mr = r_mr.json()
    assert d_mr["ready_for_confirmation"] is False
    assert d_mr["review_card"] is None
    assert "taluka" in d_mr["missing_fields"]
    assert not d_mr["extracted_state"].get("taluka")
    assert "कोणत्या तालुक्यात" in d_mr["reply_text"] or "तालुका" in d_mr["reply_text"]

    # English locality-only complaint -> Turn 1 asks taluka -> Turn 2 provides 'Mukhed'
    r_en1 = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "Large pothole on Station Road causing traffic hazard", "language": "en"},
    )
    assert r_en1.status_code == 200, r_en1.text
    d_en1 = r_en1.json()
    assert d_en1["ready_for_confirmation"] is False
    assert "taluka" in d_en1["missing_fields"]
    assert not d_en1["extracted_state"].get("taluka")
    assert "taluka" in d_en1["reply_text"].lower()

    r_en2 = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"session_id": d_en1["session_id"], "message": "Mukhed", "language": "en"},
    )
    assert r_en2.status_code == 200, r_en2.text
    d_en2 = r_en2.json()
    assert d_en2["ready_for_confirmation"] is True
    assert d_en2["review_card"]["taluka"] == "Mukhed"

    # /api/intake on locality-only text
    r_intake = client.post(
        "/api/intake",
        headers=citizen_session["headers"],
        json={"text": "Large pothole on Station Road", "language": "en"},
    )
    assert r_intake.status_code == 200, r_intake.text
    in_json = r_intake.json()
    assert in_json["broad_location_taluka"] is None
    assert any("taluka" in item.lower() for item in in_json["missing_details"])

    # Server POST /api/grievances on locality-only complaint (no taluka anywhere)
    r_srv = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Open sewage drain overflowing at Shivaji Nagar",
            "broad_location_locality": "Shivaji Nagar",
        },
    )
    assert r_srv.status_code == 201, r_srv.text
    srv = r_srv.json()
    assert srv["broad_location_taluka"] != "Nanded"
    assert srv["broad_location_taluka"] == "Unspecified"
    assert srv["policy_gate_status"] == "HUMAN_REVIEW_REQUIRED"
    assert srv["status"] == "Pending Review"
    assert "taluka" in (srv["policy_gate_reason"] or "").lower()


def test_phase4_2_language_detection_40_messages(db_session, citizen_session, monkeypatch):
    """
    Task 4.2: Romanized Marathi & Hindi language detection (CM-04 case) and
    40-message evaluation across Devanagari, Romanized, English, and Code-Mixed.
    """
    from agents.incident_extractor import detect_language

    eval_dataset = [
        # --- 10 Devanagari (5 mr, 5 hi) ---
        ("devanagari", "नांदेड स्टेशन रोडवर मोठा खड्डा पडला आहे.", "mr"),
        ("devanagari", "आमच्या भागात गेल्या तीन दिवसांपासून पाणी येत नाही.", "mr"),
        ("devanagari", "मुखेड बाजारपेठेत कचरा साचला असून दुर्गंधी येत आहे.", "mr"),
        ("devanagari", "सरकारी दवाखान्यासमोर पथदिवे बंद आहेत.", "mr"),
        ("devanagari", "तलाठी कार्यालयात कामासाठी लाच मागितली आहे.", "mr"),
        ("devanagari", "नांदेड़ स्टेशन रोड पर बड़ा गड्ढा हो गया है।", "hi"),
        ("devanagari", "हमारे मोहल्ले में तीन दिनों से पानी नहीं आ रहा है।", "hi"),
        ("devanagari", "सरकारी अस्पताल के सामने बिजली का खंभा टूट गया है।", "hi"),
        ("devanagari", "बस स्टैंड के पास कचरा पड़ा है और बदबू आ रही है।", "hi"),
        ("devanagari", "कार्यालय में प्रमाण पत्र के लिए रिश्वत मांगी गई।", "hi"),

        # --- 10 Romanized (5 mr, 5 hi) ---
        ("romanized", "Amchya gallit 4 divas pasun paani yet nahi aahe.", "mr"),
        ("romanized", "Rastyavar khup motha khadda padla ahe krupaya lavkar durusti kara.", "mr"),
        ("romanized", "Mukhed davakhanajaval kachra sachla ahe ani durgandhi yetey.", "mr"),
        ("romanized", "Ratriche pathdive band aahet mhanun apghat hotoy.", "mr"),
        ("romanized", "Talathi office madhe kamasathi laach magitli ahe.", "mr"),
        ("romanized", "Hamare mohalle mein teen din se paani nahi aa raha hai.", "hi"),
        ("romanized", "Sadak par bahut bada gaddha ho gaya hai kripaya theek karo.", "hi"),
        ("romanized", "Bijli ka khamba toot gaya hai aur taar neeche gir gaya hai.", "hi"),
        ("romanized", "Bas stand ke paas kachra pada hai aur bahut badbu aa rahi hai.", "hi"),
        ("romanized", "Ration shop wala anaj dene ke liye rishwat maang raha hai.", "hi"),

        # --- 10 English ---
        ("english", "Large pothole on Station Road in Nanded causing traffic jam.", "en"),
        ("english", "Water supply pipeline has been leaking near Main Market in Mukhed.", "en"),
        ("english", "Streetlights are not working in Shivaji Nagar for five nights.", "en"),
        ("english", "Garbage collection van did not arrive in Taroda this week.", "en"),
        ("english", "Exposed live electrical wire hanging near the primary school gate.", "en"),
        ("english", "Overflowing sewage drain beside Degloor Bus Stand needs cleaning.", "en"),
        ("english", "Delay in issuing income certificate at the Tehsil office in Bhokar.", "en"),
        ("english", "Stray dogs near the government hospital entrance pose safety risk.", "en"),
        ("english", "Canal water supply is blocked near Kandhar agriculture farms.", "en"),
        ("english", "Bridge railing is broken on the main highway after heavy rain.", "en"),

        # --- 10 Code-Mixed (CM-04 style: 5 mr-en, 5 hi-en) ---
        ("mixed", "CM-04: Station Road var khup motha khadda aahe please repair kara.", "mr"),
        ("mixed", "Amchya area madhe garbage collection regular hot nahi aahe.", "mr"),
        ("mixed", "Hospital javal water pipeline futli ahe urgent action ghya.", "mr"),
        ("mixed", "School samor streetlight band ahe night time safety issue hotoy.", "mr"),
        ("mixed", "Municipal office madhe officer ne file clear karayla paise magitli ahe.", "mr"),
        ("mixed", "Main market ke paas streetlight band hai, please fix it urgently.", "hi"),
        ("mixed", "Railway station road par heavy pothole hai accident ho raha hai.", "hi"),
        ("mixed", "Hamare ward mein drinking water problem bahut serious hai.", "hi"),
        ("mixed", "Govt hospital gate ke saamne drainage block ho gaya hai clean karo.", "hi"),
        ("mixed", "Local office mein clerk ne certificate ke liye bribe maangi hai.", "hi"),
    ]

    assert len(eval_dataset) == 40
    by_bucket = {}
    misses = []
    correct = 0

    for bucket, text, expected in eval_dataset:
        pred = detect_language(text)
        by_bucket.setdefault(bucket, [0, 0])
        by_bucket[bucket][1] += 1
        if pred == expected:
            correct += 1
            by_bucket[bucket][0] += 1
        else:
            misses.append((bucket, expected, pred, text))

    print(f"\n[LANG EVAL] Overall: {correct}/{len(eval_dataset)} ({100.0 * correct / len(eval_dataset):.1f}%)")
    for b, (ok, tot) in by_bucket.items():
        print(f"  - {b:<11}: {ok}/{tot} ({100.0 * ok / tot:.1f}%)")
    if misses:
        print(f"  - Misses: {misses}")

    assert correct >= 38, f"Language accuracy too low: {correct}/40, misses={misses}"

    # Verify Romanized CM-04 flow through /api/intake (with Gemini offline)
    monkeypatch.setattr(main.intake_agent, "client", None)
    client = TestClient(main.app)
    r_cm04 = client.post(
        "/api/intake",
        headers=citizen_session["headers"],
        json={"text": "Station Road var Nanded madhe khup motha khadda aahe please repair kara", "language": "auto"},
    )
    assert r_cm04.status_code == 200, r_cm04.text
    assert r_cm04.json()["detected_language"] == "mr"


def test_phase4_3_category_accuracy_60_complaints(db_session, monkeypatch):
    """
    Task 4.3: Measure category accuracy on 60 fresh multilingual complaints across categories.
    Reports overall accuracy, per-category accuracy, and every wrong prediction.
    """
    from collections import defaultdict
    monkeypatch.setattr(main.intake_agent, "client", None)

    cases = [
        # C001 (3)
        ("Deep potholes on Station Road in Nanded damaging vehicles.", "C001"),
        ("मुखेड मुख्य रस्त्यावर मोठे खड्डे पडले आहेत.", "C001"),
        ("Bhokar highway par sadak toot gayi hai aur bade gaddhe hain.", "C001"),
        # C002 (2)
        ("Broken footpath tiles near Market Road in Nanded making walking unsafe.", "C002"),
        ("Sidewalk near civil hospital is damaged and encroached.", "C002"),
        # C003 (3)
        ("Main water supply pipeline is leaking heavily in Mukhed.", "C003"),
        ("वजीराबाद येथे पिण्याच्या पाण्याची पाईपलाईन फुटली आहे.", "C003"),
        ("Degloor mein pani ki pipeline se lagatar leakage ho raha hai.", "C003"),
        # C004 (2)
        ("Irregular water supply in Shivaji Nagar Nanded, no tap water for 4 days.", "C004"),
        ("आमच्या भागात आठवड्यातून फक्त दोन दिवस अनियमित पाणीपुरवठा होत आहे.", "C004"),
        # C005 (2)
        ("Foul-smelling muddy drinking water coming from taps in Biloli.", "C005"),
        ("Water quality concern: contaminated yellow water supplied in Loha.", "C005"),
        # C006 (2)
        ("Garbage collection van missed our ward for five consecutive days in Nanded.", "C006"),
        ("घरोघरचा कचरा गाडी सहा दिवसांपासून कचरा उचलायला आली नाही.", "C006"),
        # C007 (2)
        ("Huge open garbage dump piled up near Degloor Bus Stand.", "C007"),
        ("कंधार बाजारपेठेत उघड्यावर कचऱ्याचा ढीग साचला आहे.", "C007"),
        # C008 (3)
        ("Blocked drainage line causing dirty sewage overflow in Taroda Nanded.", "C008"),
        ("पावसाचे सांडपाणी तुंबलेल्या गटारीतून रस्त्यावर वाहत आहे.", "C008"),
        ("Naali jaam hone se sadak par ganda paani bhar gaya hai.", "C008"),
        # C009 (3)
        ("Streetlights have not been working in Vishnupuri Nanded for two weeks.", "C009"),
        ("मुखेड रस्त्यावरील पथदिवे बंद असल्याने रात्री अंधार असतो.", "C009"),
        ("Ward 4 mein street light kharab hai aur raat ko andhera rehta hai.", "C009"),
        # C010 (2)
        ("Exposed live electric wire hanging dangerously near Bhokar chowk.", "C010"),
        ("ट्रान्सफॉर्मरजवळ उघडी विजेची तार लटकत असून धोका आहे.", "C010"),
        # C011 (2)
        ("Doctor absent and medicine stock empty at Primary Health Centre Kinwat.", "C011"),
        ("सरकारी आरोग्य केंद्रात उपचार व औषधे वेळेवर मिळत नाहीत.", "C011"),
        # C012 (2)
        ("Unsafe public sanitation condition and dirty public toilet at Nanded depot.", "C012"),
        ("सार्वजनिक स्वच्छतागृहात प्रचंड अस्वच्छता व संसर्गाचा धोका आहे.", "C012"),
        # C013 (2)
        ("Caste and income certificate application delayed for 3 weeks at Hadgaon tehsil.", "C013"),
        ("तहसील कार्यालयात उत्पन्नाचा दाखला मिळण्यास अनावश्यक विलंब होत आहे.", "C013"),
        # C014 (2)
        ("7/12 land record mutation entry correction pending at Kandhar talathi office.", "C014"),
        ("सातबारा उताऱ्यावर जमीन नोंदणी दुरुस्ती प्रलंबित आहे.", "C014"),
        # C015 (2)
        ("Gram panchayat office in Mudkhed village not providing birth certificate.", "C015"),
        ("ग्रामपंचायतीकडून गावातील नियमित नागरी सेवा मिळत नाहीत.", "C015"),
        # C016 (2)
        ("Broken benches and overgrown weeds in the Nanded municipal public park.", "C016"),
        ("सार्वजनिक उद्यानाची देखभाल नसल्याने खेळणी तुटली आहेत.", "C016"),
        # C017 (2)
        ("Evening harassment and stalking near women hostel in Nanded.", "C017"),
        ("महिलांच्या सुरक्षिततेसाठी बस स्थानकाजवळ त्वरित गस्त वाढवावी.", "C017"),
        # C018 (2)
        ("Harassment and safety threat to school children near Biloli primary school.", "C018"),
        ("शाळकरी मुलांच्या सुरक्षेबाबत गंभीर तक्रार आहे, त्वरित बाल संरक्षण मदत हवी.", "C018"),
        # C019 (2)
        ("Old-age pension and social welfare scheme benefit delayed for four months.", "C019"),
        ("वृद्धापकाळ निवृत्तीवेतन योजनेचा अर्ज अद्याप मंजूर झालेला नाही.", "C019"),
        # C020 (2)
        ("Government school roof leaking and benches broken in Ardhapur.", "C020"),
        ("सरकारी जिल्हा परिषद शाळेची इमारत व वर्गखोली दुरुस्तीची गरज आहे.", "C020"),
        # C021 (2)
        ("Bus stop shelter damaged and public bus service irregular at Naigaon.", "C021"),
        ("बस थांब्याचे छत तुटले असून प्रवाशांना उन्हात उभे राहावे लागते.", "C021"),
        # C022 (2)
        ("Crop advisory and subsidized seeds distribution delayed at Umri krishi kendra.", "C022"),
        ("शेतकऱ्यांना खते व बियाणे कृषी सेवा केंद्रात वेळेवर मिळत नाहीत.", "C022"),
        # C023 (2)
        ("Irrigation canal gate jammed blocking water to Dharmabad farms.", "C023"),
        ("शेती सिंचनासाठी कालवा दुरुस्त करून पाणी सोडण्यात यावे.", "C023"),
        # C024 (2)
        ("Stray dogs menacing pedestrians and veterinary clinic closed in Mahur.", "C024"),
        ("पशुवैद्यकीय दवाखान्यात डॉक्टरांची अनुपस्थिती व भटक्या कुत्र्यांचा त्रास.", "C024"),
        # C025 (2)
        ("Ration shop dealer refusing grain quota and overcharging in Himayatnagar.", "C025"),
        ("स्वस्त धान्य रेशन दुकानात धान्य कमी दिले जाते व जादा पैसे घेतात.", "C025"),
        # C026 (2)
        ("Local clerk demanding Rs 2000 bribe to clear file in Nanded office.", "C026"),
        ("कर्मचाऱ्याने कामासाठी लाच मागितली आणि तक्रार मागे घेण्याची धमकी दिली.", "C026"),
        # C027 (2)
        ("Severe storm uprooted trees and flooded houses in Kinwat taluka.", "C027"),
        ("वादळी वाऱ्यामुळे घरे व पिकांचे नुकसान झाले असून आपत्ती मदत हवी आहे.", "C027"),
        # C030 (2)
        ("Confidential medical service access denied at Nanded hospital maternity ward.", "C030"),
        ("रुग्णालयातील गोपनीय वैद्यकीय उपचार सेवेत अडथळा आणला जात आहे.", "C030"),
    ]
    assert len(cases) == 60

    per_cat = defaultdict(lambda: [0, 0])
    wrong = []
    correct = 0

    for text, expected in cases:
        res = main.intake_agent.process_intake(text=text, db=db_session)
        pred = res["category_id_suggestion"]
        per_cat[expected][1] += 1
        if pred == expected:
            correct += 1
            per_cat[expected][0] += 1
        else:
            wrong.append((expected, pred, text))

    print(f"\n[CATEGORY EVAL] Overall: {correct}/{len(cases)} ({100.0 * correct / len(cases):.1f}%)")
    for cid in sorted(per_cat.keys()):
        ok, tot = per_cat[cid]
        print(f"  - {cid}: {ok}/{tot} ({100.0 * ok / tot:.1f}%)")
    print(f"[CATEGORY EVAL] Wrong predictions ({len(wrong)}):")
    for exp, prd, txt in wrong:
        print(f"  * exp={exp} pred={prd} | {txt}")

    assert correct >= 50, f"Category accuracy too low: {correct}/60"


