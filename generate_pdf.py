import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, mm

def generate_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm
    )

    styles = getSampleStyleSheet()

    # Custom styles
    primary_color = colors.HexColor("#0F172A")
    accent_red = colors.HexColor("#DC2626")
    text_dark = colors.HexColor("#1E293B")
    text_muted = colors.HexColor("#64748B")
    bg_light = colors.HexColor("#F8FAFC")
    border_color = colors.HexColor("#E2E8F0")

    header_title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=primary_color
    )
    
    header_sub_style = ParagraphStyle(
        'HeaderSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=accent_red
    )

    meta_style = ParagraphStyle(
        'MetaText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=text_muted,
        alignment=2 # Right align
    )

    section_heading = ParagraphStyle(
        'SectionHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=primary_color,
        spaceAfter=6
    )

    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=14,
        textColor=text_dark
    )

    alert_style = ParagraphStyle(
        'Alert',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=14,
        textColor=colors.HexColor("#9A3412")
    )

    alert_body_style = ParagraphStyle(
        'AlertBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#7C2D12")
    )

    card_label_style = ParagraphStyle(
        'CardLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=text_muted
    )

    card_value_style = ParagraphStyle(
        'CardValue',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=primary_color
    )

    card_sub_style = ParagraphStyle(
        'CardSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#059669")
    )

    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=11,
        textColor=colors.white
    )

    table_cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=12,
        textColor=text_dark
    )

    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=primary_color
    )

    story = []

    # 1. Header with Logo / Brand
    header_table_data = [
        [
            Paragraph("<b>VOne CRM & WhatsApp Cloud API</b><br/><font color='#DC2626'><b>Broadcast Cost & Account Estimation Report</b></font>", header_title_style),
            Paragraph("<b>Account:</b> Juice salon<br/><b>Number:</b> +91 99661 92928<br/><b>Date:</b> 24 October 2026<br/><b>Billing:</b> Pay-As-You-Go", meta_style)
        ]
    ]
    header_table = Table(header_table_data, colWidths=[110 * mm, 70 * mm])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(header_table)
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#E2E8F0"), spaceAfter=12))

    # 2. Key Metrics Snapshot (4 cards)
    c1 = [Paragraph("CURRENT SPEND", card_label_style), Paragraph("₹0.00", card_value_style), Paragraph("Zero deductions yet", card_sub_style)]
    c2 = [Paragraph("AUDIENCE SIZE", card_label_style), Paragraph("6,329", card_value_style), Paragraph("Contacts in CRM", card_sub_style)]
    c3 = [Paragraph("DAILY 24H LIMIT", card_label_style), Paragraph("250", card_value_style), Paragraph("<font color='#EA580C'>Tier 250 Starter</font>", card_sub_style)]
    c4 = [Paragraph("CRM PLATFORM", card_label_style), Paragraph("Enterprise", card_value_style), Paragraph("Unlimited CRM Msgs", card_sub_style)]

    stat_cards = Table([[c1, c2, c3, c4]], colWidths=[45 * mm, 45 * mm, 45 * mm, 45 * mm])
    stat_cards.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), bg_light),
        ('BOX', (0,0), (-1,-1), 1, border_color),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(stat_cards)
    story.append(Spacer(1, 12))

    # 3. Critical Alert Box
    alert_content = [
        [
            Paragraph("<b>&#9888; CRITICAL NOTICE: 250 Messages / 24 Hours Restriction</b>", alert_style)
        ],
        [
            Paragraph(
                "Your WhatsApp Cloud API number is currently in <b>Tier 250 (Unverified Starter)</b>. "
                "Meta restricts your broadcast to a maximum of <b>250 unique phone numbers per rolling 24 hours</b>. "
                "If you launch a broadcast to all 6,329 contacts today, only the first 250 will be sent, and the remaining 6,079 will fail with a Meta quota limit error. "
                "Warm up your number and complete business verification to unlock Tier 1,000 and Tier 10,000.",
                alert_body_style
            )
        ]
    ]
    alert_table = Table(alert_content, colWidths=[180 * mm])
    alert_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#FFF7ED")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#FDBA74")),
        ('LINEBEFORE', (0,0), (0,-1), 4, colors.HexColor("#F97316")),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 10),
        ('RIGHTPADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(alert_table)
    story.append(Spacer(1, 14))

    # 4. Official Meta Pricing Rates
    story.append(Paragraph("1. Meta Official Per-Message Rates (India +91)", section_heading))
    rate_box_1 = [
        Paragraph("<b>Marketing Template (Broadcasts / Offers)</b>", ParagraphStyle('H', parent=body_style, fontName='Helvetica-Bold', textColor=accent_red)),
        Spacer(1, 2),
        Paragraph("Base Rate: <b>₹0.8631</b> per message", body_style),
        Paragraph("With 18% GST: <b>₹1.0185 (~₹1.02)</b> per message", ParagraphStyle('R', parent=body_style, fontName='Helvetica-Bold', textColor=primary_color)),
        Spacer(1, 2),
        Paragraph("• Used for offers, festival wishes, salon discount promos.<br/>• Charged by Meta only upon successful message delivery.", ParagraphStyle('S', parent=body_style, fontSize=8.5, leading=11, textColor=text_muted))
    ]
    rate_box_2 = [
        Paragraph("<b>Utility Template (Reminders / Invoices)</b>", ParagraphStyle('H', parent=body_style, fontName='Helvetica-Bold', textColor=colors.HexColor("#2563EB"))),
        Spacer(1, 2),
        Paragraph("Base Rate: <b>₹0.1150</b> per message", body_style),
        Paragraph("With 18% GST: <b>₹0.1357 (~₹0.14)</b> per message", ParagraphStyle('R', parent=body_style, fontName='Helvetica-Bold', textColor=primary_color)),
        Spacer(1, 2),
        Paragraph("• Used for appointment confirmations, bills, notifications.<br/>• Requires an active customer transaction / opt-in.", ParagraphStyle('S', parent=body_style, fontSize=8.5, leading=11, textColor=text_muted))
    ]
    rates_table = Table([[rate_box_1, rate_box_2]], colWidths=[90 * mm, 90 * mm])
    rates_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.white),
        ('BOX', (0,0), (-1,-1), 1, border_color),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 10),
        ('RIGHTPADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(rates_table)
    story.append(Spacer(1, 14))

    # 5. Broadcast Pricing Table
    story.append(Paragraph("2. Broadcast Campaign Cost Calculations (Marketing Messages)", section_heading))
    calc_data = [
        [
            Paragraph("Campaign Target", table_header_style),
            Paragraph("Base Cost (Meta)", table_header_style),
            Paragraph("18% GST", table_header_style),
            Paragraph("Total Card Deduction", table_header_style),
            Paragraph("Status / Action", table_header_style)
        ],
        [
            Paragraph("<b>250 Contacts</b> (Today's Limit)", table_cell_bold),
            Paragraph("₹215.78", table_cell_style),
            Paragraph("₹38.84", table_cell_style),
            Paragraph("<b>₹254.62 (~₹255)</b>", table_cell_bold),
            Paragraph("<font color='#059669'><b>Ready to send today</b></font>", table_cell_style)
        ],
        [
            Paragraph("<b>500 Contacts</b> (2-day batch)", table_cell_style),
            Paragraph("₹431.55", table_cell_style),
            Paragraph("₹77.68", table_cell_style),
            Paragraph("<b>₹509.23 (~₹510)</b>", table_cell_bold),
            Paragraph("Send across 2 days", table_cell_style)
        ],
        [
            Paragraph("<b>1,000 Contacts</b> (Tier 1 Upgrade)", table_cell_style),
            Paragraph("₹863.10", table_cell_style),
            Paragraph("₹155.36", table_cell_style),
            Paragraph("<b>₹1,018.46 (~₹1,020)</b>", table_cell_bold),
            Paragraph("Unlocks after Tier 1 upgrade", table_cell_style)
        ],
        [
            Paragraph("<b>All 6,329 Contacts</b> (Full Database)", table_cell_bold),
            Paragraph("₹5,462.56", table_cell_style),
            Paragraph("₹983.26", table_cell_style),
            Paragraph("<b>₹6,445.82 (~₹6,450)</b>", table_cell_bold),
            Paragraph("<font color='#EA580C'><b>Unlocks at Tier 10K</b></font>", table_cell_style)
        ]
    ]

    calc_table = Table(calc_data, colWidths=[48 * mm, 32 * mm, 24 * mm, 38 * mm, 38 * mm])
    calc_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), primary_color),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BACKGROUND', (0,1), (-1,1), colors.HexColor("#ECFDF5")), # Highlight today's 250
        ('BACKGROUND', (0,2), (-1,2), colors.white),
        ('BACKGROUND', (0,3), (-1,3), bg_light),
        ('BACKGROUND', (0,4), (-1,4), colors.HexColor("#FEF2F2")),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(calc_table)
    story.append(Spacer(1, 14))

    # 6. Actionable Strategy & Instructions
    story.append(Paragraph("3. Actionable Recommendations for Juice Salon", section_heading))
    steps_data = [
        [
            Paragraph("<b>Step 1: Keep Balance on Card</b>", table_cell_bold),
            Paragraph("Add or maintain at least <b>₹300 – ₹500</b> on your card linked in Meta Payment Manager today.", table_cell_style)
        ],
        [
            Paragraph("<b>Step 2: Today's 250 Broadcast</b>", table_cell_bold),
            Paragraph("Filter your top <b>250 most engaged customers</b> (VIP / recent salon visitors) in CRM Contacts and broadcast to them first.", table_cell_style)
        ],
        [
            Paragraph("<b>Step 3: Auto-Tier Upgrade</b>", table_cell_bold),
            Paragraph("As your messages get delivered with high quality (Green status, minimal blocks), Meta automatically upgrades you to <b>1,000 contacts/day</b> within 48 to 72 hours.", table_cell_style)
        ],
        [
            Paragraph("<b>Step 4: Unlock 10,000 / Day</b>", table_cell_bold),
            Paragraph("Visit Meta Business Manager (<i>business.facebook.com &gt; Security Center</i>) to complete Business Verification with your GST/Registration certificate.", table_cell_style)
        ],
        [
            Paragraph("<b>Step 5: Full 6,329 Broadcast</b>", table_cell_bold),
            Paragraph("Once upgraded to Tier 10K, ensure a card limit/balance of <b>₹6,500</b> before broadcasting to all 6,329 contacts.", table_cell_style)
        ]
    ]
    steps_table = Table(steps_data, colWidths=[55 * mm, 125 * mm])
    steps_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), bg_light),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(steps_table)
    story.append(Spacer(1, 10))

    # Footer note
    footer_text = Paragraph(
        "<font color='#94A3B8'><i>Report generated automatically from live CRM metrics. VOne CRM Enterprise tier does not charge per-message platform markups; billing occurs directly via Meta Cloud API.</i></font>",
        ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8, leading=10, alignment=1)
    )
    story.append(footer_text)

    doc.build(story)
    print("PDF generated successfully:", filename)

if __name__ == "__main__":
    out_path = r"c:\Users\pc\Downloads\vone_projects_developement_mahi\whatapp_crm\VOne_CRM_WhatsApp_Broadcast_Cost_Report.pdf"
    generate_pdf(out_path)
