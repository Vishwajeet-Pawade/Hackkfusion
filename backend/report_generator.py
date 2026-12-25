import io
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, KeepTogether
)

from models import LiveGrievance, GrievanceHistory, Department, Category

def generate_weekly_pdf_report(
    db: Session,
    district_name: str = "Nanded District",
    department_id: Optional[str] = None,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#0f172a')
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#475569')
    )
    heading_style = ParagraphStyle(
        'SectionHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor('#1e3a8a'),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#334155')
    )
    table_cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#1e293b')
    )
    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#0f172a')
    )

    # 1. Fetch data
    live_q = db.query(LiveGrievance)
    hist_q = db.query(GrievanceHistory)
    if department_id:
        live_q = live_q.filter(LiveGrievance.department_id == department_id)
        hist_q = hist_q.filter(GrievanceHistory.department_id == department_id)
    live_tickets = live_q.all()
    hist_tickets = hist_q.all()
    all_tickets = list(live_tickets) + list(hist_tickets)

    total_count = len(all_tickets)
    resolved_count = sum(1 for t in all_tickets if t.status in ("Resolved", "Closed", "AUTO_RESOLVED"))
    open_count = total_count - resolved_count
    
    # Calculate average resolution days
    resolution_durations = []
    for t in all_tickets:
        if t.status in ("Resolved", "Closed", "AUTO_RESOLVED") and t.submission_date and t.resolution_date:
            try:
                sub_dt = datetime.strptime(t.submission_date.split('.')[0], "%Y-%m-%d %H:%M:%S")
                res_dt = datetime.strptime(t.resolution_date.split('.')[0], "%Y-%m-%d %H:%M:%S")
                days = (res_dt - sub_dt).total_seconds() / (24 * 3600)
                if days >= 0:
                    resolution_durations.append(days)
            except Exception:
                pass
    avg_resolution_days = round(sum(resolution_durations) / len(resolution_durations), 1) if resolution_durations else 0.0

    # Category counts
    cat_counts = {}
    for t in all_tickets:
        cat = t.category or "General"
        cat_counts[cat] = cat_counts.get(cat, 0) + 1
    sorted_cats = sorted(cat_counts.items(), key=lambda x: x[1], reverse=True)

    # Top problem areas
    area_counts = {}
    for t in all_tickets:
        area = t.broad_location_taluka or t.broad_location_locality or "District Center"
        area_counts[area] = area_counts.get(area, 0) + 1
    top_areas = sorted(area_counts.items(), key=lambda x: x[1], reverse=True)[:5]

    # Department performance
    depts = db.query(Department).all()
    dept_map = {d.department_id: d.department_name for d in depts}
    dept_stats = {}
    for d_id, d_name in dept_map.items():
        dept_stats[d_id] = {"name": d_name, "assigned": 0, "resolved": 0, "breached": 0}

    for t in all_tickets:
        d_id = t.department_id
        if d_id and d_id in dept_stats:
            dept_stats[d_id]["assigned"] += 1
            if t.status in ("Resolved", "Closed", "AUTO_RESOLVED"):
                dept_stats[d_id]["resolved"] += 1
            if getattr(t, "sla_breach_risk", False):
                dept_stats[d_id]["breached"] += 1

    story = []

    # Header Banner
    now_str = datetime.now().strftime("%d %B %Y, %I:%M %p")
    header_data = [
        [
            Paragraph("<b>District Grievance AI · Demo Prototype</b><br/>Nanded District Grievance Cell (Demo - not an official government service)", subtitle_style),
            Paragraph(f"<b>Generated:</b> {now_str}<br/><b>Jurisdiction:</b> {district_name}", subtitle_style)
        ]
    ]
    t_header = Table(header_data, colWidths=[320, 200])
    t_header.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('ALIGN', (1,0), (1,0), 'RIGHT'),
    ]))
    story.append(t_header)
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1e3a8a'), spaceAfter=10))

    # Title
    story.append(Paragraph("Weekly Administrative Grievance Redressal Audit Report", title_style))
    story.append(Paragraph(f"Demo prototype administrative summary · {district_name} (not an official government service)", subtitle_style))
    story.append(Spacer(1, 14))

    # Summary KPI Cards Table
    kpi_data = [
        [
            Paragraph("<b>TOTAL COMPLAINTS</b>", table_cell_bold),
            Paragraph("<b>RESOLVED DOSSIERS</b>", table_cell_bold),
            Paragraph("<b>ACTIVE / OPEN CASES</b>", table_cell_bold),
            Paragraph("<b>AVG REDRESSAL TIME</b>", table_cell_bold)
        ],
        [
            Paragraph(f"<font size=14 color='#0f172a'><b>{total_count}</b></font>", table_cell_style),
            Paragraph(f"<font size=14 color='#059669'><b>{resolved_count}</b></font>", table_cell_style),
            Paragraph(f"<font size=14 color='#b45309'><b>{open_count}</b></font>", table_cell_style),
            Paragraph(f"<font size=14 color='#1d4ed8'><b>{avg_resolution_days} Days</b></font>", table_cell_style)
        ]
    ]
    t_kpi = Table(kpi_data, colWidths=[130, 130, 130, 130])
    t_kpi.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#cbd5e1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_kpi)
    story.append(Spacer(1, 14))

    # Section 1: Breakdown by Category
    story.append(Paragraph("1. Grievance Distribution by Category", heading_style))
    cat_table_data = [
        [Paragraph("<b>Category</b>", table_cell_bold), Paragraph("<b>Recorded Complaints</b>", table_cell_bold), Paragraph("<b>Share of Total</b>", table_cell_bold)]
    ]
    for cat, count in sorted_cats[:6]:
        share = round((count / total_count * 100), 1) if total_count > 0 else 0
        cat_table_data.append([
            Paragraph(cat, table_cell_style),
            Paragraph(str(count), table_cell_style),
            Paragraph(f"{share}%", table_cell_style),
        ])
    t_cat = Table(cat_table_data, colWidths=[260, 130, 130])
    t_cat.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_cat)
    story.append(Spacer(1, 12))

    # Section 2: Top 5 Problem Areas
    story.append(Paragraph("2. Top 5 Civic Incident Hotspot Areas", heading_style))
    area_table_data = [
        [Paragraph("<b>Rank</b>", table_cell_bold), Paragraph("<b>Administrative Area / Taluka</b>", table_cell_bold), Paragraph("<b>Incident Density</b>", table_cell_bold)]
    ]
    for rank, (area, count) in enumerate(top_areas, 1):
        area_table_data.append([
            Paragraph(f"#{rank}", table_cell_bold),
            Paragraph(area, table_cell_style),
            Paragraph(f"{count} complaints registered", table_cell_style),
        ])
    t_area = Table(area_table_data, colWidths=[60, 260, 200])
    t_area.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_area)
    story.append(Spacer(1, 12))

    # Section 3: Department Performance Table
    story.append(Paragraph("3. Department Redressal Velocity & SLA Compliance", heading_style))
    dept_table_data = [
        [
            Paragraph("<b>Department</b>", table_cell_bold),
            Paragraph("<b>Assigned</b>", table_cell_bold),
            Paragraph("<b>Resolved</b>", table_cell_bold),
            Paragraph("<b>SLA Breached</b>", table_cell_bold),
            Paragraph("<b>Resolution Rate</b>", table_cell_bold)
        ]
    ]
    # Filter active departments
    active_depts = [s for s in dept_stats.values() if s["assigned"] > 0]
    sorted_depts = sorted(active_depts, key=lambda x: x["assigned"], reverse=True)[:8]

    for d in sorted_depts:
        rate = round((d["resolved"] / d["assigned"] * 100), 1) if d["assigned"] > 0 else 0
        rate_color = "#059669" if rate >= 70 else "#b45309" if rate >= 50 else "#dc2626"
        dept_table_data.append([
            Paragraph(d["name"], table_cell_style),
            Paragraph(str(d["assigned"]), table_cell_style),
            Paragraph(str(d["resolved"]), table_cell_style),
            Paragraph(str(d["breached"]), table_cell_style),
            Paragraph(f"<font color='{rate_color}'><b>{rate}%</b></font>", table_cell_style),
        ])

    t_dept = Table(dept_table_data, colWidths=[200, 80, 80, 80, 80])
    t_dept.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_dept)
    story.append(Spacer(1, 16))

    # Footer note
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor('#cbd5e1'), spaceAfter=8))
    footer_text = (
        "Confidential Administrative Document · Generated by District Grievance AI Management System.<br/>"
        "Compliant with Right to Services Act 2015. Data is synchronized with SQLite operational datastore and ChromaDB vector precedents."
    )
    story.append(Paragraph(footer_text, ParagraphStyle('Footer', parent=styles['Normal'], fontSize=7.5, leading=10, textColor=colors.HexColor('#94a3b8'), alignment=1)))

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
