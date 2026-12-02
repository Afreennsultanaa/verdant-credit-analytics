"""
Extracted loan assessment pathways from the project's existing Jupyter notebooks:
- Untitled86.ipynb (Stage 1: Sanction / Accept-or-Reject Judgement)
- Stage_2_2Lakh_Payment_Risk_Analyzer.ipynb (Stage 2: Payment Risk Analyzer)

All three pathways are kept strictly separate:
1. Education Financing (Student Loans) -> Rule-Based Assessment (Non-ML)
2. Personal & Consumer Lending (Regular Personal Loans) -> Existing Stage 1 & Stage 2 XGBoost ML
3. Business & Commercial Financing (Business / High-Value Loans) -> Rule-Based Assessment (Non-ML)

No existing model weights, metadata, or preprocessing rules are altered.
"""

import json
import math
import os
import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

from preprocessing import preprocess_stage1, preprocess_stage2

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

STANDARD_STAGE1_FIELDS = {
    "loan_amount",
    "employment_duration",
    "emp_length",
    "debt_to_income_ratio",
    "dti",
    "purpose",
    "state",
}

STANDARD_STAGE2_FIELDS = {
    "loan_amnt",
    "loan_amount",
    "term",
    "term_months",
    "int_rate",
    "sub_grade",
    "emp_length",
    "employment_duration",
    "home_ownership",
    "annual_inc",
    "purpose",
    "dti",
    "debt_to_income_ratio",
    "fico_score",
    "fico_range_low",
    "fico_range_high",
    "revol_util",
    "mort_acc",
}

# Friendly labels for native TreeSHAP display
FEATURE_LABELS = {
    "loan_amount": "Requested Loan Amount",
    "loan_amnt": "Loan Amount",
    "employment_duration": "Employment Duration (Years)",
    "debt_to_income_ratio": "Debt-to-Income Ratio (DTI %)",
    "dti": "Debt-to-Income Ratio (DTI %)",
    "dti_band": "DTI Risk Band",
    "int_rate": "Interest Rate (%)",
    "annual_inc": "Annual Income",
    "revol_util": "Revolving Credit Utilization (%)",
    "mort_acc": "Mortgage Accounts",
    "fico_score": "FICO Credit Score",
    "term_months": "Loan Term (Months)",
    "sub_grade_num": "Credit Subgrade Score",
    "home_ownership_RENT": "Home Ownership: Rent",
    "home_ownership_OWN": "Home Ownership: Own",
    "home_ownership_MORTGAGE": "Home Ownership: Mortgage",
    "home_ownership_OTHER": "Home Ownership: Other",
}


def _load_stage1_artifacts(stage1_model=None, stage1_metadata=None):
    """Return Stage 1 model and metadata from caller or deploy_to_render/ folder."""
    if stage1_model is None:
        stage1_model = joblib.load(os.path.join(BASE_DIR, "stage1_xgboost.joblib"))
    if stage1_metadata is None:
        with open(os.path.join(BASE_DIR, "stage1_metadata.json"), "r", encoding="utf-8") as f:
            stage1_metadata = json.load(f)
    return stage1_model, stage1_metadata


def _load_stage2_artifacts(stage2_model=None, stage2_metadata=None):
    """Return Stage 2 model and metadata from caller or deploy_to_render/ folder."""
    if stage2_model is None:
        m2_path = os.path.join(BASE_DIR, "stage2_xgboost.joblib")
        if os.path.exists(m2_path):
            stage2_model = joblib.load(m2_path)
    if stage2_metadata is None:
        meta2_path = os.path.join(BASE_DIR, "stage2_metadata.json")
        if os.path.exists(meta2_path):
            with open(meta2_path, "r", encoding="utf-8") as f:
                stage2_metadata = json.load(f)
    return stage2_model, stage2_metadata


# ==============================================================================
# Shared Validation & Financial Calculation Helpers (From Notebook Extensions)
# ==============================================================================

def _is_missing(val) -> bool:
    if val is None:
        return True
    if isinstance(val, str) and val.strip() == "":
        return True
    if isinstance(val, (float, np.floating)) and math.isnan(float(val)):
        return True
    try:
        return bool(pd.isna(val))
    except Exception:
        return False


def _parse_float(val, field_name: str, errors: list, min_val=None, max_val=None, required: bool = False, default=None):
    if _is_missing(val):
        if required:
            errors.append(f"Missing required field: '{field_name}'.")
            return None
        return default
    if isinstance(val, bool):
        errors.append(f"Field '{field_name}' must be numeric, not boolean.")
        return None
    if isinstance(val, str):
        cleaned = val.strip().replace(",", "").replace("$", "").replace("%", "")
        try:
            num = float(cleaned)
        except ValueError:
            errors.append(f"Field '{field_name}' has invalid numeric value: {val!r}.")
            return None
    elif isinstance(val, (int, float, np.integer, np.floating)):
        num = float(val)
    else:
        errors.append(f"Field '{field_name}' must be numeric.")
        return None

    if math.isnan(num) or math.isinf(num):
        errors.append(f"Field '{field_name}' must be a finite number.")
        return None
    if min_val is not None and num < min_val:
        errors.append(f"Field '{field_name}' ({num}) must be >= {min_val}.")
        return None
    if max_val is not None and num > max_val:
        errors.append(f"Field '{field_name}' ({num}) must be <= {max_val}.")
        return None
    return num


def _parse_int(val, field_name: str, errors: list, min_val=None, max_val=None, required: bool = False, default=None):
    num = _parse_float(val, field_name, errors, min_val=min_val, max_val=max_val, required=required, default=default)
    if num is None:
        return None
    if not float(num).is_integer():
        errors.append(f"Field '{field_name}' ({val!r}) must be an integer.")
        return None
    return int(num)


def _parse_bool(val, field_name: str, errors: list, default: bool = False) -> bool:
    if _is_missing(val):
        return default
    if isinstance(val, bool):
        return val
    if isinstance(val, (int, float)) and val in (0, 1):
        return bool(val)
    if isinstance(val, str):
        s = val.strip().lower()
        if s in {"true", "yes", "y", "1"}:
            return True
        if s in {"false", "no", "n", "0"}:
            return False
    errors.append(f"Field '{field_name}' must be a boolean (True/False), got {val!r}.")
    return default


def _parse_text(val, field_name: str, errors: list, required: bool = False, default=None):
    if _is_missing(val):
        if required:
            errors.append(f"Missing required field: '{field_name}'.")
            return None
        return default
    s = str(val).strip()
    if not s and required:
        errors.append(f"Field '{field_name}' cannot be blank.")
        return None
    return s


