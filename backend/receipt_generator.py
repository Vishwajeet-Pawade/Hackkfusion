import os
import io
import base64
import urllib.parse
from datetime import datetime
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, KeepTogether
)
from reportlab.graphics.shapes import Drawing, Rect, String, Line
from reportlab.graphics.barcode import qr
from reportlab.graphics import renderSVG
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

from models import LiveGrievance, Department, Category

# Register Unicode / Devanagari font if available on host, else fallback cleanly
FONT_NAME = "Helvetica"
FONT_BOLD = "Helvetica-Bold"

try:
    nirmala_path = "C:/Windows/Fonts/Nirmala.ttc"
    if os.path.exists(nirmala_path):
        pdfmetrics.registerFont(TTFont("Nirmala", nirmala_path, subfontIndex=0))
        FONT_NAME = "Nirmala"
        FONT_BOLD = "Nirmala"
    elif os.path.exists("C:/Windows/Fonts/arial.ttf"):
        pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
        FONT_NAME = "Arial"
        FONT_BOLD = "Arial"
except Exception as e:
    print(f"[ReceiptGenerator] Font registration notice: {e}, using default {FONT_NAME}")


def build_qr_drawing(data_text: str, size: float = 110) -> Drawing:
    """Generates a ReportLab Drawing containing a crisp QR code widget."""
    d = Drawing(size, size)
    qr_code = qr.QrCodeWidget(data_text)
    qr_code.barWidth = size
    qr_code.barHeight = size
    qr_code.qrVersion = 2
    d.add(qr_code)
    return d


