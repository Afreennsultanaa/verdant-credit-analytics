"""
Beginner-friendly PDF assessment report generator using ReportLab.
Produces clean, human-readable financial assessment reports for Student,
Personal & Consumer, and Business & Commercial loan evaluations.
"""

from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


FOREST_DARK = colors.HexColor("#0D261C")
FOREST_ACCENT = colors.HexColor("#1B4D3E")
SAGE_BG = colors.HexColor("#EEF4F0")
BORDER_GRAY = colors.HexColor("#CBD5D0")
TEXT_DARK = colors.HexColor("#18201C")
TEXT_MUTED = colors.HexColor("#4B5952")


def _fmt_money(val) -> str:
    try:
        return f"${float(val):,.2f}"
    except Exception:
        return str(val)


def _compute_monthly_emi(principal: float, annual_rate_pct: float, term_months: int) -> float:
    if principal <= 0 or term_months <= 0:
        return 0.0
    r = (annual_rate_pct / 100.0) / 12.0
    if r == 0:
        return principal / term_months
    return principal * (r * (1 + r) ** term_months) / ((1 + r) ** term_months - 1)


def _build_recommendations(record: dict) -> list:
    """Generate sensible, input-based recommendations without guaranteeing approval."""
    cat = record["loan_category"]
    inp = record["input_data"]
    res = record["result_data"]
    recs = []

    if cat == "personal":
        dti = float(str(inp.get("debt_to_income_ratio", inp.get("dti", 0)) or 0).replace("%", "") or 0)
        rate = float(str(inp.get("int_rate", 0) or 0).replace("%", "") or 0)
        term = str(inp.get("term", "36 months"))
        if dti >= 25:
            recs.append(
                "Review existing monthly debt obligations to reduce your <b>DTI</b> before applying again, "
                "as high existing debt reduces disposable income."
            )
        if rate >= 15:
            recs.append(
                "Compare available interest rates across lenders; lower borrowing rates reduce <b>Monthly EMI</b> and total repayment cost."
            )
        if "36" in term:
            recs.append(
                "Consider whether a longer tenure would improve monthly affordability, keeping in mind that a longer tenure increases total interest paid."
            )
        recs.append("Consider requesting a smaller loan amount if monthly payment pressure remains high.")
    elif cat == "student":
        s1 = res.get("stage1", {})
        metrics = s1.get("financial_metrics", {})
        if not inp.get("parent_guardian_is_coapplicant_or_guarantor"):
            recs.append(
                "Add an employed parent or guardian as a formal co-applicant or guarantor with verifiable income to strengthen application backing."
            )
        if metrics.get("backing_coverage_ratio", 0) < 1.25:
            recs.append(
                "Consider a smaller loan amount or document additional committed annual family financial support to improve obligation coverage."
            )
        recs.append("Keep academic enrollment, fee structure, and co-applicant income documents ready for verification.")
    else:
        s1 = res.get("stage1", {})
        metrics = s1.get("financial_metrics", {})
        dscr = metrics.get("dscr", 0)
        if dscr < 1.25:
            recs.append(
                "Improve operating cash flow or reduce existing debt obligations to raise <b>DSCR</b> above 1.25x before reapplying."
            )
        if metrics.get("collateral_coverage_ratio", 0) < 0.5:
            recs.append(
                "Consider offering verifiable business collateral or requesting a smaller facility to reduce uncovered exposure."
            )
        recs.append("Compare commercial term lengths carefully; a longer tenure lowers monthly payments but increases total interest.")

    recs.append(
        "Note: These steps support financial readiness and do not guarantee loan approval or change any automated model prediction."
    )
    return recs


def _build_verification_items(record: dict) -> list:
    cat = record["loan_category"]
    if cat == "student":
        return [
            "University admission letter / current enrollment proof and academic standing transcript.",
            "Co-applicant or guardian government ID, income proof (pay stubs or tax returns), and signed financial support undertaking.",
        ]
    if cat == "business":
        return [
            "Audited financial statements or business tax returns confirming turnover, profit, and monthly cash flow.",
            "Debt schedule listing existing business and personal liabilities, plus collateral valuation documents (if pledged).",
        ]
    return [
        "Government-issued identity, recent pay stubs or income tax returns, and bank statements confirming <b>DTI</b>.",
        "Credit report verification matching reported credit history and revolving utilization.",
    ]