def _parse_student_employment_duration(val, errors: list) -> float:
    """Accept 0.0 (or equivalent zero/student strings) as valid for student loans."""
    if _is_missing(val):
        return 0.0
    if isinstance(val, str):
        s = val.strip().lower()
        if s in {"0", "0.0", "0 year", "0 years", "< 1 year", "<1 year", "none", "unemployed", "student", "na", "n/a"}:
            return 0.0
    return _parse_float(val, "employment_duration", errors, min_val=0.0, max_val=60.0, required=False, default=0.0)


def _estimate_annual_debt_service(principal: float, annual_rate_pct: float, term_months: int) -> float:
    """Compute annualized amortizing loan payment."""
    if principal <= 0 or term_months <= 0:
        return 0.0
    r = (annual_rate_pct / 100.0) / 12.0
    if r == 0:
        monthly_pmt = principal / term_months
    else:
        monthly_pmt = principal * (r * (1 + r) ** term_months) / ((1 + r) ** term_months - 1)
    return monthly_pmt * 12.0


def _parse_collateral(raw_collateral, errors: list) -> dict:
    """Parse optional collateral given as numeric value or dict with estimated_value."""
    if _is_missing(raw_collateral):
        return {"provided": False, "estimated_value": 0.0, "description": None}
    if isinstance(raw_collateral, dict):
        val = _parse_float(
            raw_collateral.get("estimated_value", 0.0),
            "available_collateral.estimated_value",
            errors,
            min_val=0.0,
            required=False,
            default=0.0,
        )
        desc = _parse_text(
            raw_collateral.get("description"),
            "available_collateral.description",
            errors,
            required=False,
            default="Unspecified collateral",
        )
        return {"provided": (val or 0.0) > 0, "estimated_value": val or 0.0, "description": desc}
    val = _parse_float(raw_collateral, "available_collateral", errors, min_val=0.0, required=False, default=0.0)
    return {"provided": (val or 0.0) > 0, "estimated_value": val or 0.0, "description": "Monetary collateral estimate"}


# ==============================================================================
# Native XGBoost TreeSHAP Helper (No external shap or scipy dependency)
# ==============================================================================

def _format_feature_label(feat_name: str) -> str:
    if feat_name in FEATURE_LABELS:
        return FEATURE_LABELS[feat_name]
    if feat_name.startswith("purpose_group_"):
        return "Purpose: " + feat_name.replace("purpose_group_", "")
    if feat_name.startswith("state_"):
        return "State: " + feat_name.replace("state_", "")
    return feat_name.replace("_", " ").title()


def compute_native_treeshap(model, X_df: pd.DataFrame, positive_class_label: str, negative_class_label: str, top_k: int = 8) -> dict:
    """
    Compute exact per-feature TreeSHAP contributions directly from XGBoost's
    native C++ booster (`pred_contribs=True`) in log-odds space toward Class 1.
    """
    try:
        booster = model.get_booster()
        dmat = xgb.DMatrix(X_df, feature_names=list(X_df.columns))
        contribs = booster.predict(dmat, pred_contribs=True)[0]
        feat_contribs = contribs[:-1]
        base_value = float(contribs[-1])

        items = []
        for idx, col in enumerate(X_df.columns):
            val = float(X_df.iloc[0, idx])
            shap_val = float(feat_contribs[idx])
            if abs(shap_val) < 1e-6:
                continue
            items.append({
                "feature": col,
                "label": _format_feature_label(col),
                "feature_value": round(val, 4),
                "shap_value": round(shap_val, 4),
                "abs_shap": abs(shap_val),
                "direction": positive_class_label if shap_val >= 0 else negative_class_label,
            })

        items.sort(key=lambda x: x["abs_shap"], reverse=True)
        top_items = items[:top_k]
        for it in top_items:
            it.pop("abs_shap", None)

        return {
            "available": True,
            "method": "Native XGBoost TreeSHAP (pred_contribs=True, log-odds toward Class 1)",
            "base_margin": round(base_value, 4),
            "top_features": top_items,
            "disclaimer": (
                "These factors show how the model arrived at its prediction. "
                "They do not prove that a particular factor caused a future repayment outcome."
            ),
        }
    except Exception as exc:
        return {
            "available": False,
            "method": "Native XGBoost TreeSHAP",
            "error": str(exc),
            "top_features": [],
            "disclaimer": "SHAP explanations unavailable for this request.",
        }


# ==============================================================================
# 1. EDUCATION FINANCING (STUDENT LOANS) — Rule-Based Stage 1 & Stage 2
# ==============================================================================