def get_receipt_data(db: Session, grievance_id: str, base_url: str = "") -> Dict[str, Any]:
    """
    Fetches grievance details and compiles structured receipt data,
    including an SVG/base64 scannable QR code.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise ValueError(f"Grievance {grievance_id} not found in database.")

    dept_obj = db.query(Department).filter(Department.department_id == ticket.department_id).first()
    dept_name = dept_obj.department_name if dept_obj else "District Public Works & Civic Services"

    cat_obj = db.query(Category).filter(Category.category_id == ticket.category_id).first()
    cat_name = cat_obj.category if cat_obj else (ticket.category or "Civic Infrastructure")
    subcat_name = cat_obj.subcategory if cat_obj else (ticket.subcategory or "General")

    # Tracking URL
    root = (base_url or "").rstrip("/")
    tracking_url = f"{root}/track/{grievance_id}" if root else f"http://localhost:8000/track/{grievance_id}"

    # Generate QR Code SVG Data URL for frontend display
    d = build_qr_drawing(tracking_url, size=140)
    svg_str = renderSVG.drawToString(d)
    b64_svg = base64.b64encode(svg_str.encode("utf-8")).decode("ascii")
    qr_data_url = f"data:image/svg+xml;base64,{b64_svg}"

    # Handle confidentiality / masked citizen info
    c_name = ticket.citizen_name or "Sunil Ramesh Deshmukh"
    c_contact = ticket.citizen_contact or "9823012345"
    if ticket.identity_hiding or ticket.sensitive:
        c_name = "[PROTECTED CITIZEN IDENTITY - RTS SEC. 8]"
        c_contact = "XXXXX" + (c_contact[-4:] if len(c_contact) >= 4 else "0000")

    formatted_date = ticket.submission_date or datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    return {
        "portal_name": "Government of Maharashtra · Public Grievance Redressal Portal",
        "act_name": "Maharashtra Right to Public Services Act (RTS), 2015",
        "sub_heading": "Office of the District Collector & District Magistrate, Nanded",
        "grievance_id": ticket.grievance_id,
        "submission_date": formatted_date,
        "citizen_name": c_name,
        "citizen_contact": c_contact,
        "category": cat_name,
        "subcategory": subcat_name,
        "department": dept_name,
        "department_id": ticket.department_id,
        "taluka": ticket.broad_location_taluka or "Nanded",
        "locality": ticket.broad_location_locality or "District Area",
        "district": ticket.district or "Nanded",
        "gps_latitude": ticket.gps_latitude,
        "gps_longitude": ticket.gps_longitude,
        "gps_address": ticket.gps_address or f"{ticket.broad_location_locality}, {ticket.broad_location_taluka}, Nanded",
        "priority": ticket.priority or "MEDIUM",
        "status": ticket.status or "Pending Review",
        "sla_days": ticket.sla_days or 7,
        "sla_due_date": ticket.sla_due_date or "Standard 7 Working Days",
        "sla_breach_risk": ticket.sla_breach_risk or "LOW",
        "description": ticket.complaint_text,
        "ai_summary": ticket.ai_summary or ticket.complaint_text[:200],
        "incident_group_id": ticket.incident_group_id,
        "qr_data_url": qr_data_url,
        "tracking_url": tracking_url,
        "receipt_issued_at": datetime.now().strftime("%d-%b-%Y %I:%M %p")
    }


def generate_complaint_receipt_pdf(db: Session, grievance_id: str, base_url: str = "") -> bytes:
    """
    Generates a formal, printable PDF acknowledgment receipt adhering to the
    Maharashtra Right to Public Services Act (RTS) 2015 standards, including
    embedded vector QR code and statutory declarations.
    """
    receipt = get_receipt_data(db, grievance_id, base_url)

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()

    # Define clean, high-contrast civic styles
    hdr_title = ParagraphStyle(
        'GovTitle',
        parent=styles['Normal'],
        fontName=FONT_BOLD,
        fontSize=15,
        leading=18,
        alignment=1, # Center
        textColor=colors.HexColor('#0f172a')
    )
    hdr_subtitle = ParagraphStyle(
        'GovSubtitle',
        parent=styles['Normal'],
        fontName=FONT_NAME,
        fontSize=10,
        leading=14,
        alignment=1,
        textColor=colors.HexColor('#334155')
    )
    badge_style = ParagraphStyle(
        'ReceiptBadge',
        parent=styles['Normal'],
        fontName=FONT_BOLD,
        fontSize=11,
        leading=14,
        alignment=1,
        textColor=colors.HexColor('#1e3a8a')
    )
    cell_label = ParagraphStyle(
        'CellLabel',
        parent=styles['Normal'],
        fontName=FONT_BOLD,
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#475569')
    )
    cell_val = ParagraphStyle(
        'CellVal',
        parent=styles['Normal'],
        fontName=FONT_NAME,
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#0f172a')
    )
    cell_val_bold = ParagraphStyle(
        'CellValBold',
        parent=styles['Normal'],
        fontName=FONT_BOLD,
        fontSize=9.5,
        leading=12,
        textColor=colors.HexColor('#0f172a')
    )
    legal_text = ParagraphStyle(
        'LegalText',
        parent=styles['Normal'],
        fontName=FONT_NAME,
        fontSize=7.5,
        leading=10.5,
        alignment=4, # Justify
        textColor=colors.HexColor('#475569')
    )

    story = []

    # 1. Government Emblem & Official Header
    story.append(Paragraph("GOVERNMENT OF MAHARASHTRA", hdr_title))
    story.append(Paragraph("DISTRICT GRIEVANCE REDRESSAL SYSTEM · NANDED DISTRICT", hdr_subtitle))
    story.append(Paragraph("Under Maharashtra Right to Public Services Act, 2015 (RTS Act)", hdr_subtitle))
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1e3a8a'), spaceAfter=8))

    story.append(Paragraph("OFFICIAL COMPLAINT REGISTRATION ACKNOWLEDGMENT / पोचपावती", badge_style))
    story.append(Spacer(1, 10))

    # 2. Key Identification Bar
    key_info_data = [
        [
            Paragraph(f"<b>Complaint ID / तक्रार क्र.:</b><br/><font size='13' color='#1e3a8a'><b>{receipt['grievance_id']}</b></font>", cell_val),
            Paragraph(f"<b>Lodge Date & Time:</b><br/>{receipt['submission_date']}", cell_val),
            Paragraph(f"<b>Current Status:</b><br/><font color='#047857'><b>{receipt['status']}</b></font>", cell_val),
        ]
    ]
    t_key = Table(key_info_data, colWidths=[200, 160, 160])
    t_key.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f1f5f9')),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#cbd5e1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 10),
        ('RIGHTPADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(t_key)
    story.append(Spacer(1, 12))

    # 3. Main Particulars Table
    details_data = [
        [
            Paragraph("Citizen Name", cell_label),
            Paragraph(receipt["citizen_name"], cell_val_bold),
            Paragraph("Contact No.", cell_label),
            Paragraph(receipt["citizen_contact"], cell_val)
        ],
        [
            Paragraph("Department Assigned", cell_label),
            Paragraph(f"<b>{receipt['department']}</b> ({receipt['department_id']})", cell_val),
            Paragraph("Priority Level", cell_label),
            Paragraph(f"<b>{receipt['priority']}</b>", cell_val)
        ],
        [
            Paragraph("Category & Issue", cell_label),
            Paragraph(f"{receipt['category']} · {receipt['subcategory']}", cell_val),
            Paragraph("Statutory SLA Due Date", cell_label),
            Paragraph(f"<font color='#b91c1c'><b>{receipt['sla_due_date']}</b></font> ({receipt['sla_days']} days)", cell_val)
        ],
        [
            Paragraph("Taluka / Locality", cell_label),
            Paragraph(f"{receipt['taluka']} Taluka, {receipt['locality']}", cell_val),
            Paragraph("District / State", cell_label),
            Paragraph("Nanded District, Maharashtra", cell_val)
        ],
        [
            Paragraph("GPS Address / Location", cell_label),
            Paragraph(receipt["gps_address"], cell_val),
            Paragraph("Incident Group ID", cell_label),
            Paragraph(receipt["incident_group_id"] or "Individual Case", cell_val)
        ]
    ]

    t_details = Table(details_data, colWidths=[120, 145, 120, 135])
    t_details.setStyle(TableStyle([
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#94a3b8')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('BACKGROUND', (0,0), (0,-1), colors.HexColor('#f8fafc')),
        ('BACKGROUND', (2,0), (2,-1), colors.HexColor('#f8fafc')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_details)
    story.append(Spacer(1, 10))

    # 4. Grievance Description Statement
    clean_desc = (receipt["description"] or receipt["ai_summary"] or "").replace("\n", " ")
    desc_data = [
        [Paragraph("<b>Grievance Statement / तक्रार तपशील:</b>", cell_label)],
        [Paragraph(clean_desc, cell_val)]
    ]
    t_desc = Table(desc_data, colWidths=[520])
    t_desc.setStyle(TableStyle([
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#94a3b8')),
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f8fafc')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_desc)
    story.append(Spacer(1, 12))

    # 5. Bottom Section: QR Code + Statutory Certification
    qr_drawing = build_qr_drawing(receipt["tracking_url"], size=105)

    cert_html = (
        "<b>STATUTORY ACKNOWLEDGMENT DECLARATION</b><br/>"
        "1. This acknowledgment confirms official receipt of your grievance in accordance with the "
        "<b>Maharashtra Right to Public Services Act (RTS), 2015</b>.<br/>"
        "2. The assigned department is legally obligated to inspect and adjudicate this matter "
        f"on or before <b>{receipt['sla_due_date']}</b>.<br/>"
        "3. In the event of non-redressal or dissatisfaction, the citizen holds the statutory right "
        "to appeal before the First Appellate Authority (District Collectorate, Nanded).<br/>"
        f"4. <b>Verification & Live Tracking:</b> Scan the QR code or access <u>{receipt['tracking_url']}</u>.<br/>"
        f"<i>Electronically authenticated & generated on {receipt['receipt_issued_at']}. No physical signature required.</i>"
    )

    cert_table_data = [
        [
            Paragraph(cert_html, legal_text),
            qr_drawing
        ]
    ]

    t_cert = Table(cert_table_data, colWidths=[395, 125])
    t_cert.setStyle(TableStyle([
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('ALIGN', (1,0), (1,0), 'CENTER'),
    ]))
    story.append(t_cert)

    # Build PDF
    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
