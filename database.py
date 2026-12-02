"""
MySQL persistence, CRUD operations, demonstration dataset management, and
genuine historical LendingClub analytics summaries for the Loan Risk Platform.

Strictly separates:
1. Genuine historical LendingClub summary statistics (Personal & Consumer Lending)
2. Real analyst-submitted assessment records (is_demo = 0)
3. Clearly labelled demonstration records (is_demo = 1)
"""

import json
import os
import uuid
from datetime import datetime, timezone
from urllib.parse import urlparse, unquote

import mysql.connector
from mysql.connector import Error as MySQLError
from mysql.connector import pooling


class DatabaseError(RuntimeError):
    """Raised when MySQL is unconfigured or unreachable."""


_POOL = None
_POOL_SIGNATURE = None

# ==============================================================================
# Genuine Historical LendingClub Statistics (Derived from ps.csv, 1,048,575 rows)
# ==============================================================================

HISTORICAL_LENDINGCLUB_ANALYTICS = {
    "source_note": (
        "Genuine historical LendingClub dataset (ps.csv: 1,048,575 personal/consumer loan records; "
        "629,013 resolved/delinquent records excluding 419,550 in-progress 'Current' loans). "
        "Does NOT contain student or commercial business portfolios."
    ),
    "dataset_overview": {
        "total_records": 1048575,
        "resolved_records": 629013,
        "fully_paid_count": 482595,
        "non_repayment_count": 146418,
        "historical_default_rate_pct": 23.28,
        "current_in_progress_count": 419550,
    },
    "four_status_groups": [
        {"group": "0 - Fully Paid", "count": 482595, "pct_of_resolved": 76.72, "outcome": "Repaid"},
        {"group": "1 - Charged Off / Default", "count": 129208, "pct_of_resolved": 20.54, "outcome": "Non-Repayment"},
        {"group": "2 - Late Payment", "count": 12983, "pct_of_resolved": 2.06, "outcome": "Non-Repayment"},
        {"group": "3 - In Grace Period", "count": 4227, "pct_of_resolved": 0.67, "outcome": "Non-Repayment"},
    ],
    "state_wise": [
        {"state": "CA", "applications": 141334, "avg_loan_amnt": 15573.99, "resolved_count": 88396, "non_repayment_rate_pct": 22.88},
        {"state": "TX", "applications": 87000, "avg_loan_amnt": 15942.85, "resolved_count": 52163, "non_repayment_rate_pct": 23.39},
        {"state": "NY", "applications": 85432, "avg_loan_amnt": 15065.84, "resolved_count": 50486, "non_repayment_rate_pct": 26.11},
        {"state": "FL", "applications": 75263, "avg_loan_amnt": 14572.37, "resolved_count": 45358, "non_repayment_rate_pct": 24.94},
        {"state": "IL", "applications": 42590, "avg_loan_amnt": 15710.72, "resolved_count": 24213, "non_repayment_rate_pct": 21.32},
        {"state": "NJ", "applications": 38048, "avg_loan_amnt": 16096.11, "resolved_count": 22019, "non_repayment_rate_pct": 24.67},
        {"state": "PA", "applications": 35678, "avg_loan_amnt": 14983.37, "resolved_count": 21177, "non_repayment_rate_pct": 24.33},
        {"state": "OH", "applications": 35529, "avg_loan_amnt": 14482.08, "resolved_count": 20793, "non_repayment_rate_pct": 23.86},
        {"state": "GA", "applications": 34614, "avg_loan_amnt": 15547.90, "resolved_count": 20462, "non_repayment_rate_pct": 21.50},
        {"state": "NC", "applications": 29435, "avg_loan_amnt": 15061.27, "resolved_count": 17971, "non_repayment_rate_pct": 24.12},
        {"state": "VA", "applications": 29044, "avg_loan_amnt": 16366.79, "resolved_count": 17468, "non_repayment_rate_pct": 23.17},
        {"state": "MI", "applications": 27937, "avg_loan_amnt": 14487.43, "resolved_count": 17059, "non_repayment_rate_pct": 23.10},
    ],
    "purpose_distribution": [
        {"purpose": "Debt Consolidation", "raw_key": "debt_consolidation", "count": 594793},
        {"purpose": "Credit Card", "raw_key": "credit_card", "count": 242358},
        {"purpose": "Home Improvement", "raw_key": "home_improvement", "count": 72312},
        {"purpose": "Other", "raw_key": "other", "count": 62426},
        {"purpose": "Major Purchase", "raw_key": "major_purchase", "count": 22838},
        {"purpose": "Medical", "raw_key": "medical", "count": 12668},
        {"purpose": "Vehicle Loan (Car)", "raw_key": "car", "count": 10506},
        {"purpose": "Small Business", "raw_key": "small_business", "count": 9767},
        {"purpose": "Vacation & Moving", "raw_key": "vacation_moving", "count": 14585},
        {"purpose": "House & Renewable", "raw_key": "house_renewable", "count": 6310},
    ],
    "yearly_trends": [
        {"year": "2015", "resolved_count": 377796, "non_repayment_rate_pct": 20.66},
        {"year": "2016", "resolved_count": 117478, "non_repayment_rate_pct": 24.95},
        {"year": "2017", "resolved_count": 94820, "non_repayment_rate_pct": 29.07},
        {"year": "2018", "resolved_count": 38919, "non_repayment_rate_pct": 29.51},
    ],
    "risk_factors": [
        {
            "factor": "High Interest Rate (> 15%)",
            "category": "Pricing / Credit Tier",
            "historical_count": 176121,
            "historical_frequency_pct": 28.00,
            "observed_non_repayment_pct": 39.83,
            "stage2_xgb_gain_importance": 0.3847,
        },
        {
            "factor": "High DTI (> 25%)",
            "category": "Debt Burden",
            "historical_count": 157093,
            "historical_frequency_pct": 24.97,
            "observed_non_repayment_pct": 30.32,
            "stage2_xgb_gain_importance": None,
        },
        {
            "factor": "Low Income vs Loan (> 30% LTI)",
            "category": "Income Capacity",
            "historical_count": 143978,
            "historical_frequency_pct": 22.89,
            "observed_non_repayment_pct": 32.69,
            "stage2_xgb_gain_importance": None,
        },
        {
            "factor": "Low Annual Income (< $40,000)",
            "category": "Income Capacity",
            "historical_count": 99268,
            "historical_frequency_pct": 15.78,
            "observed_non_repayment_pct": 27.12,
            "stage2_xgb_gain_importance": None,
        },
        {
            "factor": "Large Loan Amount (>= $25,000)",
            "category": "Exposure Size",
            "historical_count": 95171,
            "historical_frequency_pct": 15.13,
            "observed_non_repayment_pct": 26.90,
            "stage2_xgb_gain_importance": None,
        },
    ],
    "stage2_model_feature_importance": [
        {"feature": "int_rate", "label": "Interest Rate (%)", "gain_importance": 0.3847},
        {"feature": "term_months", "label": "Loan Term (Months)", "gain_importance": 0.1836},
        {"feature": "home_ownership_RENT", "label": "Home Ownership: Rent", "gain_importance": 0.0667},
        {"feature": "home_ownership_MORTGAGE", "label": "Home Ownership: Mortgage", "gain_importance": 0.0581},
        {"feature": "mort_acc", "label": "Mortgage Accounts", "gain_importance": 0.0466},
    ],
}