def validate_student_application(application: dict) -> dict:
    """Validate and normalize a student loan application without altering ML inputs."""
    errors = []
    warnings = []
    if not isinstance(application, dict):
        return {"valid": False, "errors": ["Application must be a dictionary."], "warnings": [], "cleaned": {}}

    course_or_degree = _parse_text(application.get("course_or_degree"), "course_or_degree", errors, required=True)
    college_or_university = _parse_text(application.get("college_or_university"), "college_or_university", errors, required=True)
    current_year_of_study = _parse_int(application.get("current_year_of_study"), "current_year_of_study", errors, min_val=1, max_val=10, required=True)
    expected_graduation_year = _parse_int(application.get("expected_graduation_year"), "expected_graduation_year", errors, min_val=2024, max_val=2040, required=True)

    expected_avg_placement_salary = _parse_float(
        application.get("expected_avg_placement_salary"),
        "expected_avg_placement_salary",
        errors,
        min_val=0.0,
        required=False,
        default=None,
    )

    employment_duration = _parse_student_employment_duration(application.get("employment_duration", 0.0), errors)
    requested_loan_amount = _parse_float(
        application.get("requested_loan_amount", application.get("loan_amount", application.get("loan_amnt"))),
        "requested_loan_amount",
        errors,
        min_val=100.0,
        required=True,
    )
    existing_student_liabilities = _parse_float(
        application.get("existing_student_liabilities", 0.0),
        "existing_student_liabilities",
        errors,
        min_val=0.0,
        required=False,
        default=0.0,
    )

    parent_emp_status = _parse_text(
        application.get("parent_guardian_employment_status"),
        "parent_guardian_employment_status",
        errors,
        required=True,
    )
    parent_income = _parse_float(
        application.get("parent_guardian_annual_income"),
        "parent_guardian_annual_income",
        errors,
        min_val=0.0,
        required=True,
    )

    raw_support = application.get("parent_guardian_financial_support")
    support_amount = 0.0
    support_commitment_tier = "none"
    if _is_missing(raw_support):
        errors.append("Missing required field: 'parent_guardian_financial_support'.")
    elif isinstance(raw_support, bool):
        support_commitment_tier = "declared_yes_amount_unspecified" if raw_support else "none"
        if raw_support:
            warnings.append("parent_guardian_financial_support given as boolean; numeric annual USD support is recommended.")
    elif isinstance(raw_support, str) and raw_support.strip().lower() in {"yes", "full", "partial", "no", "none"}:
        s_val = raw_support.strip().lower()
        support_commitment_tier = "none" if s_val in {"no", "none"} else s_val
        if support_commitment_tier != "none":
            warnings.append("parent_guardian_financial_support given qualitatively; numeric annual USD support is recommended.")
    else:
        parsed_sup = _parse_float(raw_support, "parent_guardian_financial_support", errors, min_val=0.0, required=True)
        if parsed_sup is not None:
            support_amount = parsed_sup
            support_commitment_tier = "monetary" if parsed_sup > 0 else "none"

    is_coapplicant_or_guarantor = _parse_bool(
        application.get("parent_guardian_is_coapplicant_or_guarantor"),
        "parent_guardian_is_coapplicant_or_guarantor",
        errors,
        default=False,
    )
    proposed_term_months = _parse_int(
        application.get("proposed_term_months", 84),
        "proposed_term_months",
        errors,
        min_val=12,
        max_val=180,
        required=False,
        default=84,
    )

    if current_year_of_study is not None and expected_graduation_year is not None:
        if expected_graduation_year < 2025:
            warnings.append("Expected graduation year is in the past; verify active student enrollment.")

    cleaned = {
        "course_or_degree": course_or_degree,
        "college_or_university": college_or_university,
        "current_year_of_study": current_year_of_study,
        "expected_graduation_year": expected_graduation_year,
        "expected_avg_placement_salary": expected_avg_placement_salary,
        "employment_duration": employment_duration,
        "requested_loan_amount": requested_loan_amount,
        "existing_student_liabilities": existing_student_liabilities,
        "parent_guardian_employment_status": parent_emp_status,
        "parent_guardian_annual_income": parent_income,
        "parent_guardian_financial_support_amount": support_amount,
        "parent_guardian_financial_support_tier": support_commitment_tier,
        "parent_guardian_is_coapplicant_or_guarantor": is_coapplicant_or_guarantor,
        "proposed_term_months": proposed_term_months,
    }
    return {"valid": len(errors) == 0, "errors": errors, "warnings": warnings, "cleaned": cleaned}


def assess_student_loan_stage1(application: dict) -> dict:
    """Exact Stage 1 rule-based student eligibility and financial assessment from Untitled86.ipynb."""
    val_res = validate_student_application(application)
    if not val_res["valid"]:
        return {
            "loan_category": "student",
            "stage": "Stage 1: Eligibility & Sanction Assessment",
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "assessment_label": "Rule-Based Student Financial Assessment (Non-ML)",
            "ml_prediction_used": False,
            "eligible_for_assessment": False,
            "approval_decision": "INELIGIBLE_FOR_ASSESSMENT",
            "validation_errors": val_res["errors"],
            "warnings": val_res["warnings"],
            "reasons": ["Application failed input validation and cannot be assessed yet."],
        }

    c = val_res["cleaned"]
    reasons = []
    if c["employment_duration"] == 0.0:
        reasons.append("Employment duration of 0.0 accepted as valid for enrolled student assessment.")

    eligible_for_assessment = True
    parent_status = (c["parent_guardian_employment_status"] or "").strip().lower()
    parent_employed = parent_status not in {"unemployed", "none", "no_income", "inactive"}
    parent_income = c["parent_guardian_annual_income"]
    support_amt = c["parent_guardian_financial_support_amount"] or 0.0
    support_tier = c["parent_guardian_financial_support_tier"]
    coapplicant = c["parent_guardian_is_coapplicant_or_guarantor"]
    loan_amt = c["requested_loan_amount"]
    existing_liab = c["existing_student_liabilities"]
    term_months = c["proposed_term_months"]
    placement_sal = c["expected_avg_placement_salary"]

    est_annual_loan_pmt = _estimate_annual_debt_service(loan_amt, 9.5, term_months)
    est_total_annual_obligations = est_annual_loan_pmt + 0.15 * existing_liab

    if coapplicant and parent_employed and parent_income > 0:
        if support_tier == "monetary":
            effective_annual_backing = min(support_amt, parent_income * 0.40)
        elif support_tier == "full":
            effective_annual_backing = parent_income * 0.30
        elif support_tier in {"partial", "declared_yes_amount_unspecified"}:
            effective_annual_backing = parent_income * 0.15
        else:
            effective_annual_backing = 0.0
    else:
        effective_annual_backing = 0.0

    backing_coverage_ratio = (
        effective_annual_backing / est_total_annual_obligations if est_total_annual_obligations > 0 else 0.0
    )
    loan_to_parent_income = (loan_amt / parent_income) if parent_income > 0 else float("inf")
    loan_to_placement_salary = (loan_amt / placement_sal) if (placement_sal is not None and placement_sal > 0) else None

    if not coapplicant:
        approval_decision = "ELIGIBLE_FOR_ASSESSMENT__COAPPLICANT_OR_GUARANTOR_REQUIRED"
        reasons.append(
            "Student is eligible for assessment, but cannot be sanctioned without a parent/guardian co-applicant or guarantor when current income is 0."
        )
    elif not parent_employed or parent_income <= 0:
        approval_decision = "ELIGIBLE_FOR_ASSESSMENT__NOT_RECOMMENDED_INSUFFICIENT_BACKING"
        reasons.append(
            "Co-applicant/guarantor lacks active employment or verifiable annual income; insufficient financial backing."
        )
    elif support_tier == "none" or effective_annual_backing <= 0:
        approval_decision = "ELIGIBLE_FOR_ASSESSMENT__NOT_RECOMMENDED_NO_FINANCIAL_SUPPORT"
        reasons.append(
            "Parent/guardian has income, but no committed financial support was provided; parent income alone does not grant approval."
        )
    elif backing_coverage_ratio >= 1.25 and loan_to_parent_income <= 2.0:
        if loan_to_placement_salary is not None and loan_to_placement_salary > 2.5:
            approval_decision = "ELIGIBLE_FOR_ASSESSMENT__MANUAL_UNDERWRITING_REVIEW"
            reasons.append(
                "Co-applicant backing covers obligations, but requested loan exceeds 2.5x expected placement salary; requires manual review."
            )
        else:
            approval_decision = "ELIGIBLE_FOR_ASSESSMENT__RECOMMEND_CONDITIONAL_SANCTION"
            reasons.append(
                "Eligible for assessment and passes rule-based backing checks (employed co-applicant, committed support, coverage >= 1.25x). Subject to document verification."
            )
    elif backing_coverage_ratio >= 0.85 and loan_to_parent_income <= 2.5:
        approval_decision = "ELIGIBLE_FOR_ASSESSMENT__MANUAL_UNDERWRITING_REVIEW"
        reasons.append(
            "Borderline financial backing coverage (0.85x-1.25x); requires manual underwriting review or reduced loan amount."
        )
    else:
        approval_decision = "ELIGIBLE_FOR_ASSESSMENT__NOT_RECOMMENDED_INSUFFICIENT_CAPACITY"
        reasons.append(
            "Committed financial support and co-applicant capacity are insufficient relative to requested loan obligations."
        )

    return {
        "loan_category": "student",
        "stage": "Stage 1: Eligibility & Sanction Assessment",
        "assessment_type": "RULE_BASED_ASSESSMENT",
        "assessment_label": "Rule-Based Student Financial Assessment (Non-ML)",
        "ml_prediction_used": False,
        "eligible_for_assessment": eligible_for_assessment,
        "approval_decision": approval_decision,
        "warnings": val_res["warnings"],
        "student_profile": {
            "course_or_degree": c["course_or_degree"],
            "college_or_university": c["college_or_university"],
            "current_year_of_study": c["current_year_of_study"],
            "expected_graduation_year": c["expected_graduation_year"],
            "employment_duration": c["employment_duration"],
            "expected_avg_placement_salary": placement_sal,
        },
        "financial_metrics": {
            "requested_loan_amount": round(loan_amt, 2),
            "estimated_annual_loan_payment": round(est_annual_loan_pmt, 2),
            "estimated_total_annual_obligations": round(est_total_annual_obligations, 2),
            "effective_annual_backing": round(effective_annual_backing, 2),
            "backing_coverage_ratio": round(backing_coverage_ratio, 3),
            "loan_to_parent_income_ratio": round(loan_to_parent_income, 3) if math.isfinite(loan_to_parent_income) else None,
            "loan_to_expected_placement_salary": round(loan_to_placement_salary, 3) if loan_to_placement_salary is not None else None,
        },
        "reasons": reasons,
    }