def generate_assessment_pdf(record: dict) -> bytes:
    """Create a structured, beginner-friendly PDF report for a stored application record."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=0.65 * inch,
        leftMargin=0.65 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleStyle",
        parent=styles["Heading1"],
        fontSize=17,
        leading=21,
        textColor=FOREST_DARK,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SubtitleStyle",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=TEXT_MUTED,
        spaceAfter=12,
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=12,
        leading=15,
        textColor=FOREST_ACCENT,
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "BodyText",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=14,
        textColor=TEXT_DARK,
        spaceAfter=5,
    )

    cat = record["loan_category"]
    inp = record["input_data"]
    res = record["result_data"]
    cat_display = res.get("category_display", cat.title())

    story = []
    story.append(Paragraph("Verdant Credit Analytics — Loan Assessment Report", title_style))
    story.append(
        Paragraph(
            f"Record ID: <b>{escape(record['record_code'])}</b> &nbsp;|&nbsp; "
            f"Category: <b>{escape(cat_display)}</b> &nbsp;|&nbsp; "
            f"Assessment Date: <b>{escape(record['updated_at'][:10])}</b>"
            + (" &nbsp;|&nbsp; <b>[DEMO RECORD]</b>" if record.get("is_demo") else ""),
            subtitle_style,
        )
    )

    # 1. Applicant Summary Table
    story.append(Paragraph("1. Applicant &amp; Assessment Summary", heading_style))
    summary_rows = [
        ["Applicant Name", escape(record["applicant_name"]), "Loan Category", escape(cat_display)],
        ["Requested Amount", _fmt_money(record["requested_amount"]), "Assessment Method", "Existing XGBoost ML" if record["ml_prediction_used"] else "Rule-Based Financial Logic"],
        ["Eligibility / Outcome", escape(record["overall_outcome"]), "Repayment Risk", escape(record["risk_classification"])],
    ]
    t1 = Table(summary_rows, colWidths=[1.4 * inch, 2.15 * inch, 1.45 * inch, 2.15 * inch])
    t1.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), SAGE_BG),
        ("BACKGROUND", (2, 0), (2, -1), SAGE_BG),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("TEXTCOLOR", (0, 0), (-1, -1), TEXT_DARK),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t1)
    story.append(Spacer(1, 6))

    # 2. Eligibility & Repayment Risk Results + Financial Calculations
    story.append(Paragraph("2. Eligibility, Repayment Risk &amp; Financial Calculations", heading_style))
    calc_rows = [["Metric / Indicator", "Value", "Plain-English Meaning"]]

    if cat == "personal":
        s1_ml = (res.get("stage1") or {}).get("stage1_ml_output") or {}
        s2_ml = (res.get("stage2") or {}).get("stage2_ml_output") or {}
        loan_amt = float(inp.get("loan_amount", inp.get("loan_amnt", 0)) or 0)
        rate = float(str(inp.get("int_rate", 11.99) or 11.99).replace("%", ""))
        term_str = str(inp.get("term", "36 months"))
        term_m = 60 if "60" in term_str else 36
        est_emi = _compute_monthly_emi(loan_amt, rate, term_m)
        dti_val = inp.get("debt_to_income_ratio", inp.get("dti", "N/A"))

        story.append(
            Paragraph(
                f"<b>Eligibility</b> (Stage 1 ML): <b>{escape(str(res.get('stage1', {}).get('approval_decision', 'N/A')))}</b> "
                f"(Approval probability: <b>{s1_ml.get('approval_probability', 0) * 100:.1f}%</b>). "
                f"<b>Repayment Risk</b> (Stage 2 ML): <b>{escape(str(record['risk_classification']))}</b> "
                f"(Full Payment probability: <b>{s2_ml.get('full_payment_probability', 0) * 100:.1f}%</b>; "
                f"High-Risk / Delinquent probability: <b>{s2_ml.get('default_risk_probability', 0) * 100:.1f}%</b>).",
                body_style,
            )
        )
        calc_rows.extend([
            ["Monthly EMI (Estimated)", _fmt_money(est_emi), "Estimated monthly instalment from principal, interest rate, and term."],
            ["DTI (Debt-to-Income)", f"{dti_val}%", "Percentage of gross monthly income going to monthly debt obligations."],
            ["Interest Rate / Term", f"{rate:.2f}% / {term_m} mos", "Pricing and repayment duration used in the Stage 2 evaluation."],
            ["Annual Income / FICO", f"{_fmt_money(inp.get('annual_inc', 0))} / {inp.get('fico_score', 'N/A')}", "Declared borrower income and credit score."],
        ])
    elif cat == "student":
        s1 = res.get("stage1") or {}
        s2 = res.get("stage2") or {}
        fm = s1.get("financial_metrics") or {}
        rm = s2.get("risk_metrics") or {}
        story.append(
            Paragraph(
                f"<b>Eligibility</b> for assessment: <b>{'Eligible' if res.get('eligible_for_assessment') else 'Ineligible'}</b> "
                f"(Employment duration of <b>{inp.get('employment_duration', 0.0)}</b> years is valid for enrolled students). "
                f"This assessment uses <b>Rule-Based Student Financial Logic</b> (not an ML prediction) and never auto-approves solely on parent income.",
                body_style,
            )
        )
        calc_rows.extend([
            ["Course & Institution", f"{inp.get('course_or_degree', '')} — {inp.get('college_or_university', '')}", "Enrolled academic program and graduation year."],
            ["Est. Annual Loan Payment", _fmt_money(fm.get("estimated_annual_loan_payment", 0)), "Annualized student loan payment estimate (9.5% benchmark)."],
            ["Effective Co-Applicant Backing", _fmt_money(fm.get("effective_annual_backing", 0)), "Committed annual parent/guardian support (only when co-applicant/guarantor)."],
            ["Backing Coverage Ratio", f"{fm.get('backing_coverage_ratio', 0)}x", "Effective backing divided by total estimated annual obligations (target >= 1.25x)."],
            ["Post-Grad Payment / Salary", str(rm.get("post_grad_payment_to_expected_salary", "Optional / N/A")), "Share of optional expected placement salary needed for annual payments."],
        ])
    else:
        s1 = res.get("stage1") or {}
        s2 = res.get("stage2") or {}
        fm = s1.get("financial_metrics") or {}
        rm = s2.get("risk_metrics") or {}
        story.append(
            Paragraph(
                f"This evaluation uses <b>Rule-Based Commercial Financial Logic</b> (not personal-loan ML extrapolation). "
                f"<b>DSCR</b> (Debt Service Coverage Ratio) measures whether operating cash flow covers total debt payments; "
                f"owner net worth alone never substitutes for cash-flow repayment capacity.",
                body_style,
            )
        )
        calc_rows.extend([
            ["Business / Operating Years", f"{inp.get('business_name', '')} ({inp.get('business_operating_duration', 0)} yrs)", "Commercial entity and operating track record."],
            ["Annualized Cash Flow", _fmt_money(fm.get("annualized_cash_flow", 0)), "Monthly operating cash flow multiplied by 12 months."],
            ["Existing Liabilities", _fmt_money(fm.get("existing_total_liabilities", 0)), "Combined existing business and personal debt liabilities."],
            ["DSCR (Base / -20% Stressed)", f"{fm.get('dscr', 0)}x / {rm.get('stressed_dscr_minus_20pct', 'N/A')}x", "Annualized cash flow divided by estimated annual debt service (target >= 1.15x–1.35x)."],
            ["Collateral Coverage", f"{float(fm.get('collateral_coverage_ratio', 0)) * 100:.1f}%", "Estimated collateral value divided by requested loan principal."],
        ])

    t2 = Table(calc_rows, colWidths=[1.8 * inch, 1.55 * inch, 3.8 * inch])
    t2.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), FOREST_DARK),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t2)
    story.append(Spacer(1, 6))

    # 3. Major Risk Factors & Explanations
    story.append(Paragraph("3. Major Risk Factors &amp; Model / Rule Explanation", heading_style))
    if cat == "personal":
        shap_s2 = (res.get("shap_explanations") or {}).get("stage2") or {}
        top_feats = shap_s2.get("top_features") or []
        if top_feats:
            story.append(
                Paragraph(
                    "Top <b>Major Risk Factors</b> from Stage 2 Native XGBoost TreeSHAP "
                    "(<i>these factors show how the model arrived at its prediction and do not prove causation</i>):",
                    body_style,
                )
            )
            for feat in top_feats[:5]:
                sign = "+" if feat["shap_value"] >= 0 else ""
                story.append(
                    Paragraph(
                        f"&bull; <b>{escape(feat['label'])}</b> (value: {feat['feature_value']}): "
                        f"SHAP {sign}{feat['shap_value']:.4f} &rarr; pushes toward <b>{escape(feat['direction'])}</b>.",
                        body_style,
                    )
                )
        else:
            story.append(Paragraph("Stage 2 XGBoost model probabilities were used directly without SHAP breakdown.", body_style))
    else:
        reasons = ((res.get("stage1") or {}).get("reasons") or []) + ((res.get("stage2") or {}).get("reasons") or [])
        seen = set()
        for r in reasons:
            if r not in seen:
                seen.add(r)
                story.append(Paragraph(f"&bull; {escape(r)}", body_style))

    # 4. Verification Requirements
    story.append(Paragraph("4. Verification Requirements", heading_style))
    for v in _build_verification_items(record):
        story.append(Paragraph(f"&bull; {v}", body_style))

    # 5. Suggested Improvement Steps
    story.append(Paragraph("5. Suggested Improvement Steps", heading_style))
    for rec in _build_recommendations(record):
        story.append(Paragraph(f"&bull; {rec}", body_style))

    doc.build(story)
    return buffer.getvalue()