DEMO_SEED_APPLICATIONS = [
    {
        "applicant_name": "Aarav Mehta (Demo)",
        "loan_category": "student",
        "state": "MA",
        "purpose": "education",
        "payload": {
            "course_or_degree": "M.S. Data Science",
            "college_or_university": "Boston Institute of Technology",
            "current_year_of_study": 1,
            "expected_graduation_year": 2027,
            "expected_avg_placement_salary": 85000.0,
            "employment_duration": 0.0,
            "requested_loan_amount": 30000.0,
            "existing_student_liabilities": 2000.0,
            "parent_guardian_employment_status": "Salaried",
            "parent_guardian_annual_income": 95000.0,
            "parent_guardian_financial_support": 18000.0,
            "parent_guardian_is_coapplicant_or_guarantor": True,
        },
    },
    {
        "applicant_name": "Maya Lin (Demo)",
        "loan_category": "student",
        "state": "CA",
        "purpose": "education",
        "payload": {
            "course_or_degree": "B.Tech Computer Science",
            "college_or_university": "State University",
            "current_year_of_study": 2,
            "expected_graduation_year": 2028,
            "expected_avg_placement_salary": 65000.0,
            "employment_duration": 0.0,
            "requested_loan_amount": 25000.0,
            "existing_student_liabilities": 0.0,
            "parent_guardian_employment_status": "Salaried",
            "parent_guardian_annual_income": 80000.0,
            "parent_guardian_financial_support": 12000.0,
            "parent_guardian_is_coapplicant_or_guarantor": False,
        },
    },
    {
        "applicant_name": "Daniel Brooks (Demo)",
        "loan_category": "personal",
        "state": "CA",
        "purpose": "debt_consolidation",
        "payload": {
            "loan_amount": 15000.0,
            "employment_duration": "5 years",
            "debt_to_income_ratio": 14.5,
            "purpose": "debt_consolidation",
            "state": "CA",
            "annual_inc": 75000.0,
            "term": "36 months",
            "int_rate": 10.5,
            "sub_grade": "B2",
            "home_ownership": "MORTGAGE",
            "fico_score": 710.0,
            "revol_util": 30.5,
            "mort_acc": 1.0,
        },
    },
    {
        "applicant_name": "Sophia Ramirez (Demo)",
        "loan_category": "personal",
        "state": "NY",
        "purpose": "car",
        "payload": {
            "loan_amount": 22000.0,
            "employment_duration": "2 years",
            "debt_to_income_ratio": 29.4,
            "purpose": "car",
            "state": "NY",
            "annual_inc": 44000.0,
            "term": "60 months",
            "int_rate": 18.8,
            "sub_grade": "D3",
            "home_ownership": "RENT",
            "fico_score": 655.0,
            "revol_util": 76.0,
            "mort_acc": 0.0,
        },
    },
    {
        "applicant_name": "Apex Precision Mfg LLC (Demo)",
        "loan_category": "business",
        "state": "TX",
        "purpose": "business",
        "payload": {
            "business_name": "Apex Precision Manufacturing LLC",
            "business_type": "Manufacturing",
            "business_operating_duration": 6.5,
            "annual_business_turnover": 1800000.0,
            "annual_business_profit": 260000.0,
            "monthly_cash_flow": 28000.0,
            "owner_net_worth": 950000.0,
            "existing_business_liabilities": 180000.0,
            "existing_personal_liabilities": 40000.0,
            "available_collateral": {"description": "Industrial CNC Machinery & Warehouse", "estimated_value": 300000.0},
            "requested_loan_amount": 350000.0,
        },
    },
    {
        "applicant_name": "Overleveraged Ventures Inc (Demo)",
        "loan_category": "business",
        "state": "FL",
        "purpose": "business",
        "payload": {
            "business_name": "Overleveraged Ventures Inc",
            "business_type": "Retail",
            "business_operating_duration": 4.0,
            "annual_business_turnover": 500000.0,
            "annual_business_profit": 25000.0,
            "monthly_cash_flow": 6000.0,
            "owner_net_worth": 800000.0,
            "existing_business_liabilities": 600000.0,
            "existing_personal_liabilities": 250000.0,
            "available_collateral": 100000.0,
            "requested_loan_amount": 250000.0,
        },
    },
]