def assess_student_repayment_risk_stage2(application: dict) -> dict:
    """Exact Stage 2 rule-based student repayment risk analysis from Stage_2_2Lakh_Payment_Risk_Analyzer.ipynb."""
    val_res = validate_student_application(application)
    if not val_res["valid"]:
        return {
            "loan_category": "student",
            "stage": "Stage 2: Repayment Risk Analysis",
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "assessment_label": "Rule-Based Student Repayment Risk Assessment (Non-ML)",
            "ml_prediction_used": False,
            "eligible_for_assessment": False,
            "risk_classification": "INELIGIBLE_FOR_ASSESSMENT",
            "validation_errors": val_res["errors"],
        }

    c = val_res["cleaned"]
    loan_amt = c["requested_loan_amount"]
    existing_liab = c["existing_student_liabilities"]
    term_months = c["proposed_term_months"]
    parent_status = (c["parent_guardian_employment_status"] or "").lower()
    parent_income = c["parent_guardian_annual_income"]
    support_amt = c["parent_guardian_financial_support_amount"] or 0.0
    support_tier = c["parent_guardian_financial_support_tier"]
    coapplicant = c["parent_guardian_is_coapplicant_or_guarantor"]
    placement_sal = c["expected_avg_placement_salary"]
    emp_dur = c["employment_duration"]

    annual_debt_service = _estimate_annual_debt_service(loan_amt, 9.5, term_months) + 0.15 * existing_liab
    parent_employed = parent_status not in {"unemployed", "none", "no_income", "inactive"}

    if coapplicant and parent_employed and parent_income > 0:
        if support_tier == "monetary":
            effective_backing = min(support_amt, parent_income * 0.40)
        elif support_tier == "full":
            effective_backing = parent_income * 0.30
        elif support_tier in {"partial", "declared_yes_amount_unspecified"}:
            effective_backing = parent_income * 0.15
        else:
            effective_backing = 0.0
    else:
        effective_backing = 0.0

    backing_ratio = effective_backing / annual_debt_service if annual_debt_service > 0 else 0.0
    post_grad_pti = (annual_debt_service / placement_sal) if (placement_sal is not None and placement_sal > 0) else None

    reasons = []
    if emp_dur == 0.0:
        reasons.append("Employment duration 0.0 accepted; evaluating post-graduation & co-applicant repayment risk.")

    if not coapplicant or not parent_employed or effective_backing <= 0:
        risk_classification = "High Risk (Unbacked Student Repayment Obligation)"
        reasons.append("No active employed co-applicant/guarantor with committed financial support; repayment relies solely on uncertain future earnings.")
    elif backing_ratio < 0.85:
        risk_classification = "High Risk (Insufficient Co-Applicant Cash-Flow Cushion)"
        reasons.append(f"Co-applicant support covers only {backing_ratio:.2f}x of estimated annual repayment obligations.")
    elif post_grad_pti is not None and post_grad_pti > 0.30:
        risk_classification = "Moderate-to-High Risk (High Post-Graduation Debt Burden)"
        reasons.append(f"Estimated annual obligation is {post_grad_pti * 100:.1f}% of expected placement salary (> 30%).")
    elif backing_ratio >= 1.25 and (post_grad_pti is None or post_grad_pti <= 0.20):
        risk_classification = "Low-to-Moderate Risk (Co-Applicant Backed - Subject to Verification)"
        reasons.append("Co-applicant backing >= 1.25x obligations and manageable post-graduation debt burden; requires formal underwriting verification.")
    else:
        risk_classification = "Moderate Risk (Monitor Graduation & Income Milestones)"
        reasons.append("Adequate co-applicant cushion (0.85x-1.25x) or moderate post-graduation debt-to-salary ratio.")

    return {
        "loan_category": "student",
        "stage": "Stage 2: Repayment Risk Analysis",
        "assessment_type": "RULE_BASED_ASSESSMENT",
        "assessment_label": "Rule-Based Student Repayment Risk Assessment (Non-ML)",
        "ml_prediction_used": False,
        "eligible_for_assessment": True,
        "risk_classification": risk_classification,
        "student_profile": {
            "course_or_degree": c["course_or_degree"],
            "college_or_university": c["college_or_university"],
            "current_year_of_study": c["current_year_of_study"],
            "expected_graduation_year": c["expected_graduation_year"],
            "employment_duration": emp_dur,
        },
        "risk_metrics": {
            "requested_loan_amount": round(loan_amt, 2),
            "estimated_annual_obligations": round(annual_debt_service, 2),
            "effective_coapplicant_backing": round(effective_backing, 2),
            "backing_coverage_ratio": round(backing_ratio, 3),
            "post_grad_payment_to_expected_salary": round(post_grad_pti, 3) if post_grad_pti is not None else None,
        },
        "reasons": reasons,
    }


# ==============================================================================
# 2. PERSONAL & CONSUMER LENDING — Existing Stage 1 & Stage 2 XGBoost Pipeline
# ==============================================================================

def evaluate_regular_personal_loan_stage1(
    application: dict,
    include_stage2_if_available: bool = False,
    stage1_model=None,
    stage1_metadata=None,
    stage2_model=None,
    stage2_metadata=None,
    include_shap: bool = False,
) -> dict:
    """Exact Stage 1 personal-loan evaluation from Untitled86.ipynb using untouched XGBoost models."""
    errors = []
    if not isinstance(application, dict):
        return {
            "loan_category": "personal",
            "assessment_type": "ML_PREDICTION",
            "assessment_label": "Existing ML Pipeline (Stage 1 XGBClassifier)",
            "ml_prediction_used": True,
            "eligible_for_assessment": False,
            "validation_errors": ["Application must be a dictionary."],
        }

    loan_amt = _parse_float(
        application.get("loan_amount", application.get("loan_amnt")),
        "loan_amount",
        errors,
        min_val=100.0,
        required=True,
    )
    if errors:
        return {
            "loan_category": "personal",
            "assessment_type": "ML_PREDICTION",
            "assessment_label": "Existing ML Pipeline (Stage 1 XGBClassifier)",
            "ml_prediction_used": True,
            "eligible_for_assessment": False,
            "validation_errors": errors,
        }

    stage1_input = {k: v for k, v in application.items() if k in STANDARD_STAGE1_FIELDS}
    stage1_input["loan_amount"] = loan_amt

    model1, meta1 = _load_stage1_artifacts(stage1_model, stage1_metadata)
    X1 = preprocess_stage1(stage1_input, meta1)
    probs1 = model1.predict_proba(X1)[0]
    prob_reject = float(probs1[0])
    prob_approved = float(probs1[1])
    threshold1 = float(meta1.get("default_threshold", 0.50))
    is_approved = prob_approved >= threshold1

    result = {
        "loan_category": "personal",
        "stage": "Stage 1: Loan Sanction Classifier",
        "assessment_type": "ML_PREDICTION",
        "assessment_label": f"ML Prediction ({meta1['model_name']} - Existing Untouched Model)",
        "ml_prediction_used": True,
        "eligible_for_assessment": True,
        "approval_decision": "APPROVED" if is_approved else "REJECTED",
        "stage1_ml_output": {
            "model_name": meta1["model_name"],
            "feature_count": int(X1.shape[1]),
            "approval_probability": round(prob_approved, 4),
            "rejection_probability": round(prob_reject, 4),
            "decision_threshold": threshold1,
        },
        "stage2_ml_output": None,
        "stage1_shap": (
            compute_native_treeshap(model1, X1, "Approved", "Rejected", top_k=7)
            if include_shap
            else None
        ),
        "stage2_shap": None,
    }

    if include_stage2_if_available and is_approved:
        model2, meta2 = _load_stage2_artifacts(stage2_model, stage2_metadata)
        if model2 is not None and meta2 is not None:
            stage2_input = {k: v for k, v in application.items() if k in STANDARD_STAGE2_FIELDS}
            stage2_input["loan_amnt"] = loan_amt
            if "emp_length" not in stage2_input and "employment_duration" in stage1_input:
                stage2_input["emp_length"] = stage1_input["employment_duration"]
            if "dti" not in stage2_input and "debt_to_income_ratio" in stage1_input:
                stage2_input["dti"] = stage1_input["debt_to_income_ratio"]

            X2 = preprocess_stage2(stage2_input, meta2)
            probs2 = model2.predict_proba(X2)[0]
            prob_default = float(probs2[0])
            prob_full_pay = float(probs2[1])
            cost_cutoff = float(meta2.get("thresholds", {}).get("cost_optimized_default_cutoff", 0.17))
            std_cutoff = float(meta2.get("thresholds", {}).get("standard_threshold", 0.50))
            is_high_risk = prob_default >= cost_cutoff
            result["stage2_ml_output"] = {
                "model_name": meta2["model_name"],
                "feature_count": int(X2.shape[1]),
                "full_payment_success": int(prob_full_pay >= std_cutoff),
                "full_payment_probability": round(prob_full_pay, 4),
                "default_risk_probability": round(prob_default, 4),
                "cost_optimized_default_cutoff": cost_cutoff,
                "standard_threshold": std_cutoff,
                "risk_classification": "High Risk (Default Warning)" if is_high_risk else "Low Risk (Approve Repayment)",
            }
            if include_shap:
                result["stage2_shap"] = compute_native_treeshap(
                    model2, X2, "Full Payment Success", "High Risk / Delinquent", top_k=8
                )

    return result


def evaluate_regular_personal_loan_stage2(
    application: dict,
    stage2_model=None,
    stage2_metadata=None,
    include_shap: bool = False,
) -> dict:
    """Exact Stage 2 personal-loan risk evaluation from Stage_2_2Lakh_Payment_Risk_Analyzer.ipynb."""
    errors = []
    if not isinstance(application, dict):
        return {
            "loan_category": "personal",
            "assessment_type": "ML_PREDICTION",
            "assessment_label": "Existing ML Pipeline (Stage 2 XGBClassifier)",
            "ml_prediction_used": True,
            "eligible_for_assessment": False,
            "validation_errors": ["Application must be a dictionary."],
        }

    loan_amt = _parse_float(
        application.get("loan_amnt", application.get("loan_amount")),
        "loan_amnt",
        errors,
        min_val=100.0,
        required=True,
    )
    if errors:
        return {
            "loan_category": "personal",
            "assessment_type": "ML_PREDICTION",
            "assessment_label": "Existing ML Pipeline (Stage 2 XGBClassifier)",
            "ml_prediction_used": True,
            "eligible_for_assessment": False,
            "validation_errors": errors,
        }

    stage2_input = {k: v for k, v in application.items() if k in STANDARD_STAGE2_FIELDS}
    stage2_input["loan_amnt"] = loan_amt

    model2, meta2 = _load_stage2_artifacts(stage2_model, stage2_metadata)
    X2 = preprocess_stage2(stage2_input, meta2)
    probs2 = model2.predict_proba(X2)[0]
    prob_default = float(probs2[0])
    prob_full_pay = float(probs2[1])

    thresholds = meta2.get("thresholds", {})
    cost_cutoff = float(thresholds.get("cost_optimized_default_cutoff", 0.17))
    std_cutoff = float(thresholds.get("standard_threshold", 0.50))
    is_high_risk = prob_default >= cost_cutoff

    return {
        "loan_category": "personal",
        "stage": "Stage 2: Payment Risk Analyzer",
        "assessment_type": "ML_PREDICTION",
        "assessment_label": f"ML Prediction ({meta2['model_name']} - Existing Untouched Model)",
        "ml_prediction_used": True,
        "eligible_for_assessment": True,
        "risk_classification": "High Risk (Default Warning)" if is_high_risk else "Low Risk (Approve Repayment)",
        "stage2_ml_output": {
            "model_name": meta2["model_name"],
            "feature_count": int(X2.shape[1]),
            "full_payment_success": int(prob_full_pay >= std_cutoff),
            "full_payment_probability": round(prob_full_pay, 4),
            "default_risk_probability": round(prob_default, 4),
            "cost_optimized_default_cutoff": cost_cutoff,
            "standard_threshold": std_cutoff,
        },
        "stage2_shap": (
            compute_native_treeshap(model2, X2, "Full Payment Success", "High Risk / Delinquent", top_k=8)
            if include_shap
            else None
        ),
    }