APPLICATIONS_TABLE_DDL = """
CREATE TABLE IF NOT EXISTS applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    record_code VARCHAR(64) NOT NULL UNIQUE,
    applicant_name VARCHAR(255) NOT NULL,
    loan_category VARCHAR(50) NOT NULL,
    state VARCHAR(16) NULL,
    purpose VARCHAR(100) NULL,
    requested_amount DOUBLE NOT NULL,
    input_json LONGTEXT NOT NULL,
    result_json LONGTEXT NOT NULL,
    overall_outcome VARCHAR(255) NOT NULL,
    risk_classification VARCHAR(255) NOT NULL,
    risk_bucket VARCHAR(64) NOT NULL,
    ml_prediction_used TINYINT(1) NOT NULL DEFAULT 0,
    is_demo TINYINT(1) NOT NULL DEFAULT 0,
    needs_reevaluation TINYINT(1) NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    INDEX idx_applications_category (loan_category),
    INDEX idx_applications_risk (risk_bucket),
    INDEX idx_applications_demo (is_demo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""


def get_mysql_config() -> dict:
    """
    Build MySQL connection configuration strictly from environment variables.
    Supports either MYSQL_URL / DATABASE_URL or individual MYSQL_* variables.
    """
    raw_url = os.getenv("MYSQL_URL") or os.getenv("DATABASE_URL")
    if raw_url:
        parsed = urlparse(raw_url)
        if not parsed.scheme.startswith("mysql"):
            raise DatabaseError("DATABASE_URL / MYSQL_URL must start with mysql://")
        cfg = {
            "host": parsed.hostname or "127.0.0.1",
            "port": parsed.port or 3306,
            "user": unquote(parsed.username or ""),
            "password": unquote(parsed.password or ""),
            "database": parsed.path.lstrip("/") or os.getenv("MYSQL_DATABASE", "verdant_credit"),
        }
    else:
        user = os.getenv("MYSQL_USER", "").strip()
        if not user:
            raise DatabaseError(
                "MySQL credentials are not configured. Set MYSQL_HOST, MYSQL_PORT, MYSQL_USER, "
                "MYSQL_PASSWORD, and MYSQL_DATABASE (or MYSQL_URL / DATABASE_URL)."
            )
        cfg = {
            "host": os.getenv("MYSQL_HOST", "127.0.0.1").strip(),
            "port": int(os.getenv("MYSQL_PORT", "3306")),
            "user": user,
            "password": os.getenv("MYSQL_PASSWORD", ""),
            "database": os.getenv("MYSQL_DATABASE", "verdant_credit").strip(),
        }

    cfg["charset"] = "utf8mb4"
    cfg["use_unicode"] = True
    cfg["connection_timeout"] = int(os.getenv("MYSQL_CONNECT_TIMEOUT", "10"))

    ssl_ca = os.getenv("MYSQL_SSL_CA", "").strip()
    ssl_disabled = os.getenv("MYSQL_SSL_DISABLED", "").strip().lower() in {"1", "true", "yes"}
    if ssl_ca:
        cfg["ssl_ca"] = ssl_ca
        cfg["ssl_verify_cert"] = True
    elif ssl_disabled:
        cfg["ssl_disabled"] = True

    return cfg


def _get_pool():
    """Return or initialize the MySQL connection pool using current env config."""
    global _POOL, _POOL_SIGNATURE
    cfg = get_mysql_config()
    sig = (cfg["host"], cfg["port"], cfg["user"], cfg["database"], cfg.get("ssl_ca"))
    if _POOL is None or _POOL_SIGNATURE != sig:
        try:
            _POOL = pooling.MySQLConnectionPool(
                pool_name="verdant_mysql_pool",
                pool_size=int(os.getenv("MYSQL_POOL_SIZE", "5")),
                pool_reset_session=True,
                **cfg,
            )
            _POOL_SIGNATURE = sig
        except MySQLError as exc:
            raise DatabaseError(f"Failed to initialize MySQL connection pool: {exc}") from exc
    return _POOL


def reset_pool():
    """Reset cached pool (useful after env var updates in tests)."""
    global _POOL, _POOL_SIGNATURE
    _POOL = None
    _POOL_SIGNATURE = None


def get_connection():
    """Obtain an active MySQL connection from the pool with automatic reconnect ping."""
    try:
        conn = _get_pool().get_connection()
        conn.ping(reconnect=True, attempts=2, delay=1)
        return conn
    except MySQLError as exc:
        raise DatabaseError(f"MySQL connection failed: {exc}") from exc


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _row_to_dict(row: dict) -> dict:
    if row is None:
        return None
    d = dict(row)
    d["input_data"] = json.loads(d.pop("input_json"))
    d["result_data"] = json.loads(d.pop("result_json"))
    d["ml_prediction_used"] = bool(d["ml_prediction_used"])
    d["is_demo"] = bool(d["is_demo"])
    d["needs_reevaluation"] = bool(d["needs_reevaluation"])
    return d


def _ensure_database_exists():
    """Create the target MySQL database if MYSQL_AUTO_CREATE_DB is enabled and user has privilege."""
    if os.getenv("MYSQL_AUTO_CREATE_DB", "true").strip().lower() not in {"1", "true", "yes"}:
        return
    cfg = get_mysql_config()
    db_name = cfg.pop("database")
    try:
        conn = mysql.connector.connect(**cfg)
        try:
            cur = conn.cursor()
            safe_db = db_name.replace("`", "")
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{safe_db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            conn.commit()
            cur.close()
        finally:
            conn.close()
    except MySQLError:
        # Hosted providers often pre-create a single database and disallow CREATE DATABASE.
        pass


def init_db(assessor_fn=None):
    """Initialize MySQL schema and seed demo records once if the table is empty."""
    _ensure_database_exists()
    conn = get_connection()
    cur = None
    lock_acquired = False
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(APPLICATIONS_TABLE_DDL)
        conn.commit()

        # Advisory lock prevents duplicate demo seeding across multi-worker startup
        cur.execute("SELECT GET_LOCK('verdant_seed_lock', 5) AS locked")
        lock_row = cur.fetchone()
        lock_acquired = bool(lock_row and lock_row.get("locked") == 1)

        cur.execute("SELECT COUNT(*) AS cnt FROM applications")
        count = cur.fetchone()["cnt"]
        if count == 0 and assessor_fn is not None:
            seed_demo_records(assessor_fn)
    except MySQLError as exc:
        raise DatabaseError(f"Failed to initialize MySQL schema: {exc}") from exc
    finally:
        if cur is not None:
            if lock_acquired:
                try:
                    cur.execute("SELECT RELEASE_LOCK('verdant_seed_lock')")
                    cur.fetchone()
                except Exception:
                    pass
            cur.close()
        conn.close()


def check_db_health() -> dict:
    """Verify live MySQL connectivity without exposing sensitive credentials."""
    try:
        cfg = get_mysql_config()
        conn = get_connection()
        try:
            cur = conn.cursor()
            cur.execute("SELECT 1")
            cur.fetchone()
            cur.close()
        finally:
            conn.close()
        return {"connected": True, "engine": "mysql", "database": cfg["database"], "host": cfg["host"]}
    except Exception as exc:
        return {"connected": False, "engine": "mysql", "error": str(exc)}


def seed_demo_records(assessor_fn):
    """Populate clearly labelled demonstration records evaluated through real assessment functions."""
    for item in DEMO_SEED_APPLICATIONS:
        res = assessor_fn(item["loan_category"], item["payload"])
        create_application(
            applicant_name=item["applicant_name"],
            loan_category=item["loan_category"],
            state=item["state"],
            purpose=item["purpose"],
            input_data=item["payload"],
            result_data=res,
            is_demo=True,
        )


def _extract_amount(loan_category: str, input_data: dict) -> float:
    raw = input_data.get("requested_loan_amount", input_data.get("loan_amount", input_data.get("loan_amnt", 0.0)))
    try:
        return float(str(raw).replace(",", "").replace("$", ""))
    except Exception:
        return 0.0


def create_application(
    applicant_name: str,
    loan_category: str,
    state: str,
    purpose: str,
    input_data: dict,
    result_data: dict,
    is_demo: bool = False,
) -> dict:
    now = _utc_now()
    amount = _extract_amount(loan_category, input_data)
    overall_outcome = str(result_data.get("overall_outcome", "ASSESSED"))
    risk_cls = str(result_data.get("risk_classification", "Unknown"))
    risk_bucket = str(result_data.get("risk_bucket", "Moderate Risk"))
    ml_used = 1 if result_data.get("ml_prediction_used") else 0
    temp_code = f"TEMP-{uuid.uuid4().hex[:16]}"

    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            """
            INSERT INTO applications (
                record_code, applicant_name, loan_category, state, purpose,
                requested_amount, input_json, result_json, overall_outcome,
                risk_classification, risk_bucket, ml_prediction_used,
                is_demo, needs_reevaluation, created_at, updated_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 0, %s, %s)
            """,
            (
                temp_code,
                applicant_name.strip() or "Unnamed Applicant",
                loan_category,
                (state or "").strip().upper() or None,
                (purpose or "").strip().lower() or loan_category,
                amount,
                json.dumps(input_data),
                json.dumps(result_data),
                overall_outcome,
                risk_cls,
                risk_bucket,
                ml_used,
                1 if is_demo else 0,
                now,
                now,
            ),
        )
        new_id = cur.lastrowid
        prefix = "DEMO" if is_demo else "LN"
        code = f"{prefix}-{datetime.now(timezone.utc).year}-{new_id:04d}"
        cur.execute("UPDATE applications SET record_code = %s WHERE id = %s", (code, new_id))
        conn.commit()
        cur.execute("SELECT * FROM applications WHERE id = %s", (new_id,))
        row = cur.fetchone()
        return _row_to_dict(row)
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed to insert application record: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def list_applications(
    search: str = None,
    loan_category: str = None,
    risk_bucket: str = None,
    state: str = None,
    purpose: str = None,
    min_amount: float = None,
    max_amount: float = None,
    include_demo: bool = True,
) -> list:
    query = "SELECT * FROM applications WHERE 1=1"
    params = []

    if not include_demo:
        query += " AND is_demo = 0"
    if search:
        query += " AND (LOWER(applicant_name) LIKE %s OR LOWER(record_code) LIKE %s)"
        s = f"%{search.strip().lower()}%"
        params.extend([s, s])
    if loan_category and loan_category.lower() != "all":
        query += " AND loan_category = %s"
        params.append(loan_category.lower())
    if risk_bucket and risk_bucket.lower() != "all":
        query += " AND LOWER(risk_bucket) = %s"
        params.append(risk_bucket.lower())
    if state and state.lower() != "all":
        query += " AND UPPER(state) = %s"
        params.append(state.upper())
    if purpose and purpose.lower() != "all":
        query += " AND LOWER(purpose) = %s"
        params.append(purpose.lower())
    if min_amount is not None:
        query += " AND requested_amount >= %s"
        params.append(float(min_amount))
    if max_amount is not None:
        query += " AND requested_amount <= %s"
        params.append(float(max_amount))

    query += " ORDER BY id DESC"

    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(query, tuple(params))
        rows = cur.fetchall()
        return [_row_to_dict(r) for r in rows]
    except MySQLError as exc:
        raise DatabaseError(f"Failed to query applications: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def get_application(record_id: int) -> dict:
    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT * FROM applications WHERE id = %s", (record_id,))
        row = cur.fetchone()
        return _row_to_dict(row)
    except MySQLError as exc:
        raise DatabaseError(f"Failed to retrieve application {record_id}: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def update_application_inputs(
    record_id: int,
    applicant_name: str = None,
    state: str = None,
    purpose: str = None,
    updated_inputs: dict = None,
) -> dict:
    """Update editable inputs and mark record as needing re-evaluation."""
    existing = get_application(record_id)
    if not existing:
        return None

    merged_inputs = dict(existing["input_data"])
    if updated_inputs:
        merged_inputs.update(updated_inputs)

    new_name = applicant_name.strip() if applicant_name and applicant_name.strip() else existing["applicant_name"]
    new_state = state.strip().upper() if state and state.strip() else existing["state"]
    new_purpose = purpose.strip().lower() if purpose and purpose.strip() else existing["purpose"]
    new_amount = _extract_amount(existing["loan_category"], merged_inputs)
    now = _utc_now()

    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            """
            UPDATE applications
            SET applicant_name = %s, state = %s, purpose = %s, requested_amount = %s,
                input_json = %s, needs_reevaluation = 1, updated_at = %s
            WHERE id = %s
            """,
            (new_name, new_state, new_purpose, new_amount, json.dumps(merged_inputs), now, record_id),
        )
        conn.commit()
        cur.execute("SELECT * FROM applications WHERE id = %s", (record_id,))
        row = cur.fetchone()
        return _row_to_dict(row)
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed to update application {record_id}: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def save_reevaluation(record_id: int, new_result: dict) -> dict:
    """Persist refreshed assessment result and clear the outdated flag."""
    now = _utc_now()
    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            """
            UPDATE applications
            SET result_json = %s, overall_outcome = %s, risk_classification = %s,
                risk_bucket = %s, ml_prediction_used = %s, needs_reevaluation = 0, updated_at = %s
            WHERE id = %s
            """,
            (
                json.dumps(new_result),
                str(new_result.get("overall_outcome", "ASSESSED")),
                str(new_result.get("risk_classification", "Unknown")),
                str(new_result.get("risk_bucket", "Moderate Risk")),
                1 if new_result.get("ml_prediction_used") else 0,
                now,
                record_id,
            ),
        )
        conn.commit()
        cur.execute("SELECT * FROM applications WHERE id = %s", (record_id,))
        row = cur.fetchone()
        return _row_to_dict(row)
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed to save re-evaluation for {record_id}: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def delete_application(record_id: int) -> bool:
    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM applications WHERE id = %s", (record_id,))
        conn.commit()
        return cur.rowcount > 0
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed to delete application {record_id}: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def clear_history_and_restore_demo(assessor_fn) -> dict:
    """Delete all stored records and restore the labelled demonstration dataset."""
    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM applications")
        conn.commit()
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed to clear applications history: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()

    seed_demo_records(assessor_fn)
    restored = list_applications()
    return {"cleared": True, "restored_demo_count": len(restored)}


def import_records_from_json(json_path: str, deduplicate_demo: bool = True) -> dict:
    """
    Safely import exported application records from a JSON snapshot into MySQL,
    preserving original record_code, timestamps, inputs, and results.
    """
    with open(json_path, "r", encoding="utf-8") as f:
        rows = json.load(f)

    if deduplicate_demo:
        seen_demo_names = set()
        filtered = []
        for r in rows:
            if r.get("is_demo"):
                key = (r.get("applicant_name"), r.get("loan_category"))
                if key in seen_demo_names:
                    continue
                seen_demo_names.add(key)
            filtered.append(r)
        rows = filtered

    inserted = 0
    skipped = 0
    conn = get_connection()
    cur = None
    try:
        cur = conn.cursor()
        for r in rows:
            cur.execute(
                """
                INSERT IGNORE INTO applications (
                    record_code, applicant_name, loan_category, state, purpose,
                    requested_amount, input_json, result_json, overall_outcome,
                    risk_classification, risk_bucket, ml_prediction_used,
                    is_demo, needs_reevaluation, created_at, updated_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    r["record_code"],
                    r["applicant_name"],
                    r["loan_category"],
                    r.get("state"),
                    r.get("purpose"),
                    float(r["requested_amount"]),
                    r["input_json"] if isinstance(r.get("input_json"), str) else json.dumps(r["input_data"]),
                    r["result_json"] if isinstance(r.get("result_json"), str) else json.dumps(r["result_data"]),
                    r["overall_outcome"],
                    r["risk_classification"],
                    r["risk_bucket"],
                    1 if r.get("ml_prediction_used") else 0,
                    1 if r.get("is_demo") else 0,
                    1 if r.get("needs_reevaluation") else 0,
                    r["created_at"],
                    r["updated_at"],
                ),
            )
            if cur.rowcount > 0:
                inserted += 1
            else:
                skipped += 1
        conn.commit()
        return {"inserted": inserted, "skipped": skipped, "total_source": len(rows)}
    except MySQLError as exc:
        conn.rollback()
        raise DatabaseError(f"Failed importing records from JSON: {exc}") from exc
    finally:
        if cur is not None:
            cur.close()
        conn.close()