# ==============================================================================
# 3. BUSINESS & COMMERCIAL FINANCING — Rule-Based Stage 1 & Stage 2
# ==============================================================================

def validate_business_application(application: dict) -> dict:
    """Validate business / high-value loan fields without personal-loan range caps."""
    errors = []
    if not isinstance(application, dict):
        return {"valid": False, "errors": ["Application must be a dictionary."], "cleaned": {}}

    business_name = _parse_text(application.get("business_name"), "business_name", errors, required=True)
    business_type = _parse_text(application.get("business_type"), "business_type", errors, required=True)
    operating_years = _parse_float(application.get("business_operating_duration"), "business_operating_duration", errors, min_val=0.0, max_val=200.0, required=True)
    annual_turnover = _parse_float(application.get("annual_business_turnover"), "annual_business_turnover", errors, min_val=0.0, required=True)
    annual_profit = _parse_float(application.get("annual_business_profit"), "annual_business_profit", errors, required=True)
    monthly_cash_flow = _parse_float(application.get("monthly_cash_flow"), "monthly_cash_flow", errors, required=True)
    owner_net_worth = _parse_float(application.get("owner_net_worth"), "owner_net_worth", errors, required=True)
    existing_business_liabilities = _parse_float(application.get("existing_business_liabilities"), "existing_business_liabilities", errors, min_val=0.0, required=True)
    existing_personal_liabilities = _parse_float(application.get("existing_personal_liabilities"), "existing_personal_liabilities", errors, min_val=0.0, required=True)
    requested_loan_amount = _parse_float(
        application.get("requested_loan_amount", application.get("loan_amount", application.get("loan_amnt"))),
        "requested_loan_amount",
        errors,
        min_val=1000.0,
        required=True,
    )
    collateral = _parse_collateral(application.get("available_collateral"), errors)
    proposed_term_months = _parse_int(application.get("proposed_term_months", 60), "proposed_term_months", errors, min_val=12, max_val=240, required=False, default=60)
    interest_rate_pct = _parse_float(application.get("assumed_annual_interest_rate_pct", 11.0), "assumed_annual_interest_rate_pct", errors, min_val=1.0, max_val=40.0, required=False, default=11.0)

    cleaned = {
        "business_name": business_name,
        "business_type": business_type,
        "business_operating_duration": operating_years,
        "annual_business_turnover": annual_turnover,
        "annual_business_profit": annual_profit,
        "monthly_cash_flow": monthly_cash_flow,
        "owner_net_worth": owner_net_worth,
        "existing_business_liabilities": existing_business_liabilities,
        "existing_personal_liabilities": existing_personal_liabilities,
        "requested_loan_amount": requested_loan_amount,
        "available_collateral": collateral,
        "proposed_term_months": proposed_term_months,
        "assumed_annual_interest_rate_pct": interest_rate_pct,
    }
    return {"valid": len(errors) == 0, "errors": errors, "cleaned": cleaned}


def assess_business_loan_stage1(application: dict) -> dict:
    """Exact Stage 1 rule-based business assessment from Untitled86.ipynb."""
    val_res = validate_business_application(application)
    if not val_res["valid"]:
        return {
            "loan_category": "business",
            "stage": "Stage 1: Business Financial & Sanction Assessment",
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "assessment_label": "Rule-Based Business Financial Assessment (Non-ML)",
            "ml_prediction_used": False,
            "eligible_for_assessment": False,
            "approval_decision": "INELIGIBLE_FOR_ASSESSMENT",
            "validation_errors": val_res["errors"],
            "reasons": ["Application failed input validation."],
        }

    c = val_res["cleaned"]
    reasons = []

    annual_cash_flow = c["monthly_cash_flow"] * 12.0
    total_existing_liab = c["existing_business_liabilities"] + c["existing_personal_liabilities"]
    total_post_loan_liab = total_existing_liab + c["requested_loan_amount"]

    new_loan_annual_ds = _estimate_annual_debt_service(
        c["requested_loan_amount"], c["assumed_annual_interest_rate_pct"], c["proposed_term_months"]
    )
    existing_annual_ds = 0.15 * total_existing_liab
    total_annual_debt_service = new_loan_annual_ds + existing_annual_ds

    dscr = (annual_cash_flow / total_annual_debt_service) if total_annual_debt_service > 0 else 0.0
    profit_margin = (c["annual_business_profit"] / c["annual_business_turnover"]) if c["annual_business_turnover"] > 0 else -1.0
    debt_to_turnover = (total_post_loan_liab / c["annual_business_turnover"]) if c["annual_business_turnover"] > 0 else float("inf")
    collateral_val = c["available_collateral"]["estimated_value"]
    collateral_coverage = collateral_val / c["requested_loan_amount"]

    if c["monthly_cash_flow"] <= 0 or annual_cash_flow <= 0:
        approval_decision = "REJECTED_INSUFFICIENT_REPAYMENT_CAPACITY"
        reasons.append("Monthly cash flow is non-positive; net worth alone cannot establish repayment capacity.")
    elif dscr < 1.15:
        approval_decision = "REJECTED_INSUFFICIENT_REPAYMENT_CAPACITY"
        reasons.append(
            f"Debt Service Coverage Ratio (DSCR={dscr:.2f}x) is below minimum 1.15x given existing liabilities and requested loan."
        )
        if c["owner_net_worth"] >= c["requested_loan_amount"]:
            reasons.append("Note: High owner net worth does not substitute for cash-flow repayment capacity.")
    elif c["annual_business_profit"] <= 0:
        approval_decision = "MANUAL_UNDERWRITING_REVIEW"
        reasons.append("Business reported non-positive annual profit despite cash flow; requires financial statement review.")
    elif debt_to_turnover > 2.0 and collateral_coverage < 0.75:
        approval_decision = "REJECTED_EXCESSIVE_LEVERAGE"
        reasons.append("Total business + personal liabilities exceed 2.0x annual turnover without sufficient collateral coverage.")
    elif c["business_operating_duration"] < 1.0:
        approval_decision = "MANUAL_UNDERWRITING_REVIEW"
        reasons.append("Operating history under 1 year requires manual commercial underwriting.")
    elif dscr >= 1.35 and c["business_operating_duration"] >= 2.0 and profit_margin >= 0.05:
        approval_decision = "RECOMMEND_APPROVAL_COMMERCIAL_UNDERWRITING"
        reasons.append("Strong cash-flow DSCR (>= 1.35x), positive profitability, and established operating history.")
        if collateral_coverage >= 0.50:
            reasons.append(f"Available collateral covers {collateral_coverage * 100:.1f}% of requested principal.")
    else:
        approval_decision = "CONDITIONALLY_ELIGIBLE_COMMERCIAL_REVIEW"
        reasons.append("Adequate repayment capacity (DSCR >= 1.15x); recommend commercial review of margins/collateral terms.")

    return {
        "loan_category": "business",
        "stage": "Stage 1: Business Financial & Sanction Assessment",
        "assessment_type": "RULE_BASED_ASSESSMENT",
        "assessment_label": "Rule-Based Business Financial Assessment (Non-ML)",
        "ml_prediction_used": False,
        "eligible_for_assessment": True,
        "approval_decision": approval_decision,
        "business_profile": {
            "business_name": c["business_name"],
            "business_type": c["business_type"],
            "operating_duration_years": c["business_operating_duration"],
            "requested_loan_amount": round(c["requested_loan_amount"], 2),
        },
        "financial_metrics": {
            "annual_business_turnover": round(c["annual_business_turnover"], 2),
            "annual_business_profit": round(c["annual_business_profit"], 2),
            "profit_margin_pct": round(profit_margin * 100.0, 2),
            "annualized_cash_flow": round(annual_cash_flow, 2),
            "existing_total_liabilities": round(total_existing_liab, 2),
            "estimated_total_annual_debt_service": round(total_annual_debt_service, 2),
            "dscr": round(dscr, 3),
            "post_loan_debt_to_turnover": round(debt_to_turnover, 3) if math.isfinite(debt_to_turnover) else None,
            "owner_net_worth": round(c["owner_net_worth"], 2),
            "collateral_value": round(collateral_val, 2),
            "collateral_coverage_ratio": round(collateral_coverage, 3),
        },
        "reasons": reasons,
    }


def assess_business_repayment_risk_stage2(application: dict) -> dict:
    """Exact Stage 2 rule-based business repayment risk analysis from Stage_2_2Lakh_Payment_Risk_Analyzer.ipynb."""
    val_res = validate_business_application(application)
    if not val_res["valid"]:
        return {
            "loan_category": "business",
            "stage": "Stage 2: Business Repayment Risk Analysis",
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "assessment_label": "Rule-Based Business Repayment Risk Assessment (Non-ML)",
            "ml_prediction_used": False,
            "eligible_for_assessment": False,
            "risk_classification": "INELIGIBLE_FOR_ASSESSMENT",
            "validation_errors": val_res["errors"],
        }

    c = val_res["cleaned"]
    annual_cf = c["monthly_cash_flow"] * 12.0
    stressed_annual_cf = annual_cf * 0.80
    total_existing_liab = c["existing_business_liabilities"] + c["existing_personal_liabilities"]
    total_annual_ds = _estimate_annual_debt_service(
        c["requested_loan_amount"], c["assumed_annual_interest_rate_pct"], c["proposed_term_months"]
    ) + 0.15 * total_existing_liab
    dscr = annual_cf / total_annual_ds if total_annual_ds > 0 else 0.0
    stressed_dscr = stressed_annual_cf / total_annual_ds if total_annual_ds > 0 else 0.0
    profit_margin = (c["annual_business_profit"] / c["annual_business_turnover"]) if c["annual_business_turnover"] > 0 else -1.0
    collateral_cov = c["available_collateral"]["estimated_value"] / c["requested_loan_amount"]

    reasons = []
    if c["monthly_cash_flow"] <= 0 or dscr < 1.15:
        risk_classification = "High Risk (Insufficient Cash-Flow Repayment Capacity)"
        reasons.append(f"DSCR ({dscr:.2f}x) cannot safely service existing liabilities plus requested loan.")
        if c["owner_net_worth"] >= c["requested_loan_amount"]:
            reasons.append("Owner net worth does not lower repayment risk when operating cash flow cannot cover debt service.")
    elif c["annual_business_profit"] <= 0 or stressed_dscr < 1.0:
        risk_classification = "Elevated Risk (Thin Profitability / Stress-Test Vulnerability)"
        reasons.append(f"Under a 20% cash-flow downturn, stressed DSCR drops to {stressed_dscr:.2f}x (< 1.0x) or annual profit is non-positive.")
    elif dscr >= 1.40 and stressed_dscr >= 1.10 and c["business_operating_duration"] >= 2.0 and profit_margin >= 0.05:
        risk_classification = "Low Risk (Strong Cash-Flow Coverage & Operating History)"
        reasons.append(f"Base DSCR={dscr:.2f}x and stressed DSCR={stressed_dscr:.2f}x remain above 1.10x with positive profitability.")
        if collateral_cov >= 0.50:
            reasons.append(f"Collateral provides {collateral_cov * 100:.1f}% recovery cushion.")
    else:
        risk_classification = "Moderate Risk (Commercial Monitoring Recommended)"
        reasons.append("Adequate base DSCR, but moderate operating duration, leverage, or collateral coverage warrants periodic review.")

    return {
        "loan_category": "business",
        "stage": "Stage 2: Business Repayment Risk Analysis",
        "assessment_type": "RULE_BASED_ASSESSMENT",
        "assessment_label": "Rule-Based Business Repayment Risk Assessment (Non-ML)",
        "ml_prediction_used": False,
        "eligible_for_assessment": True,
        "risk_classification": risk_classification,
        "business_profile": {
            "business_name": c["business_name"],
            "business_type": c["business_type"],
            "operating_duration_years": c["business_operating_duration"],
            "requested_loan_amount": round(c["requested_loan_amount"], 2),
        },
        "risk_metrics": {
            "annualized_cash_flow": round(annual_cf, 2),
            "existing_total_liabilities": round(total_existing_liab, 2),
            "estimated_total_annual_debt_service": round(total_annual_ds, 2),
            "base_dscr": round(dscr, 3),
            "stressed_dscr_minus_20pct": round(stressed_dscr, 3),
            "profit_margin_pct": round(profit_margin * 100.0, 2),
            "owner_net_worth": round(c["owner_net_worth"], 2),
            "collateral_coverage_ratio": round(collateral_cov, 3),
        },
        "reasons": reasons,
    }