def get_dashboard_analytics() -> dict:
    """Return separated overview stats, DB-derived category breakdowns, and genuine historical summaries."""
    records = list_applications(include_demo=True)
    real_records = [r for r in records if not r["is_demo"]]
    demo_records = [r for r in records if r["is_demo"]]

    def _summarize(recs):
        total = len(recs)
        approved = sum(
            1
            for r in recs
            if ("APPROVED" in r["overall_outcome"].upper() or "RECOMMEND" in r["overall_outcome"].upper())
            and "NOT_RECOMMENDED" not in r["overall_outcome"].upper()
        )
        high_risk = sum(1 for r in recs if r["risk_bucket"] == "High Risk")
        return {"total": total, "eligible_or_approved": approved, "high_risk": high_risk}

    cat_labels = {
        "student": "Education Financing",
        "personal": "Personal & Consumer Lending",
        "business": "Business & Commercial Financing",
    }
    category_summary = []
    for cat_key, cat_name in cat_labels.items():
        cat_recs = [r for r in records if r["loan_category"] == cat_key]
        total_c = len(cat_recs)
        high_c = sum(1 for r in cat_recs if r["risk_bucket"] == "High Risk")
        mod_c = sum(1 for r in cat_recs if r["risk_bucket"] == "Moderate Risk")
        low_c = sum(1 for r in cat_recs if r["risk_bucket"] == "Low Risk")
        live_c = sum(1 for r in cat_recs if not r["is_demo"])
        demo_c = sum(1 for r in cat_recs if r["is_demo"])
        category_summary.append({
            "loan_category": cat_key,
            "category_display": cat_name,
            "total_records": total_c,
            "live_records": live_c,
            "demo_records": demo_c,
            "low_risk_count": low_c,
            "moderate_risk_count": mod_c,
            "high_risk_count": high_c,
            "high_risk_rate_pct": round((high_c / total_c) * 100.0, 1) if total_c > 0 else 0.0,
            "data_origin": "Demo + Live Assessments" if live_c > 0 and demo_c > 0 else ("Live Assessments" if live_c > 0 else "Demonstration Records"),
        })

    return {
        "stored_summary": {
            "all_records": _summarize(records),
            "live_records": _summarize(real_records),
            "demo_records": _summarize(demo_records),
        },
        "category_risk_comparison": category_summary,
        "historical_lendingclub": HISTORICAL_LENDINGCLUB_ANALYTICS,
    }