# ==============================================================================
# Unified Platform Assessment Entrypoint (Stage 1 + Stage 2 Combined View)
# ==============================================================================

def run_full_category_assessment(
    loan_category: str,
    application: dict,
    stage1_model=None,
    stage1_metadata=None,
    stage2_model=None,
    stage2_metadata=None,
    run_stage2_even_if_rejected: bool = True,
) -> dict:
    """
    Execute both Stage 1 and Stage 2 for the selected loan category using the exact
    notebook assessment functions, keeping all three pathways strictly separate.
    """
    cat = (loan_category or "").strip().lower()

    if cat in {"student", "education", "education_financing"}:
        s1 = assess_student_loan_stage1(application)
        s2 = assess_student_repayment_risk_stage2(application) if s1.get("eligible_for_assessment") else None
        is_high_risk = bool(s2 and "High Risk" in s2.get("risk_classification", ""))
        return {
            "loan_category": "student",
            "category_display": "Education Financing",
            "ml_prediction_used": False,
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "eligible_for_assessment": s1.get("eligible_for_assessment", False),
            "overall_outcome": s1.get("approval_decision"),
            "risk_classification": s2.get("risk_classification") if s2 else s1.get("approval_decision"),
            "risk_bucket": "High Risk" if is_high_risk else ("Moderate Risk" if s2 and "Moderate" in s2.get("risk_classification", "") else "Low Risk"),
            "stage1": s1,
            "stage2": s2,
            "shap_explanations": None,
            "validation_errors": s1.get("validation_errors", []),
        }

    if cat in {"personal", "regular_personal", "personal_lending"}:
        s1 = evaluate_regular_personal_loan_stage1(
            application,
            include_stage2_if_available=True,
            stage1_model=stage1_model,
            stage1_metadata=stage1_metadata,
            stage2_model=stage2_model,
            stage2_metadata=stage2_metadata,
            include_shap=True,
        )
        if not s1.get("eligible_for_assessment"):
            return {
                "loan_category": "personal",
                "category_display": "Personal & Consumer Lending",
                "ml_prediction_used": True,
                "assessment_type": "ML_PREDICTION",
                "eligible_for_assessment": False,
                "overall_outcome": "VALIDATION_ERROR",
                "risk_classification": "N/A",
                "risk_bucket": "High Risk",
                "stage1": s1,
                "stage2": None,
                "shap_explanations": None,
                "validation_errors": s1.get("validation_errors", []),
            }

        # Run Stage 2 directly if Stage 1 rejected and caller wants full analyst visibility
        s2_out = s1.get("stage2_ml_output")
        s2_shap = s1.get("stage2_shap")
        s2_full = None
        if s2_out is None and run_stage2_even_if_rejected:
            s2_full = evaluate_regular_personal_loan_stage2(
                application,
                stage2_model=stage2_model,
                stage2_metadata=stage2_metadata,
                include_shap=True,
            )
            s2_out = s2_full.get("stage2_ml_output")
            s2_shap = s2_full.get("stage2_shap")

        s1_decision = s1.get("approval_decision", "REJECTED")
        if s2_out:
            cutoff = s2_out.get("cost_optimized_default_cutoff", 0.17)
            prob_def = s2_out.get("default_risk_probability", 0.0)
            is_high_risk = prob_def >= cutoff
            risk_cls = "High Risk (Default Warning)" if is_high_risk else "Low Risk (Approve Repayment)"
            risk_bucket = "High Risk" if is_high_risk else "Low Risk"
        else:
            risk_cls = "Not Evaluated"
            risk_bucket = "High Risk" if s1_decision == "REJECTED" else "Low Risk"

        if s1_decision == "REJECTED":
            overall = "REJECTED (Stage 1 ML Sanction Declined)"
        elif risk_bucket == "High Risk":
            overall = "CONDITIONALLY APPROVED (High Repayment Risk)"
        else:
            overall = "APPROVED (Low Repayment Risk)"

        return {
            "loan_category": "personal",
            "category_display": "Personal & Consumer Lending",
            "ml_prediction_used": True,
            "assessment_type": "ML_PREDICTION",
            "eligible_for_assessment": True,
            "overall_outcome": overall,
            "risk_classification": risk_cls,
            "risk_bucket": risk_bucket,
            "stage1": s1,
            "stage2": s2_full or ({"stage2_ml_output": s2_out, "risk_classification": risk_cls} if s2_out else None),
            "shap_explanations": {
                "stage1": s1.get("stage1_shap"),
                "stage2": s2_shap,
            },
            "validation_errors": [],
        }

    if cat in {"business", "high_value", "business_commercial"}:
        s1 = assess_business_loan_stage1(application)
        s2 = assess_business_repayment_risk_stage2(application) if s1.get("eligible_for_assessment") else None
        risk_cls = s2.get("risk_classification") if s2 else s1.get("approval_decision")
        if risk_cls and ("High Risk" in risk_cls or "REJECTED" in str(s1.get("approval_decision", ""))):
            risk_bucket = "High Risk"
        elif risk_cls and ("Elevated" in risk_cls or "Moderate" in risk_cls):
            risk_bucket = "Moderate Risk"
        else:
            risk_bucket = "Low Risk"

        return {
            "loan_category": "business",
            "category_display": "Business & Commercial Financing",
            "ml_prediction_used": False,
            "assessment_type": "RULE_BASED_ASSESSMENT",
            "eligible_for_assessment": s1.get("eligible_for_assessment", False),
            "overall_outcome": s1.get("approval_decision"),
            "risk_classification": risk_cls,
            "risk_bucket": risk_bucket,
            "stage1": s1,
            "stage2": s2,
            "shap_explanations": None,
            "validation_errors": s1.get("validation_errors", []),
        }

    return {
        "loan_category": cat,
        "eligible_for_assessment": False,
        "overall_outcome": "INVALID_LOAN_CATEGORY",
        "validation_errors": [f"Unsupported loan_category {loan_category!r}. Use 'student', 'personal', or 'business'."],
    }
