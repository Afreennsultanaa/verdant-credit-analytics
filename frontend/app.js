/**
 * Verdant Credit Analytics — Frontend Application (React 18 + Recharts + Vanilla API Fetch)
 * Beginner-friendly, modular structure using standard React.createElement (no JSX build step).
 */

(function () {
  "use strict";

  const { useState, useEffect, useMemo, useRef } = React;
  const h = React.createElement;
  const RC = window.Recharts || null;

  // ============================================================================
  // Static Constants & Verified Bank Data (Last Verified: 2026-11-27)
  // ============================================================================

  const US_STATES = [
    "CA", "TX", "NY", "FL", "IL", "NJ", "PA", "OH", "GA", "NC", "VA", "MI",
    "WA", "MA", "AZ", "CO", "MD", "MN", "IN", "TN", "MO", "WI", "OR", "CT"
  ];

  const VERIFIED_BANKS = [
    {
      id: "wellsfargo",
      name: "Wells Fargo",
      shortCode: "WF",
      aprRange: "6.74% – 25.99% APR",
      aprNote: "Published range; lowest rate includes 0.25% autopay relationship discount from a Wells Fargo account.",
      amountRange: "$3,000 – $100,000",
      repaymentTerms: "12–36 mos ($3k–$4,999) · 12–84 mos ($5k–$100k)",
      advantages: [
        "Zero origination fees and zero prepayment penalties",
        "Check personalized rate online with soft credit inquiry",
        "High maximum borrowing limit up to $100,000 for qualified borrowers"
      ],
      restrictions: [
        "Requires an existing Wells Fargo consumer checking/savings account held for at least 12 months",
        "Terms and APR depend on credit profile, amount, and verifiable income"
      ],
      url: "https://www.wellsfargo.com/personal-loans/",
      lastVerified: "2026-12-02",
      accentColor: "#10b981",
    },
    {
      id: "pnc",
      name: "PNC Bank",
      shortCode: "PNC",
      aprRange: "7.99% – 23.94% APR",
      aprNote: "Published range; includes 0.25% autopay discount from an eligible PNC personal checking account.",
      amountRange: "$5,000 – $35,000",
      repaymentTerms: "12 – 60 months",
      advantages: [
        "Fixed monthly payments across 1 to 5 year terms",
        "0.25% rate reduction with automated PNC checking payments",
        "Predictable unsecured structure without collateral requirements"
      ],
      restrictions: [
        "Must hold an eligible PNC personal checking account and be enrolled in PNC Online Banking",
        "Not currently available in Florida (FL); cannot be used for post-secondary education or student loan refinancing"
      ],
      url: "https://www.pnc.com/en/personal-banking/borrowing/personal-loans.html",
      lastVerified: "2026-12-02",
      accentColor: "#34d399",
    },
    {
      id: "usbank",
      name: "U.S. Bank",
      shortCode: "USB",
      aprRange: "9.24% – 24.99% APR",
      aprNote: "Published fixed APR range; lowest rates require strong credit (e.g. 800+), shorter terms, $10k+ amount, and autopay.",
      amountRange: "$1,000 – $50,000 (Clients) · up to $25,000 (Non-Clients)",
      repaymentTerms: "12–84 mos (Clients) · up to 60 mos (Non-Clients)",
      advantages: [
        "$0 origination fees and $0 prepayment penalties",
        "Open to non-U.S. Bank clients (with lower cap) via soft-pull prequalification",
        "Potential same-day funding access for eligible existing banking clients"
      ],
      restrictions: [
        "Non-clients capped at $25,000 and 60-month maximum term",
        "Program availability and maximum limits vary by state and credit/DTI profile"
      ],
      url: "https://www.usbank.com/loans-credit-lines/personal-loans.html",
      lastVerified: "2026-12-02",
      accentColor: "#6ee7b7",
    },
  ];

  const LENDING_PARTNER_DEFAULTS = {
    personal: {
      manual: {
        name: "Manual / Custom",
        available: true,
        interestRate: null,
        termMonths: null,
        note: "Enter your own custom interest rate and loan tenure freely.",
        sourceUrl: null,
        lastVerified: "2026-12-02",
      },
      wellsfargo: {
        name: "Wells Fargo",
        available: true,
        interestRate: 12.5,
        termMonths: 36,
        note: "Published personal loan range: 6.74%–25.99% APR (with 0.25% autopay discount); terms 12–36 mos ($3k–$4,999) or 12–84 mos ($5k–$100k). Indicative only; subject to existing 12-month customer eligibility & underwriting.",
        sourceUrl: "https://www.wellsfargo.com/personal-loans/",
        lastVerified: "2026-12-02",
      },
      pnc: {
        name: "PNC Bank",
        available: true,
        interestRate: 13.5,
        termMonths: 36,
        note: "Published personal loan range: 7.99%–23.94% APR (includes 0.25% autopay discount); fixed terms 12–60 mos ($5k–$35k). Indicative only; requires eligible PNC checking account and excludes FL.",
        sourceUrl: "https://www.pnc.com/en/personal-banking/borrowing/personal-loans.html",
        lastVerified: "2026-12-02",
      },
      usbank: {
        name: "U.S. Bank",
        available: true,
        interestRate: 14.5,
        termMonths: 36,
        note: "Published personal loan range: 9.24%–24.99% APR; terms 12–84 mos for clients ($1k–$50k) or up to 60 mos for non-clients (up to $25k). Indicative only; final rate depends on underwriting.",
        sourceUrl: "https://www.usbank.com/loans-credit-lines/personal-loans.html",
        lastVerified: "2026-12-02",
      },
    },
    student: {
      manual: {
        name: "Manual / Custom",
        available: true,
        interestRate: null,
        termMonths: null,
        note: "Enter your own custom student loan interest rate and repayment tenure.",
        sourceUrl: null,
        lastVerified: "2026-12-02",
      },
      wellsfargo: {
        name: "Wells Fargo",
        available: false,
        interestRate: null,
        termMonths: null,
        note: "Wells Fargo exited private student lending and no longer accepts new student loan applications. No active rate or term populated—enter custom terms manually.",
        sourceUrl: "https://www.wellsfargo.com/",
        lastVerified: "2026-12-02",
      },
      pnc: {
        name: "PNC Bank",
        available: false,
        interestRate: null,
        termMonths: null,
        note: "PNC Bank discontinued accepting new PNC Solution Loan and education refinance applications. No active rate or term populated—enter custom terms manually.",
        sourceUrl: "https://www.pnc.com/en/personal-banking/borrowing/student-lending.html",
        lastVerified: "2026-12-02",
      },
      usbank: {
        name: "U.S. Bank",
        available: false,
        interestRate: null,
        termMonths: null,
        note: "U.S. Bank discontinued originating new student loans. No active rate or term populated—enter custom terms manually.",
        sourceUrl: "https://www.usbank.com/",
        lastVerified: "2026-12-02",
      },
    },
    business: {
      manual: {
        name: "Manual / Custom",
        available: true,
        interestRate: null,
        termMonths: null,
        note: "Enter your own custom commercial interest rate and loan tenure.",
        sourceUrl: null,
        lastVerified: "2026-12-02",
      },
      wellsfargo: {
        name: "Wells Fargo",
        available: true,
        interestRate: null,
        termMonths: null,
        note: "Wells Fargo BusinessLine / Prime Line / SBA programs use variable Prime-tied or custom-underwritten rates rather than a fixed public term-loan APR table. Enter your quoted rate and tenure manually.",
        sourceUrl: "https://www.wellsfargo.com/biz/loans-and-lines/",
        lastVerified: "2026-12-02",
      },
      pnc: {
        name: "PNC Bank",
        available: true,
        interestRate: null,
        termMonths: null,
        note: "PNC Bank customizes small business term loan rates and repayment periods based on cash flow, credit history, and collateral without fixed public APR schedules. Enter your quoted rate and tenure manually.",
        sourceUrl: "https://www.pnc.com/en/small-business/borrowing.html",
        lastVerified: "2026-12-02",
      },
      usbank: {
        name: "U.S. Bank",
        available: true,
        interestRate: null,
        termMonths: 60,
        note: "U.S. Bank Quick Loans offer terms up to 84 mos (secured up to $250k; 60 mos populated as editable default) or up to 48 mos (unsecured up to $50k). U.S. Bank does not publicly publish business Quick Loan APRs online—enter rate manually.",
        sourceUrl: "https://www.usbank.com/business-banking/business-lending/quick-loans.html",
        lastVerified: "2026-12-02",
      },
    },
  };

  const MAP_BAND_COLORS = {
    low: "#10b981",
    moderate: "#eab308",
    elevated: "#f97316",
    high: "#ef4444",
    insufficient: "#4b5563",
  };

  const DASHBOARD_FAQS = [
    {
      q: "1. How does Verdant Credit Analytics assess loan applications?",
      a: "Applications are routed strictly by loan category: Personal & Consumer Lending uses the trained Stage 1 and Stage 2 XGBoost models, while Education Financing and Business & Commercial Financing use separate rule-based financial engines tailored to their respective cash-flow and backing profiles.",
    },
    {
      q: "2. What is the difference between Stage 1 and Stage 2?",
      a: "For Personal & Consumer Lending, Stage 1 is a 60-feature Loan Sanction Classifier that estimates initial approval vs. rejection eligibility. Stage 2 is a 22-feature binary Payment Risk Analyzer that estimates repayment success vs. delinquency/default risk using a cost-optimized 17% default cutoff. For Student and Business loans, Stage 1 evaluates eligibility and sanction viability while Stage 2 evaluates repayment capacity and stress risk.",
    },
    {
      q: "3. What do the risk classifications mean?",
      a: "Low Risk indicates manageable debt obligations and favorable model or DSCR/backing coverage. Moderate Risk signals borderline ratios or missing buffers that warrant manual underwriting review. High Risk indicates elevated predicted default probability (>= 17% in Stage 2 ML) or insufficient cash-flow/co-applicant repayment capacity.",
    },
    {
      q: "4. How does student loan assessment work?",
      a: "Student applications accept employment duration = 0.0 as valid for eligibility. Instead of forcing students through salaried personal-loan ML features, the rule-based engine distinguishes assessment eligibility from sanction approval, verifies active enrollment, checks parent/guardian co-applicant status and committed financial support, and never auto-approves solely on parent income.",
    },
    {
      q: "5. How is business financing evaluated?",
      a: "Business & Commercial requests are evaluated via a separate rule-based financial engine without personal-loan range caps. It examines operating duration, annual turnover, profitability, annualized monthly cash flow, combined business + personal liabilities, Debt Service Coverage Ratio (DSCR), a -20% cash-flow stress test, and optional collateral—while never treating owner net worth alone as proof of repayment capacity.",
    },
    {
      q: "6. What does the US state risk map represent?",
      a: "The US choropleth map displays state-level historical default rates from the original LendingClub accepted-loan dataset (ps.csv). It measures Charged Off + Default loans divided by resolved outcomes (Fully Paid + Charged Off + Default), excluding Current, In Grace Period, and Late loans from the denominator. States with fewer than 100 resolved loans (such as Iowa, which has 0 rows in ps.csv) are shaded grey as Insufficient Data.",
    },
    {
      q: "7. Where does the historical state-wise data come from?",
      a: "All map statistics come exclusively from the pre-aggregated original LendingClub dataset file (ps.csv, 1,048,575 personal/consumer loan rows) generated via an isolated preprocessing script into static JSON. It does NOT read from the MySQL applications table and represents historical project data rather than current nationwide US lending statistics.",
    },
    {
      q: "8. Does a low-risk prediction guarantee loan approval?",
      a: "No. Automated model scores and rule-based assessments are decision-support tools based on historical patterns and declared inputs. Final credit approval always depends on lender underwriting, document verification, credit bureau checks, and regulatory eligibility.",
    },
    {
      q: "9. What is the difference between a simulated estimate and an actual ML prediction?",
      a: "Simulators run deterministic JavaScript math (EMI affordability and DSCR cash-flow formulas) instantly in your browser with zero backend or ML model calls. Actual ML predictions run on the FastAPI backend through the trained Stage 1 (60-feature) and Stage 2 (22-feature) XGBoost pipelines with TreeSHAP explanations.",
    },
  ];

  const FIELD_TOOLTIPS = {
    dti: "Debt-to-Income Ratio (DTI): Percentage of gross monthly income used for monthly debt payments. Formula: (Monthly Debt Payments / Gross Monthly Income) × 100.",
    employment_duration_student: "Student Employment Duration: Enter 0.0 if you are not currently employed. Unlike regular personal loans, 0.0 is accepted as valid for enrolled students.",
    parent_support: "Parent / Guardian Financial Support: Annual USD commitment toward education or loan servicing. Parent income alone never triggers automatic approval.",
    placement_salary: "Expected Average Placement Salary (Optional): Used as a conservative post-graduation debt burden check in Stage 2; does not replace current backing.",
    fico_score: "FICO Credit Score: Standard 300–850 creditworthiness score summarizing credit history, payment punctuality, and credit age.",
    revol_util: "Revolving Utilization (%): Share of available credit-card limits currently in use. Lower percentages (under 30%) generally indicate lower credit strain.",
    sub_grade: "Credit Subgrade (A1–G5): Historical LendingClub risk pricing tier from A1 (lowest risk/rate) to G5 (highest risk/rate).",
    dscr: "DSCR (Debt Service Coverage Ratio): Measures whether operating cash flow covers debt payments. Formula: Annualized Cash Flow / Total Annual Debt Service.",
    net_worth: "Owner Net Worth: Personal assets minus liabilities. Acts as a balance-sheet buffer, but NEVER substitutes for positive cash-flow repayment capacity.",
    collateral: "Available Collateral (Optional): Verifiable business assets pledged as security. Reduces uncovered loss exposure but cannot replace repayment cash flow.",
  };

  // ============================================================================
  // Formatting & Utility Helpers
  // ============================================================================

  function fmtMoney(val) {
    const n = Number(val);
    if (Number.isNaN(n)) return "$0.00";
    return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  }

  function fmtInt(val) {
    const n = Number(val);
    if (Number.isNaN(n)) return "0";
    return Math.round(n).toLocaleString("en-US");
  }

  function riskBadgeStyle(bucket) {
    const b = (bucket || "").toLowerCase();
    if (b.includes("high")) {
      return "bg-rose-950/70 text-rose-300 border border-rose-500/40";
    }
    if (b.includes("moderate")) {
      return "bg-amber-950/70 text-amber-300 border border-amber-500/40";
    }
    return "bg-emerald-950/80 text-emerald-300 border border-emerald-500/40";
  }

  function downloadCsv(records) {
    if (!records || !records.length) return;
    const headers = [
      "Record ID", "Applicant Name", "Category", "Data Origin", "State", "Purpose",
      "Requested Amount", "Overall Outcome", "Risk Classification", "Risk Bucket",
      "ML Prediction Used", "Needs Re-evaluation", "Updated At"
    ];
    const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = records.map((r) => [
      r.record_code,
      r.applicant_name,
      r.loan_category,
      r.is_demo ? "DEMO" : "LIVE",
      r.state || "",
      r.purpose || "",
      r.requested_amount,
      r.overall_outcome,
      r.risk_classification,
      r.risk_bucket,
      r.ml_prediction_used ? "Yes (XGBoost)" : "No (Rule-Based)",
      r.needs_reevaluation ? "Yes" : "No",
      r.updated_at,
    ].map(escapeCell).join(","));
    const csv = [headers.map(escapeCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `verdant_loan_records_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ============================================================================
  // Small Reusable UI Components
  // ============================================================================

  function InfoTooltip({ text }) {
    const [open, setOpen] = useState(false);
    return h("span", {
      className: `info-tip-wrap ml-1.5 ${open ? "open" : ""}`,
      onMouseLeave: () => setOpen(false),
    },
      h("button", {
        type: "button",
        "aria-label": "Field explanation",
        onClick: () => setOpen((v) => !v),
        className: "w-4 h-4 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold inline-flex items-center justify-center hover:bg-emerald-800/60",
      }, "i"),
      h("span", { className: "info-tip-box" }, text)
    );
  }

  function FieldLabel({ label, tooltip, required }) {
    return h("label", { className: "block text-xs font-medium text-[#b5cabf] mb-1.5 flex items-center" },
      h("span", null, label),
      required && h("span", { className: "text-emerald-400 ml-1" }, "*"),
      tooltip && h(InfoTooltip, { text: tooltip })
    );
  }

  function AnimatedCounter({ value, suffix = "", prefix = "", decimals = 0 }) {
    const [display, setDisplay] = useState(0);
    useEffect(() => {
      const target = Number(value) || 0;
      const start = 0;
      const duration = 650;
      const t0 = performance.now();
      let raf;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplay(start + (target - start) * eased);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }, [value]);

    const formatted = decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("en-US");
    return h("span", { className: "tabular-nums" }, `${prefix}${formatted}${suffix}`);
  }

  function TypingHeadline({ phrases }) {
    const [idx, setIdx] = useState(0);
    const [text, setText] = useState("");
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
      const full = phrases[idx % phrases.length];
      const timer = setTimeout(() => {
        if (!deleting && text.length < full.length) {
          setText(full.slice(0, text.length + 1));
        } else if (!deleting && text.length === full.length) {
          setTimeout(() => setDeleting(true), 2000);
        } else if (deleting && text.length > 0) {
          setText(full.slice(0, text.length - 1));
        } else {
          setDeleting(false);
          setIdx((i) => (i + 1) % phrases.length);
        }
      }, deleting ? 24 : 44);
      return () => clearTimeout(timer);
    }, [text, deleting, idx, phrases]);

    return h("span", { className: "typing-cursor text-emerald-300" }, text);
  }

  // ============================================================================
  // Chart Components (Recharts Primary + Clean Tooltip Styling)
  // ============================================================================

  const CHART_TOOLTIP_STYLE = {
    backgroundColor: "#0a1912",
    border: "1px solid rgba(52, 211, 153, 0.35)",
    borderRadius: "8px",
    color: "#f2f6f3",
    fontSize: "12px",
  };

  function Stage2BinaryDonut({ fullPayProb, defaultProb }) {
    const data = [
      { name: "Class 1: Full Payment Success", value: Number((fullPayProb * 100).toFixed(2)), fill: "#10b981" },
      { name: "Class 0: High Risk / Delinquent", value: Number((defaultProb * 100).toFixed(2)), fill: "#f43f5e" },
    ];

    if (RC && RC.ResponsiveContainer) {
      return h("div", { className: "w-full h-56" },
        h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
          h(RC.PieChart, null,
            h(RC.Pie, {
              data,
              dataKey: "value",
              nameKey: "name",
              cx: "50%",
              cy: "50%",
              innerRadius: 54,
              outerRadius: 82,
              paddingAngle: 3,
              stroke: "none",
            }, data.map((entry, idx) => h(RC.Cell, { key: idx, fill: entry.fill }))),
            h(RC.Tooltip, { contentStyle: CHART_TOOLTIP_STYLE, formatter: (v) => `${v}%` }),
            h(RC.Legend, { wrapperStyle: { fontSize: "12px", color: "#cde0d5" } })
          )
        )
      );
    }

    return h("div", { className: "space-y-2 py-4" },
      data.map((d) => h("div", { key: d.name, className: "text-xs" },
        h("div", { className: "flex justify-between mb-1" }, h("span", null, d.name), h("span", { className: "font-mono" }, `${d.value}%`)),
        h("div", { className: "h-2.5 bg-black/50 rounded-full overflow-hidden" },
          h("div", { className: "h-full rounded-full", style: { width: `${d.value}%`, backgroundColor: d.fill } })
        )
      ))
    );
  }

  function ShapHorizontalBars({ shapData, title }) {
    if (!shapData || !shapData.available || !shapData.top_features || !shapData.top_features.length) {
      return null;
    }
    const feats = shapData.top_features;
    const maxAbs = Math.max(...feats.map((f) => Math.abs(f.shap_value)), 0.05);

    return h("div", { className: "glass-panel rounded-xl p-4 space-y-3" },
      h("div", { className: "flex flex-wrap items-center justify-between gap-2" },
        h("h4", { className: "text-sm font-semibold text-[#f2f6f3]" }, title || "Native XGBoost TreeSHAP Contributions"),
        h("span", { className: "text-[11px] font-mono text-emerald-300 bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-500/30" },
          "Native pred_contribs=True"
        )
      ),
      h("div", { className: "space-y-2.5" },
        feats.map((f) => {
          const pos = f.shap_value >= 0;
          const pct = Math.min(100, (Math.abs(f.shap_value) / maxAbs) * 100);
          return h("div", { key: f.feature, className: "space-y-1" },
            h("div", { className: "flex justify-between text-xs gap-2" },
              h("span", { className: "text-[#d5e3db]" }, `${f.label} `, h("span", { className: "text-[#7d978a] font-mono" }, `(${f.feature_value})`)),
              h("span", { className: `font-mono font-medium ${pos ? "text-emerald-400" : "text-rose-400"}` },
                `${pos ? "+" : ""}${f.shap_value.toFixed(4)} → ${f.direction}`
              )
            ),
            h("div", { className: "h-2 rounded-full bg-black/50 overflow-hidden" },
              h("div", {
                className: `h-full rounded-full transition-all duration-500 ${pos ? "bg-emerald-500" : "bg-rose-500"}`,
                style: { width: `${pct}%` },
              })
            )
          );
        })
      ),
      h("p", { className: "text-[11px] text-[#8ba598] pt-1 border-t border-white/10" }, shapData.disclaimer)
    );
  }

  // ============================================================================
  // Feature 1: Loan Decision Financial Breakdown (Client-Side JS Only)
  // ============================================================================

  function _deriveBreakdownDefaults(assessment, rawInput) {
    const cat = assessment.loan_category;
    const inp = rawInput || {};
    const loanAmount = Number(inp.loan_amount ?? inp.loan_amnt ?? inp.requested_loan_amount ?? 15000) || 0;

    let rate = null;
    let isIllustrativeRate = false;
    if (cat === "personal" && inp.int_rate !== undefined && inp.int_rate !== null && inp.int_rate !== "") {
      rate = Number(String(inp.int_rate).replace("%", ""));
    } else if (cat === "business" && inp.assumed_annual_interest_rate_pct !== undefined && inp.assumed_annual_interest_rate_pct !== null && inp.assumed_annual_interest_rate_pct !== "") {
      rate = Number(inp.assumed_annual_interest_rate_pct);
    } else if (cat === "student" && inp.indicative_interest_rate !== undefined && inp.indicative_interest_rate !== null && inp.indicative_interest_rate !== "") {
      rate = Number(inp.indicative_interest_rate);
    }
    if (rate === null || Number.isNaN(rate)) {
      rate = cat === "student" ? 9.5 : 11.0;
      isIllustrativeRate = true;
    }

    let tenure = 36;
    if (inp.proposed_term_months) {
      tenure = Number(inp.proposed_term_months) || 60;
    } else if (inp.term) {
      const m = String(inp.term).match(/\d+/);
      if (m) tenure = Number(m[0]);
    }

    let monthlyIncome = 0;
    let existingMonthlyDebt = 0;
    if (cat === "personal") {
      monthlyIncome = (Number(inp.annual_inc) || 0) / 12;
      const dti = Number(String(inp.debt_to_income_ratio ?? inp.dti ?? 0).replace("%", "")) || 0;
      existingMonthlyDebt = monthlyIncome * (dti / 100);
    } else if (cat === "business") {
      monthlyIncome = Number(inp.monthly_cash_flow) || 0;
      const totLiab = (Number(inp.existing_business_liabilities) || 0) + (Number(inp.existing_personal_liabilities) || 0);
      existingMonthlyDebt = (totLiab * 0.15) / 12;
    } else {
      // Student: support/annual income or 0 if student currently has 0 income
      monthlyIncome = (Number(inp.parent_guardian_financial_support) || 0) / 12;
      existingMonthlyDebt = ((Number(inp.existing_student_liabilities) || 0) * 0.15) / 12;
    }

    return {
      loanAmount: Math.round(loanAmount * 100) / 100,
      annualInterestRate: Math.round(rate * 100) / 100,
      isIllustrativeRate,
      tenureMonths: tenure,
      monthlyIncome: Math.round(monthlyIncome * 100) / 100,
      existingMonthlyDebt: Math.round(existingMonthlyDebt * 100) / 100,
    };
  }

  function LoanDecisionFinancialBreakdown({ assessment, rawInput }) {
    const overall = String(assessment?.overall_outcome || "").toUpperCase();
    const isAccepted = (overall.includes("APPROVED") || overall.includes("RECOMMEND")) && !overall.includes("NOT_RECOMMENDED");
    const init = useMemo(() => _deriveBreakdownDefaults(assessment, rawInput), [assessment, rawInput]);

    const [rate, setRate] = useState(init.annualInterestRate);
    const [tenure, setTenure] = useState(init.tenureMonths);
    const [monthlyInc, setMonthlyInc] = useState(init.monthlyIncome);
    const [existingDebt, setExistingDebt] = useState(init.existingMonthlyDebt);
    const [maxRatioPct, setMaxRatioPct] = useState(35);

    useEffect(() => {
      setRate(init.annualInterestRate);
      setTenure(init.tenureMonths);
      setMonthlyInc(init.monthlyIncome);
      setExistingDebt(init.existingMonthlyDebt);
    }, [init]);

    const acceptedCalc = useMemo(() => window.LoanSimulators.calculatePersonalAffordability({
      monthlyIncome: monthlyInc,
      requestedAmount: init.loanAmount,
      annualInterestRate: rate,
      tenureMonths: tenure,
      existingMonthlyEmi: existingDebt,
    }), [monthlyInc, init.loanAmount, rate, tenure, existingDebt]);

    const rejectedCalc = useMemo(() => window.LoanSimulators.calculateAffordableBorrowingLimit({
      monthlyIncome: monthlyInc,
      existingMonthlyDebt: existingDebt,
      maxEmiToIncomePct: maxRatioPct,
      annualInterestRate: rate,
      tenureMonths: tenure,
    }), [monthlyInc, existingDebt, maxRatioPct, rate, tenure]);

    const emiPctOfIncome = monthlyInc > 0 ? ((acceptedCalc.monthlyEmi / monthlyInc) * 100).toFixed(2) : null;

    return h("div", { className: "bg-black/35 border border-emerald-500/25 rounded-2xl p-5 space-y-4" },
      h("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3" },
        h("div", null,
          h("h4", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" },
            isAccepted ? "Loan Decision Financial Breakdown (Accepted)" : "Suggested Affordable Borrowing Limit (Declined / Review)"
          ),
          h("p", { className: "text-[11px] text-[#8ba598]" },
            isAccepted
              ? "Calculated client-side in JavaScript using the standard EMI formula from your application inputs."
              : "Affordability Estimate (Client-Side JS Formula — NOT an ML Prediction or Guaranteed Lender Approval)."
          )
        ),
        h("span", {
          className: `text-[10px] font-mono px-2.5 py-1 rounded-full border ${
            init.isIllustrativeRate
              ? "bg-amber-950/70 text-amber-300 border-amber-500/35"
              : "bg-emerald-950/70 text-emerald-300 border-emerald-500/35"
          }`
        }, init.isIllustrativeRate ? "Illustrative Rate Assumption (Editable)" : "JS Financial Estimate")
      ),

      // Editable assumption controls
      h("div", { className: "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 text-xs" },
        h("div", null,
          h(FieldLabel, { label: init.isIllustrativeRate ? "Interest Rate (% Assumed)" : "Annual Interest Rate (%)" }),
          h("input", { type: "number", step: "0.1", min: 0, max: 50, className: "fintech-input text-xs", value: rate, onChange: (e) => setRate(Math.max(0, Number(e.target.value) || 0)) })
        ),
        h("div", null,
          h(FieldLabel, { label: "Tenure (Months)" }),
          h("input", { type: "number", min: 1, max: 360, className: "fintech-input text-xs", value: tenure, onChange: (e) => setTenure(Math.max(1, Math.round(Number(e.target.value) || 1))) })
        ),
        h("div", null,
          h(FieldLabel, { label: "Monthly Income / CF ($)" }),
          h("input", { type: "number", min: 0, className: "fintech-input text-xs", value: monthlyInc, onChange: (e) => setMonthlyInc(Math.max(0, Number(e.target.value) || 0)) })
        ),
        h("div", null,
          h(FieldLabel, { label: "Existing Monthly Debt ($)" }),
          h("input", { type: "number", min: 0, className: "fintech-input text-xs", value: existingDebt, onChange: (e) => setExistingDebt(Math.max(0, Number(e.target.value) || 0)) })
        ),
        !isAccepted && h("div", null,
          h(FieldLabel, { label: `Max EMI/Income (${maxRatioPct}%)` }),
          h("input", { type: "range", min: 15, max: 60, step: 1, className: "emerald-slider mt-2.5", value: maxRatioPct, onChange: (e) => setMaxRatioPct(Number(e.target.value)) })
        )
      ),

      isAccepted
        ? h("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs" },
            [
              ["Estimated Monthly EMI", fmtMoney(acceptedCalc.monthlyEmi)],
              ["Annual Interest Rate", `${Number(rate).toFixed(2)}%${init.isIllustrativeRate ? " (Illustrative)" : ""}`],
              ["Total Interest Payable", fmtMoney(acceptedCalc.totalInterest)],
              ["Total Repayment Amount", fmtMoney(acceptedCalc.totalRepayment)],
              ["Loan Tenure", `${tenure} months`],
              ["Monthly EMI % of Income", emiPctOfIncome !== null ? `${emiPctOfIncome}%` : "N/A ($0 income)"],
              ["Disposable Income After EMI", fmtMoney(acceptedCalc.monthlyDisposableIncome)],
            ].map(([k, v]) =>
              h("div", { key: k, className: "bg-[#08150f] border border-white/10 rounded-xl p-3" },
                h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                h("div", { className: "font-mono font-semibold text-[#f2f6f3] mt-0.5" }, v)
              )
            )
          )
        : h("div", { className: "space-y-3" },
            h("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs" },
              [
                ["Suggested Affordable Loan Amount", fmtMoney(rejectedCalc.suggestedAffordableAmount)],
                ["Suggested Monthly EMI", fmtMoney(rejectedCalc.suggestedMonthlyEmi)],
                ["Remaining Disposable Income", fmtMoney(rejectedCalc.remainingDisposableIncome)],
              ].map(([k, v]) =>
                h("div", { key: k, className: "bg-[#08150f] border border-emerald-500/25 rounded-xl p-3.5" },
                  h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                  h("div", { className: "font-mono text-base font-bold text-emerald-300 mt-0.5" }, v)
                )
              )
            ),
            h("p", { className: "text-xs text-[#b7cbc0] bg-[#08150f]/80 border border-white/10 rounded-xl p-3 leading-relaxed" },
              `How this was calculated: With monthly income of ${fmtMoney(monthlyInc)} and a ${maxRatioPct}% maximum debt-to-income cap (${fmtMoney(rejectedCalc.maxTotalMonthlyDebt)}/mo), subtracting existing monthly debt (${fmtMoney(existingDebt)}) leaves ${fmtMoney(rejectedCalc.suggestedMonthlyEmi)}/mo for a new loan. Discounted over ${tenure} months at ${Number(rate).toFixed(2)}% APR, that supports an indicative principal of ${fmtMoney(rejectedCalc.suggestedAffordableAmount)}. This is a deterministic affordability estimate only—not an ML prediction or guaranteed lender approval.`
            )
          )
    );
  }

  // ============================================================================
  // Result View Component (Shared by Assessment Pages & History Detail Modal)
  // ============================================================================

  function AssessmentResultCard({ assessment, record, submittedInputs, onDownloadPdf }) {
    if (!assessment) return null;
    const isML = assessment.ml_prediction_used;
    const cat = assessment.loan_category;
    const s1 = assessment.stage1 || {};
    const s2 = assessment.stage2 || {};
    const s1ml = s1.stage1_ml_output;
    const s2ml = s2.stage2_ml_output || s1.stage2_ml_output;
    const shapS1 = assessment.shap_explanations && assessment.shap_explanations.stage1;
    const shapS2 = assessment.shap_explanations && assessment.shap_explanations.stage2;

    return h("div", { className: "glass-panel rounded-2xl p-6 space-y-6 fade-section border border-emerald-500/25" },
      // Top Outcome Banner
      h("div", { className: "flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10" },
        h("div", { className: "space-y-1" },
          h("div", { className: "flex flex-wrap items-center gap-2" },
            h("span", {
              className: `text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                isML
                  ? "bg-emerald-950/90 text-emerald-300 border-emerald-500/40"
                  : "bg-[#1a261f] text-[#b9d0c4] border-[#4b6858]"
              }`
            }, isML ? "XGBoost ML Prediction (Existing Model)" : "Rule-Based Financial Assessment (Non-ML)"),
            record && h("span", { className: "text-xs font-mono text-[#9cb5a8]" }, record.record_code),
            record && record.is_demo && h("span", { className: "text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-500/30" }, "DEMO")
          ),
          h("h3", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, assessment.overall_outcome),
          h("p", { className: "text-xs text-[#9cb5a8]" },
            "Repayment Risk Status: ",
            h("span", { className: `px-2 py-0.5 rounded-full font-medium ml-1 ${riskBadgeStyle(assessment.risk_bucket)}` }, assessment.risk_classification)
          )
        ),
        record && h("button", {
          type: "button",
          onClick: () => onDownloadPdf(record.id),
          className: "btn-emerald px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2",
        }, "Create Report (PDF)")
      ),

      // Stage 1 & Stage 2 Cards
      h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" },
        h("div", { className: "bg-black/35 border border-white/10 rounded-xl p-4 space-y-2" },
          h("div", { className: "text-[11px] uppercase tracking-wider text-emerald-400 font-semibold" },
            isML ? "Stage 1 — Loan Eligibility (ML)" : "Stage 1 — Assessment Eligibility & Viability"
          ),
          h("div", { className: "text-sm font-semibold text-[#f2f6f3] font-mono break-all" }, s1.approval_decision || "N/A"),
          isML && s1ml
            ? h("div", { className: "space-y-1 text-xs text-[#9cb5a8]" },
                h("div", null, `Approval Probability: `, h("span", { className: "text-emerald-300 font-mono font-semibold" }, `${(s1ml.approval_probability * 100).toFixed(2)}%`)),
                h("div", null, `Rejection Probability: `, h("span", { className: "font-mono" }, `${(s1ml.rejection_probability * 100).toFixed(2)}%`)),
                h("div", null, `Decision Threshold: `, h("span", { className: "font-mono" }, s1ml.decision_threshold))
              )
            : h("div", { className: "space-y-1 text-xs text-[#9cb5a8]" },
                s1.financial_metrics && Object.entries(s1.financial_metrics).slice(0, 6).map(([k, v]) =>
                  h("div", { key: k, className: "flex justify-between gap-2" },
                    h("span", { className: "capitalize" }, k.replace(/_/g, " ")),
                    h("span", { className: "font-mono text-[#e3ece7]" }, v === null ? "N/A" : String(v))
                  )
                )
              )
        ),
        h("div", { className: "bg-black/35 border border-white/10 rounded-xl p-4 space-y-2" },
          h("div", { className: "text-[11px] uppercase tracking-wider text-emerald-400 font-semibold" },
            isML ? "Stage 2 — Repayment Risk (Binary ML)" : "Stage 2 — Repayment Risk Analysis"
          ),
          h("div", { className: "text-sm font-semibold text-[#f2f6f3]" }, assessment.risk_classification),
          isML && s2ml
            ? h("div", { className: "space-y-1 text-xs text-[#9cb5a8]" },
                h("div", null, `Class 1 (Full Payment Success): `, h("span", { className: "text-emerald-300 font-mono font-semibold" }, `${(s2ml.full_payment_probability * 100).toFixed(2)}%`)),
                h("div", null, `Class 0 (High Risk / Delinquent): `, h("span", { className: "text-rose-300 font-mono font-semibold" }, `${(s2ml.default_risk_probability * 100).toFixed(2)}%`)),
                h("div", null, `Cost-Optimized Default Cutoff: `, h("span", { className: "font-mono" }, `${(s2ml.cost_optimized_default_cutoff * 100).toFixed(0)}%`))
              )
            : h("div", { className: "space-y-1 text-xs text-[#9cb5a8]" },
                s2.risk_metrics && Object.entries(s2.risk_metrics).slice(0, 6).map(([k, v]) =>
                  h("div", { key: k, className: "flex justify-between gap-2" },
                    h("span", { className: "capitalize" }, k.replace(/_/g, " ")),
                    h("span", { className: "font-mono text-[#e3ece7]" }, v === null ? "N/A" : String(v))
                  )
                )
              )
        )
      ),

      // Stage 2 Binary Probability Donut (ONLY for Personal ML)
      isML && s2ml && h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-4 items-center" },
        h("div", { className: "bg-black/30 border border-white/10 rounded-xl p-4" },
          h("h4", { className: "text-sm font-semibold text-[#f2f6f3] mb-1" }, "Stage 2 Binary Model Probability Distribution"),
          h("p", { className: "text-[11px] text-[#8ba598] mb-2" },
            "Displays the exact two output classes produced by stage2_xgboost.joblib (Class 1 vs Class 0)."
          ),
          h(Stage2BinaryDonut, {
            fullPayProb: s2ml.full_payment_probability,
            defaultProb: s2ml.default_risk_probability,
          })
        ),
        h("div", { className: "bg-black/30 border border-white/10 rounded-xl p-4 space-y-2.5" },
          h("h4", { className: "text-sm font-semibold text-[#f2f6f3]" }, "Explain Why — Model & Input Insights"),
          (shapS2 && shapS2.top_features && shapS2.top_features.length > 0)
            ? shapS2.top_features.slice(0, 4).map((f) => {
                const neg = f.shap_value < 0;
                return h("div", { key: f.feature, className: "text-xs border-l-2 pl-3 py-1 " + (neg ? "border-rose-500/70" : "border-emerald-500/70") },
                  h("div", { className: "font-semibold text-[#e6efe9]" }, `${f.label}: ${f.feature_value}`),
                  h("div", { className: "text-[#9cb5a8]" },
                    `Model contribution ${f.shap_value >= 0 ? "+" : ""}${f.shap_value.toFixed(4)} pushes toward ${f.direction}.`
                  )
                );
              })
            : h("p", { className: "text-xs text-[#9cb5a8]" }, "Stage 1 and Stage 2 XGBoost probabilities evaluated directly.")
        )
      ),

      // Native XGBoost TreeSHAP Bars (Personal ML)
      isML && h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-4" },
        h(ShapHorizontalBars, { shapData: shapS1, title: "Stage 1 TreeSHAP — Sanction Drivers" }),
        h(ShapHorizontalBars, { shapData: shapS2, title: "Stage 2 TreeSHAP — Repayment Risk Drivers" })
      ),

      // Rule-Based Explain Why (Student & Business)
      !isML && h("div", { className: "bg-black/30 border border-white/10 rounded-xl p-4 space-y-2" },
        h("h4", { className: "text-sm font-semibold text-[#f2f6f3]" },
          cat === "student" ? "Explain Why — Student Rule-Based Reasoning" : "Explain Why — Commercial Financial Rules"
        ),
        h("ul", { className: "space-y-1.5 text-xs text-[#b7cbc0] list-disc pl-5" },
          [...new Set([...(s1.reasons || []), ...(s2.reasons || [])])].map((r, i) => h("li", { key: i }, r))
        )
      ),

      // Feature 1: Loan Decision Financial Breakdown (Accepted EMI vs Rejected Affordable Limit)
      h(LoanDecisionFinancialBreakdown, {
        assessment,
        rawInput: submittedInputs || (record && record.input_data) || {},
      })
    );
  }

  // ============================================================================
  // Main Dashboard View (4 Focused Visualisations + Dynamic Analysis + FAQs)
  // ============================================================================

  function OverviewDashboard({ dashboard, records, dbError, onNavigate }) {
    const [usMapData, setUsMapData] = useState(null);
    const [selectedStateCode, setSelectedStateCode] = useState(null);
    const [hoveredState, setHoveredState] = useState(null);
    const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
    const [originFilter, setOriginFilter] = useState("all"); // all | live | demo
    const [catFilter, setCatFilter] = useState("all"); // all | student | personal | business
    const [riskFilter, setRiskFilter] = useState("all"); // all | Low Risk | Moderate Risk | High Risk
    const [openFaqIdx, setOpenFaqIdx] = useState(0);

    useEffect(() => {
      fetch("/static/assets/us_state_risk_map.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) setUsMapData(d); })
        .catch(() => {});
    }, []);

    // Filter MySQL records strictly for Portfolio Visualisations B, C, D & Dynamic Analysis
    const scopedRecords = useMemo(() => {
      return (records || []).filter((r) => {
        if (originFilter === "live" && r.is_demo) return false;
        if (originFilter === "demo" && !r.is_demo) return false;
        if (catFilter !== "all" && r.loan_category !== catFilter) return false;
        return true;
      });
    }, [records, originFilter, catFilter]);

    const fullyFilteredRecords = useMemo(() => {
      return scopedRecords.filter((r) => riskFilter === "all" || r.risk_bucket === riskFilter);
    }, [scopedRecords, riskFilter]);

    // Viz B: Portfolio Risk Distribution (Donut)
    const riskDonutData = useMemo(() => {
      const counts = { "Low Risk": 0, "Moderate Risk": 0, "High Risk": 0 };
      scopedRecords.forEach((r) => {
        if (counts[r.risk_bucket] !== undefined) counts[r.risk_bucket] += 1;
      });
      const total = scopedRecords.length || 1;
      return [
        { name: "Low Risk", count: counts["Low Risk"], pct: Number(((counts["Low Risk"] / total) * 100).toFixed(1)), fill: "#10b981" },
        { name: "Moderate Risk", count: counts["Moderate Risk"], pct: Number(((counts["Moderate Risk"] / total) * 100).toFixed(1)), fill: "#eab308" },
        { name: "High Risk", count: counts["High Risk"], pct: Number(((counts["High Risk"] / total) * 100).toFixed(1)), fill: "#f43f5e" },
      ];
    }, [scopedRecords]);

    // Viz C: Loan Risk Explorer (Scatter / Bubble: Requested Amount vs Category & Risk)
    const explorerScatterGroups = useMemo(() => {
      const catIndex = { student: 1, personal: 2, business: 3 };
      const groups = { "Low Risk": [], "Moderate Risk": [], "High Risk": [] };
      fullyFilteredRecords.forEach((r, i) => {
        const baseY = catIndex[r.loan_category] || 2;
        const jitter = ((i % 5) - 2) * 0.08;
        const pt = {
          x: Number(r.requested_amount) || 0,
          y: Number((baseY + jitter).toFixed(2)),
          z: Math.max(80, Math.min(450, Math.sqrt(Number(r.requested_amount) || 1000) * 0.7)),
          record_code: r.record_code,
          category: r.loan_category,
          risk_bucket: r.risk_bucket,
          risk_classification: r.risk_classification,
          outcome: r.overall_outcome,
          origin: r.is_demo ? "DEMO" : "LIVE",
        };
        if (groups[r.risk_bucket]) groups[r.risk_bucket].push(pt);
      });
      return groups;
    }, [fullyFilteredRecords]);

    // Viz D: Approval Intelligence (Outcome by Category)
    const approvalData = useMemo(() => {
      const cats = [
        { key: "student", label: "Education" },
        { key: "personal", label: "Personal" },
        { key: "business", label: "Business" },
      ];
      return cats.map(({ key, label }) => {
        const sub = fullyFilteredRecords.filter((r) => r.loan_category === key);
        let approved = 0;
        let review = 0;
        let declined = 0;
        sub.forEach((r) => {
          const o = (r.overall_outcome || "").toUpperCase();
          if ((o.includes("APPROVED") || o.includes("RECOMMEND")) && !o.includes("NOT_RECOMMENDED")) {
            approved += 1;
          } else if (o.includes("REVIEW") || o.includes("REQUIRED") || o.includes("CONDITIONALLY")) {
            review += 1;
          } else {
            declined += 1;
          }
        });
        return { category: label, approved, review, declined, total: sub.length };
      });
    }, [fullyFilteredRecords]);

    const selectedState = useMemo(() => {
      if (!usMapData || !selectedStateCode) return null;
      return usMapData.states.find((s) => s.code === selectedStateCode) || null;
    }, [usMapData, selectedStateCode]);

    const storedAll = (dashboard && dashboard.stored_summary && dashboard.stored_summary.all_records) || { total: 0, eligible_or_approved: 0, high_risk: 0 };
    const storedLive = (dashboard && dashboard.stored_summary && dashboard.stored_summary.live_records) || { total: 0, high_risk: 0 };
    const storedDemo = (dashboard && dashboard.stored_summary && dashboard.stored_summary.demo_records) || { total: 0, high_risk: 0 };

    // Dynamic interpretation helper for selected US state (derived strictly from CSV aggregate)
    const buildStateInterpretation = (st) => {
      if (!st) return "";
      if (st.insufficient_data) {
        return `${st.name} (${st.code}) has ${st.total_loans} historical records in ps.csv (below the ${usMapData.metadata.minimum_resolved_sample_size}-loan minimum resolved threshold) and is marked Insufficient Data rather than showing an unreliable percentage.`;
      }
      const baseline = usMapData.metadata.overall_50_state_resolved_default_rate_pct;
      const diff = (st.historical_default_rate_pct - baseline).toFixed(2);
      const cmp = st.historical_default_rate_pct >= baseline
        ? `${diff} percentage points above`
        : `${Math.abs(Number(diff)).toFixed(2)} percentage points below`;
      return `Across ${fmtInt(st.resolved_outcomes)} resolved loans in ${st.name} (${st.code}), ${st.fully_paid_pct}% were Fully Paid and ${st.historical_default_rate_pct}% were Charged Off / Default — ${cmp} the 50-state resolved baseline (${baseline}%). ${fmtInt(st.late_count)} Late loans and ${fmtInt(st.current_grace_count)} ongoing Current/In Grace Period loans are excluded from the resolved-outcome denominator.`;
    };

    const portfolioApprovedCount = fullyFilteredRecords.filter((r) => {
      const o = (r.overall_outcome || "").toUpperCase();
      return (o.includes("APPROVED") || o.includes("RECOMMEND")) && !o.includes("NOT_RECOMMENDED");
    }).length;
    const portfolioTotalExposure = fullyFilteredRecords.reduce((acc, r) => acc + (Number(r.requested_amount) || 0), 0);

    return h("div", { className: "space-y-10 fade-section" },
      // HERO SECTION
      h("section", { className: "relative rounded-3xl overflow-hidden border border-emerald-500/20 min-h-[420px] flex items-center" },
        h("video", {
          autoPlay: true,
          muted: true,
          loop: true,
          playsInline: true,
          poster: "/static/assets/hero-finance.jpg",
          className: "absolute inset-0 w-full h-full object-cover opacity-45 hero-media-zoom",
        },
          h("source", { src: "https://videos.pexels.com/video-files/3129957/3129957-sd_640_360_25fps.mp4", type: "video/mp4" })
        ),
        h("img", {
          src: "/static/assets/hero-finance.jpg",
          alt: "Dark architectural finance district",
          className: "absolute inset-0 w-full h-full object-cover opacity-35 -z-10",
        }),
        h("div", {
          className: "absolute inset-0",
          style: {
            background: "linear-gradient(110deg, rgba(4,10,7,0.94) 0%, rgba(8,24,17,0.84) 55%, rgba(6,15,11,0.72) 100%)"
          }
        }),
        h("div", { className: "relative z-10 w-full p-7 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center" },
          h("div", { className: "lg:col-span-7 space-y-5" },
            h("div", { className: "inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/35 text-[11px] font-medium text-emerald-300" },
              h("span", { className: "w-2 h-2 rounded-full bg-emerald-400 animate-pulse" }),
              "Institutional Credit Research & Underwriting Intelligence"
            ),
            h("h1", { className: "font-editorial text-4xl md:text-5xl font-bold text-[#f4f7f5] leading-tight" },
              "Disciplined Credit Risk Analysis. ",
              h("br"),
              h(TypingHeadline, {
                phrases: [
                  "Three Distinct Lending Pathways.",
                  "Verified XGBoost + Rule-Based Logic.",
                  "Transparent TreeSHAP Explainability.",
                ]
              })
            ),
            h("p", { className: "text-sm md:text-base text-[#b7cbc0] max-w-xl" },
              "Separates Education Financing, Personal & Consumer Lending, and Business & Commercial Financing—preserving trained LendingClub XGBoost models without cross-category extrapolation."
            ),
            h("div", { className: "flex flex-wrap gap-3 pt-1" },
              h("button", {
                onClick: () => onNavigate("personal"),
                className: "btn-emerald px-5 py-2.5 rounded-xl text-xs font-semibold",
              }, "Run Personal ML Assessment"),
              h("button", {
                onClick: () => onNavigate("simulators"),
                className: "btn-ghost px-5 py-2.5 rounded-xl text-xs font-semibold",
              }, "Open JS Financial Simulators")
            )
          ),
          h("div", { className: "lg:col-span-5 perspective-stage hidden sm:block" },
            h("div", { className: "float-3d-card glass-panel rounded-2xl p-5 space-y-4 border border-emerald-400/25" },
              h("div", { className: "flex items-center justify-between text-xs text-[#9cb5a8]" },
                h("span", null, "LENDINGCLUB REFERENCE CORPUS"),
                h("span", { className: "font-mono text-emerald-400" }, "ps.csv")
              ),
              h("div", { className: "grid grid-cols-2 gap-3" },
                h("div", { className: "bg-black/40 rounded-xl p-3 border border-white/5" },
                  h("div", { className: "text-[11px] text-[#8ba598]" }, "Historical Records"),
                  h("div", { className: "text-xl font-bold font-mono text-[#f2f6f3] mt-0.5" }, "1,048,575")
                ),
                h("div", { className: "bg-black/40 rounded-xl p-3 border border-white/5" },
                  h("div", { className: "text-[11px] text-[#8ba598]" }, "Stage 2 Optimal Cutoff"),
                  h("div", { className: "text-xl font-bold font-mono text-emerald-400 mt-0.5" }, "17.0%")
                )
              ),
              h("div", { className: "text-xs text-[#9cb5a8] border-t border-white/10 pt-3 flex justify-between" },
                h("span", null, "Stage 1: 60 Features"),
                h("span", null, "Stage 2: 22 Features (Binary)")
              )
            )
          )
        )
      ),

      // THREE CATEGORY LANDING CARDS
      h("section", { className: "space-y-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-2xl md:text-3xl font-bold text-[#f2f6f3]" }, "Three Specialized Assessment Pathways"),
          h("p", { className: "text-xs md:text-sm text-[#9cb5a8]" }, "Each category uses its dedicated notebook assessment logic—never forcing students or commercial borrowers through personal-loan ML features.")
        ),
        h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-5" },
          [
            {
              key: "student",
              num: "01",
              title: "Education Financing",
              badge: "Rule-Based (Non-ML)",
              img: "/static/assets/category-education.jpg",
              desc: "Evaluates enrolled students (employment duration 0.0 accepted) separately from personal loans, incorporating co-applicant backing without auto-approving on parent income."
            },
            {
              key: "personal",
              num: "02",
              title: "Personal & Consumer Lending",
              badge: "Existing XGBoost Stage 1 & 2",
              img: "/static/assets/category-personal.jpg",
              desc: "Runs the untouched Stage 1 Sanction Classifier (60 features) and binary Stage 2 Payment Risk Analyzer (22 features) with native TreeSHAP explanations."
            },
            {
              key: "business",
              num: "03",
              title: "Business & Commercial Financing",
              badge: "Rule-Based Commercial (Non-ML)",
              img: "/static/assets/category-business.jpg",
              desc: "Assesses high-value commercial requests using turnover, cash flow, DSCR, stressed DSCR, liabilities, and optional collateral—net worth alone never proves repayment."
            }
          ].map((card) =>
            h("div", { key: card.key, className: "glass-panel glass-panel-hover rounded-2xl overflow-hidden flex flex-col justify-between" },
              h("div", null,
                h("div", { className: "relative h-44 overflow-hidden" },
                  h("img", { src: card.img, alt: card.title, className: "w-full h-full object-cover" }),
                  h("div", { className: "absolute inset-0 bg-gradient-to-t from-[#091711] via-[#091711]/30 to-transparent" }),
                  h("span", { className: "absolute top-3 left-3 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-black/70 border border-emerald-500/35 text-emerald-300" }, card.num),
                  h("span", { className: "absolute top-3 right-3 text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-[#d4e3da]" }, card.badge)
                ),
                h("div", { className: "p-5 space-y-2" },
                  h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, `${card.num} — ${card.title}`),
                  h("p", { className: "text-xs text-[#9cb5a8] leading-relaxed" }, card.desc)
                )
              ),
              h("div", { className: "px-5 pb-5" },
                h("button", {
                  onClick: () => onNavigate(card.key),
                  className: "btn-emerald w-full py-2.5 rounded-xl text-xs font-semibold",
                }, `Open ${card.title}`)
              )
            )
          )
        )
      ),

      // SECTION 1: OVERVIEW STATISTICS (MYSQL STORED VS LENDINGCLUB HISTORICAL)
      h("section", { className: "space-y-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, "Section 1 · Overview Statistics"),
          h("p", { className: "text-xs text-[#9cb5a8]" },
            "Stored MySQL assessment metrics (Live + Demo) are kept strictly separate from historical LendingClub CSV outcomes."
          )
        ),
        h("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" },
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-1.5" },
            h("div", { className: "text-xs text-[#9cb5a8]" }, "Applications Analysed (MySQL)"),
            h("div", { className: "text-3xl font-bold text-[#f2f6f3]" }, h(AnimatedCounter, { value: storedAll.total })),
            h("div", { className: "text-[11px] text-[#7c9689]" }, `${storedLive.total} Live Analyst · ${storedDemo.total} Labelled Demo`)
          ),
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-1.5" },
            h("div", { className: "text-xs text-[#9cb5a8]" }, "Eligible / Approved Outcomes"),
            h("div", { className: "text-3xl font-bold text-emerald-400" }, h(AnimatedCounter, { value: storedAll.eligible_or_approved })),
            h("div", { className: "text-[11px] text-[#7c9689]" }, "Evaluated via Stage 1 ML or Rule-Based Gates")
          ),
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-1.5" },
            h("div", { className: "text-xs text-[#9cb5a8]" }, "High-Risk Applications (MySQL)"),
            h("div", { className: "text-3xl font-bold text-rose-400" }, h(AnimatedCounter, { value: storedAll.high_risk })),
            h("div", { className: "text-[11px] text-[#7c9689]" }, `${storedLive.high_risk} Live · ${storedDemo.high_risk} Demo flagged High Risk`)
          ),
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-1.5 border border-emerald-500/20" },
            h("div", { className: "text-xs text-[#9cb5a8]" }, "Historical LendingClub Resolved Default"),
            h("div", { className: "text-3xl font-bold text-amber-300" },
              h(AnimatedCounter, { value: usMapData ? usMapData.metadata.overall_50_state_resolved_default_rate_pct : 21.13, decimals: 2, suffix: "%" })
            ),
            h("div", { className: "text-[11px] text-[#7c9689]" }, "Charged Off + Default / (Fully Paid + Charged Off + Default)")
          )
        )
      ),

      // SECTION 2A: FOCAL POINT — INTERACTIVE 50-STATE US CHOROPLETH MAP (CSV ONLY)
      h("section", { className: "space-y-4" },
        h("div", { className: "glass-panel rounded-3xl p-6 space-y-5 border border-emerald-500/25" },
          h("div", { className: "flex flex-wrap items-start justify-between gap-4" },
            h("div", { className: "space-y-1 max-w-3xl" },
              h("div", { className: "inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-emerald-300 bg-emerald-950/70 px-2.5 py-0.5 rounded-full border border-emerald-500/30" },
                "Visualisation A · Source: Original LendingClub CSV (ps.csv)"
              ),
              h("h2", { className: "font-editorial text-2xl md:text-3xl font-bold text-[#f2f6f3]" },
                "Historical LendingClub Portfolio Risk Analysis"
              ),
              h("p", { className: "text-xs text-[#9cb5a8]" },
                usMapData ? usMapData.disclaimer : "Loading 50-state historical LendingClub portfolio map..."
              )
            ),
            h("div", { className: "flex flex-wrap items-center gap-2" },
              selectedStateCode && h("span", { className: "text-xs font-mono px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-200" },
                `Selected: ${selectedStateCode}`
              ),
              h("button", {
                type: "button",
                onClick: () => setSelectedStateCode(null),
                className: "btn-ghost px-3.5 py-1.5 rounded-xl text-xs font-semibold",
              }, "All States / Reset")
            )
          ),

          // Map SVG Canvas + Hover HUD
          usMapData && h("div", {
            className: "relative bg-black/35 border border-white/10 rounded-2xl p-3 md:p-5 overflow-hidden",
            onMouseLeave: () => setHoveredState(null),
          },
            h("svg", {
              viewBox: usMapData.viewBox,
              className: "w-full h-auto max-h-[460px] select-none",
              role: "img",
              "aria-label": "50-State US Historical LendingClub Risk Map",
            },
              usMapData.states.map((st) =>
                h("path", {
                  key: st.code,
                  d: st.svg_path,
                  fill: MAP_BAND_COLORS[st.risk_band] || "#4b5563",
                  fillOpacity: selectedStateCode && selectedStateCode !== st.code ? 0.55 : 0.9,
                  className: `us-state-path ${selectedStateCode === st.code ? "selected" : ""}`,
                  onMouseEnter: (e) => {
                    setHoveredState(st);
                    const rect = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                    setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                  },
                  onMouseMove: (e) => {
                    const rect = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                    setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                  },
                  onClick: () => setSelectedStateCode((prev) => (prev === st.code ? null : st.code)),
                })
              )
            ),

            // Hover Tooltip
            hoveredState && h("div", {
              className: "pointer-events-none absolute z-20 bg-[#08150f]/95 border border-emerald-500/45 rounded-xl px-3.5 py-2.5 text-xs shadow-2xl min-w-[210px]",
              style: {
                left: `${Math.min(Math.max(12, hoverPos.x + 14), 680)}px`,
                top: `${Math.max(12, hoverPos.y - 10)}px`,
              },
            },
              h("div", { className: "font-semibold text-[#f2f6f3]" }, `${hoveredState.name} (${hoveredState.code})`),
              h("div", { className: "text-[#9cb5a8] mt-1" }, `Total Historical Loans: `, h("span", { className: "font-mono text-[#e5eee9]" }, fmtInt(hoveredState.total_loans))),
              h("div", { className: "text-[#9cb5a8]" },
                `Resolved Default Rate: `,
                h("span", { className: "font-mono font-semibold text-emerald-300" },
                  hoveredState.insufficient_data ? "Insufficient Data" : `${hoveredState.historical_default_rate_pct}%`
                )
              ),
              h("div", { className: "text-[10px] text-[#7c9689] mt-0.5" }, `Resolved Sample: ${fmtInt(hoveredState.resolved_outcomes)}`)
            )
          ),

          // Color Legend & Methodology Notes
          usMapData && h("div", { className: "space-y-3" },
            h("div", { className: "flex flex-wrap items-center gap-3 text-xs" },
              usMapData.metadata.thresholds.map((th) =>
                h("div", { key: th.band, className: "inline-flex items-center gap-2 bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5" },
                  h("span", { className: "w-3 h-3 rounded-sm inline-block", style: { backgroundColor: th.color } }),
                  h("span", { className: "text-[#dbe7e0] font-medium" }, th.label)
                )
              )
            ),
            h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-[#8ba598] bg-black/25 border border-white/10 rounded-xl p-3.5" },
              h("div", { className: "space-y-1" },
                h("div", null, h("strong", { className: "text-[#cfe0d6]" }, "Source & Columns: "), `ps.csv (${fmtInt(usMapData.metadata.total_csv_rows)} rows) · addr_state, loan_status, loan_amnt.`),
                h("div", null, h("strong", { className: "text-[#cfe0d6]" }, "Formula: "), usMapData.metadata.risk_formula),
                h("div", null, h("strong", { className: "text-[#cfe0d6]" }, "Denominator Rule: "), usMapData.metadata.denominator_note)
              ),
              h("div", { className: "space-y-1" },
                h("div", null, h("strong", { className: "text-[#cfe0d6]" }, "Minimum Sample Size: "), `>= ${usMapData.metadata.minimum_resolved_sample_size} resolved loans (states below appear Grey).`),
                h("div", null, h("strong", { className: "text-[#cfe0d6]" }, "Limitations: "), usMapData.metadata.limitations)
              )
            )
          )
        ),

        // SECTION 2B-2D: 3 INTERACTIVE APPLICATION ANALYTICS (MYSQL RECORDS ONLY)
        dbError && h("div", { className: "bg-amber-950/50 border border-amber-500/40 text-amber-200 rounded-xl p-3 text-xs" },
          `MySQL portfolio records unavailable (${dbError}). The Historical LendingClub US State Risk Map above loads independently from ps.csv static aggregates.`
        ),
        h("div", { className: "flex flex-wrap items-center justify-between gap-3 pt-2" },
          h("div", null,
            h("h2", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, "Application Portfolio Visualisations (MySQL)"),
            h("p", { className: "text-xs text-[#9cb5a8]" }, "Interactive charts below use stored MySQL assessment records—never mixed with historical LendingClub CSV totals.")
          ),
          h("div", { className: "flex flex-wrap gap-2" },
            h("select", { className: "fintech-input !w-auto text-xs !py-1.5", value: originFilter, onChange: (e) => setOriginFilter(e.target.value) },
              h("option", { value: "all" }, "Origin: All (Live + Demo)"),
              h("option", { value: "live" }, "Origin: Live Only"),
              h("option", { value: "demo" }, "Origin: Demo Only")
            ),
            h("select", { className: "fintech-input !w-auto text-xs !py-1.5", value: catFilter, onChange: (e) => setCatFilter(e.target.value) },
              h("option", { value: "all" }, "Category: All"),
              h("option", { value: "student" }, "Education Financing"),
              h("option", { value: "personal" }, "Personal & Consumer"),
              h("option", { value: "business" }, "Business & Commercial")
            ),
            riskFilter !== "all" && h("button", {
              type: "button",
              onClick: () => setRiskFilter("all"),
              className: "btn-ghost px-3 py-1.5 rounded-xl text-xs text-emerald-300",
            }, `Clear Risk Filter (${riskFilter})`)
          )
        ),

        h("div", { className: "grid grid-cols-1 lg:grid-cols-3 gap-5" },
          // B. Portfolio Risk Distribution (Clickable Donut)
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-3" },
            h("div", null,
              h("h3", { className: "text-sm font-semibold text-[#f2f6f3]" }, "B. Portfolio Risk Distribution"),
              h("p", { className: "text-[11px] text-[#8ba598]" }, "Click any slice to filter the explorer & analysis below.")
            ),
            h("div", { className: "h-60" },
              RC && h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
                h(RC.PieChart, null,
                  h(RC.Pie, {
                    data: riskDonutData,
                    dataKey: "count",
                    nameKey: "name",
                    cx: "50%",
                    cy: "50%",
                    innerRadius: 48,
                    outerRadius: 78,
                    paddingAngle: 3,
                    stroke: "none",
                    onClick: (entry) => setRiskFilter((prev) => (prev === entry.name ? "all" : entry.name)),
                    style: { cursor: "pointer" },
                  }, riskDonutData.map((d) =>
                    h(RC.Cell, {
                      key: d.name,
                      fill: d.fill,
                      fillOpacity: riskFilter !== "all" && riskFilter !== d.name ? 0.35 : 1,
                    })
                  )),
                  h(RC.Tooltip, { contentStyle: CHART_TOOLTIP_STYLE, formatter: (v, name, props) => `${v} (${props.payload.pct}%)` }),
                  h(RC.Legend, { wrapperStyle: { fontSize: "11px" } })
                )
              )
            )
          ),

          // C. Loan Risk Explorer (Scatter / Bubble)
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-3" },
            h("div", null,
              h("h3", { className: "text-sm font-semibold text-[#f2f6f3]" }, "C. Loan Risk Explorer"),
              h("p", { className: "text-[11px] text-[#8ba598]" }, "Requested amount vs. category & risk (hover for record summary, no PII).")
            ),
            h("div", { className: "h-60" },
              RC && h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
                h(RC.ScatterChart, { margin: { top: 10, right: 12, bottom: 8, left: 0 } },
                  h(RC.CartesianGrid, { strokeDasharray: "3 3", stroke: "rgba(148,176,162,0.12)" }),
                  h(RC.XAxis, {
                    type: "number",
                    dataKey: "x",
                    name: "Loan Amount",
                    stroke: "#8ba598",
                    fontSize: 10,
                    tickFormatter: (v) => v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`,
                  }),
                  h(RC.YAxis, {
                    type: "number",
                    dataKey: "y",
                    domain: [0.5, 3.5],
                    ticks: [1, 2, 3],
                    tickFormatter: (v) => (v === 1 ? "Student" : v === 2 ? "Personal" : "Business"),
                    stroke: "#8ba598",
                    fontSize: 10,
                    width: 58,
                  }),
                  h(RC.ZAxis, { type: "number", dataKey: "z", range: [60, 260] }),
                  h(RC.Tooltip, {
                    cursor: { strokeDasharray: "3 3" },
                    contentStyle: CHART_TOOLTIP_STYLE,
                    content: ({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const p = payload[0].payload;
                      return h("div", { className: "bg-[#08150f] border border-emerald-500/40 rounded-lg p-2.5 text-[11px] space-y-0.5 shadow-xl" },
                        h("div", { className: "font-mono text-emerald-300 font-semibold" }, `${p.record_code} [${p.origin}]`),
                        h("div", { className: "capitalize text-[#f2f6f3]" }, `Category: ${p.category}`),
                        h("div", { className: "text-[#b7cbc0]" }, `Amount: ${fmtMoney(p.x)}`),
                        h("div", { className: "text-[#b7cbc0]" }, `Risk: ${p.risk_bucket}`),
                        h("div", { className: "text-[#8ba598] font-mono text-[10px]" }, p.outcome)
                      );
                    },
                  }),
                  h(RC.Scatter, { name: "Low Risk", data: explorerScatterGroups["Low Risk"], fill: "#10b981" }),
                  h(RC.Scatter, { name: "Moderate Risk", data: explorerScatterGroups["Moderate Risk"], fill: "#eab308" }),
                  h(RC.Scatter, { name: "High Risk", data: explorerScatterGroups["High Risk"], fill: "#f43f5e" })
                )
              )
            )
          ),

          // D. Approval Intelligence
          h("div", { className: "glass-panel rounded-2xl p-5 space-y-3" },
            h("div", null,
              h("h3", { className: "text-sm font-semibold text-[#f2f6f3]" }, "D. Approval Intelligence"),
              h("p", { className: "text-[11px] text-[#8ba598]" }, "Sanction / conditional outcomes across categories (filtered by Origin & Risk).")
            ),
            h("div", { className: "h-60" },
              RC && h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
                h(RC.BarChart, { data: approvalData },
                  h(RC.CartesianGrid, { strokeDasharray: "3 3", stroke: "rgba(148,176,162,0.12)" }),
                  h(RC.XAxis, { dataKey: "category", stroke: "#8ba598", fontSize: 11 }),
                  h(RC.YAxis, { stroke: "#8ba598", fontSize: 11, allowDecimals: false }),
                  h(RC.Tooltip, { contentStyle: CHART_TOOLTIP_STYLE }),
                  h(RC.Legend, { wrapperStyle: { fontSize: "11px" } }),
                  h(RC.Bar, { dataKey: "approved", name: "Approved / Recommended", stackId: "o", fill: "#10b981" }),
                  h(RC.Bar, { dataKey: "review", name: "Review / Co-App Req.", stackId: "o", fill: "#eab308" }),
                  h(RC.Bar, { dataKey: "declined", name: "Rejected / Not Rec.", stackId: "o", fill: "#f43f5e", radius: [6, 6, 0, 0] })
                )
              )
            )
          )
        )
      ),

      // SECTION 3: DYNAMIC ANALYSIS SECTION (STRICTLY SEPARATED CSV VS MYSQL)
      h("section", { className: "space-y-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, "Section 3 · Dynamic Analytical Summary"),
          h("p", { className: "text-xs text-[#9cb5a8]" }, "Responds dynamically to your selected US state on the map and your MySQL portfolio filters.")
        ),
        h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-5" },
          // Dynamic Map / State Analysis Panel (CSV)
          h("div", { className: "glass-panel rounded-2xl p-6 space-y-4 border border-emerald-500/20" },
            h("div", { className: "flex items-center justify-between gap-2" },
              h("span", { className: "text-[11px] font-mono uppercase tracking-wider text-emerald-300" }, "Historical CSV Analysis (ps.csv)"),
              selectedState && h("button", { type: "button", onClick: () => setSelectedStateCode(null), className: "text-xs text-emerald-400 hover:underline" }, "Reset to All 50 States")
            ),
            selectedState
              ? h("div", { className: "space-y-4" },
                  h("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                    h("h3", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, `${selectedState.name} (${selectedState.code})`),
                    h("span", {
                      className: "text-xs font-medium px-2.5 py-1 rounded-full border border-white/15",
                      style: { backgroundColor: "rgba(0,0,0,0.45)", color: MAP_BAND_COLORS[selectedState.risk_band] },
                    }, selectedState.risk_band_label)
                  ),
                  h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs" },
                    [
                      ["Total Historical Loans", fmtInt(selectedState.total_loans)],
                      ["Resolved Sample Size", fmtInt(selectedState.resolved_outcomes)],
                      ["Fully Paid (%)", selectedState.fully_paid_pct !== null ? `${selectedState.fully_paid_pct}% (${fmtInt(selectedState.fully_paid_count)})` : "Insufficient Data"],
                      ["Charged Off / Default (%)", selectedState.historical_default_rate_pct !== null ? `${selectedState.historical_default_rate_pct}% (${fmtInt(selectedState.charged_off_default_count)})` : "Insufficient Data"],
                      ["Late Loans (Separate)", selectedState.late_pct_of_total !== null ? `${fmtInt(selectedState.late_count)} (${selectedState.late_pct_of_total}%)` : "0"],
                      ["Current / Grace (Ongoing)", fmtInt(selectedState.current_grace_count)],
                      ["Average Loan Amount", selectedState.avg_loan_amnt !== null ? fmtMoney(selectedState.avg_loan_amnt) : "N/A"],
                    ].map(([k, v]) =>
                      h("div", { key: k, className: "bg-black/35 border border-white/10 rounded-xl p-3" },
                        h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                        h("div", { className: "font-mono font-semibold text-[#f2f6f3] mt-0.5" }, v)
                      )
                    )
                  ),
                  h("p", { className: "text-xs text-[#b7cbc0] leading-relaxed bg-black/25 rounded-xl p-3 border border-white/5" },
                    buildStateInterpretation(selectedState)
                  )
                )
              : usMapData && h("div", { className: "space-y-3" },
                  h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, "All 50 US States — LendingClub Baseline"),
                  h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs" },
                    [
                      ["50-State Total Loans", fmtInt(usMapData.metadata.overall_50_state_total_loans)],
                      ["Resolved Outcomes", fmtInt(usMapData.metadata.overall_50_state_resolved_count)],
                      ["Resolved Default Rate", `${usMapData.metadata.overall_50_state_resolved_default_rate_pct}%`],
                    ].map(([k, v]) =>
                      h("div", { key: k, className: "bg-black/35 border border-white/10 rounded-xl p-3" },
                        h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                        h("div", { className: "font-mono font-semibold text-[#f2f6f3] mt-0.5" }, v)
                      )
                    )
                  ),
                  h("p", { className: "text-xs text-[#9cb5a8]" },
                    "Click any state on the US choropleth map above to inspect its exact historical repayment distribution, resolved sample size, late/ongoing exclusions, and average loan size. Note: Iowa (IA) has 0 historical rows in ps.csv."
                  )
                )
          ),

          // Dynamic Application Portfolio Analysis Panel (MySQL)
          h("div", { className: "glass-panel rounded-2xl p-6 space-y-4 border border-white/10" },
            h("div", { className: "flex items-center justify-between gap-2" },
              h("span", { className: "text-[11px] font-mono uppercase tracking-wider text-emerald-300" }, "Current Portfolio Analytics (MySQL)"),
              h("span", { className: "text-[11px] text-[#8ba598]" },
                `${originFilter.toUpperCase()} · ${catFilter.toUpperCase()} · ${riskFilter}`
              )
            ),
            h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" },
              `Filtered Sample: ${fullyFilteredRecords.length} Application${fullyFilteredRecords.length === 1 ? "" : "s"}`
            ),
            h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs" },
              [
                ["Matching Records", String(fullyFilteredRecords.length)],
                ["Approved / Recommended", `${portfolioApprovedCount} (${fullyFilteredRecords.length ? Math.round((portfolioApprovedCount / fullyFilteredRecords.length) * 100) : 0}%)`],
                ["Total Exposure", fmtMoney(portfolioTotalExposure)],
                ["Live Submissions", String(fullyFilteredRecords.filter((r) => !r.is_demo).length)],
                ["Demo Records", String(fullyFilteredRecords.filter((r) => r.is_demo).length)],
                ["ML-Assessed Share", `${fullyFilteredRecords.filter((r) => r.ml_prediction_used).length} of ${fullyFilteredRecords.length}`],
              ].map(([k, v]) =>
                h("div", { key: k, className: "bg-black/35 border border-white/10 rounded-xl p-3" },
                  h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                  h("div", { className: "font-mono font-semibold text-[#f2f6f3] mt-0.5" }, v)
                )
              )
            ),
            h("p", { className: "text-xs text-[#b7cbc0] leading-relaxed bg-black/25 rounded-xl p-3 border border-white/5" },
              fullyFilteredRecords.length === 0
                ? "No MySQL records match the active Origin, Category, and Risk filters. Clear or adjust a filter above to inspect portfolio records."
                : `Across ${fullyFilteredRecords.length} filtered MySQL records (${fullyFilteredRecords.filter((r) => !r.is_demo).length} live, ${fullyFilteredRecords.filter((r) => r.is_demo).length} demo), ${portfolioApprovedCount} achieved Approved or Recommended status with total requested volume of ${fmtMoney(portfolioTotalExposure)}.`
            ),
            h("div", { className: "flex flex-wrap gap-3 pt-1" },
              h("button", { onClick: () => downloadCsv(fullyFilteredRecords), className: "btn-ghost px-4 py-2 rounded-xl text-xs font-semibold" }, "Export Filtered CSV"),
              h("button", { onClick: () => onNavigate("history"), className: "btn-emerald px-4 py-2 rounded-xl text-xs font-semibold" }, "Manage History & Compare")
            )
          )
        )
      ),

      // SECTION 4: EXPANDABLE FAQ ACCORDION (AT THE VERY BOTTOM OF MAIN DASHBOARD)
      h("section", { className: "space-y-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, "Frequently Asked Questions"),
          h("p", { className: "text-xs text-[#9cb5a8]" }, "Methodology, stage separation, data sources, and risk classification reference.")
        ),
        h("div", { className: "glass-panel rounded-2xl divide-y divide-white/10 overflow-hidden" },
          DASHBOARD_FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return h("div", { key: item.q, className: "transition-colors hover:bg-white/[0.02]" },
              h("button", {
                type: "button",
                onClick: () => setOpenFaqIdx(isOpen ? -1 : idx),
                className: "w-full px-5 py-4 flex items-center justify-between gap-4 text-left",
              },
                h("span", { className: "text-sm font-semibold text-[#eef4f0]" }, item.q),
                h("span", { className: `text-emerald-300 font-mono text-base transition-transform duration-200 ${isOpen ? "rotate-45" : ""}` }, "+")
              ),
              h("div", { className: `faq-body ${isOpen ? "open" : ""}` },
                h("div", { className: "faq-inner" },
                  h("p", { className: "px-5 pb-4 text-xs text-[#9cb5a8] leading-relaxed" }, item.a)
                )
              )
            );
          })
        )
      )
    );
  }

  // ============================================================================
  // Assessment Pages (01 Education, 02 Personal, 03 Business)
  // ============================================================================

  function AssessmentPage({ category, onCompleted, onDownloadPdf }) {
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);
    const [resultBundle, setResultBundle] = useState(null);
    const [selectedPartner, setSelectedPartner] = useState("manual");

    const defaults = {
      student: {
        applicant_name: "Aarav Mehta",
        state: "MA",
        course_or_degree: "M.S. Data Science",
        college_or_university: "National Institute of Technology",
        current_year_of_study: 1,
        expected_graduation_year: 2027,
        expected_avg_placement_salary: 85000,
        employment_duration: 0.0,
        requested_loan_amount: 30000,
        existing_student_liabilities: 2000,
        parent_guardian_employment_status: "Salaried",
        parent_guardian_annual_income: 95000,
        parent_guardian_financial_support: 18000,
        parent_guardian_is_coapplicant_or_guarantor: true,
        proposed_term_months: 84,
        indicative_interest_rate: "",
      },
      personal: {
        applicant_name: "Daniel Brooks",
        state: "CA",
        purpose: "debt_consolidation",
        loan_amount: 15000,
        annual_inc: 75000,
        employment_duration: "5 years",
        debt_to_income_ratio: 14.5,
        term: "36 months",
        int_rate: 10.5,
        sub_grade: "B2",
        home_ownership: "MORTGAGE",
        fico_score: 710,
        revol_util: 30.5,
        mort_acc: 1,
      },
      business: {
        applicant_name: "Apex Precision Manufacturing LLC",
        state: "TX",
        business_name: "Apex Precision Manufacturing LLC",
        business_type: "Manufacturing",
        business_operating_duration: 6.5,
        annual_business_turnover: 1800000,
        annual_business_profit: 260000,
        monthly_cash_flow: 28000,
        owner_net_worth: 950000,
        existing_business_liabilities: 180000,
        existing_personal_liabilities: 40000,
        available_collateral: 300000,
        requested_loan_amount: 350000,
        proposed_term_months: 60,
        assumed_annual_interest_rate_pct: 11.0,
      },
    };

    const [form, setForm] = useState(defaults[category]);
    useEffect(() => {
      setForm(defaults[category]);
      setSelectedPartner("manual");
      setResultBundle(null);
      setErrorMsg(null);
    }, [category]);

    const setVal = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

    const handlePartnerChange = (partnerKey) => {
      setSelectedPartner(partnerKey);
      const partnerCfg = (LENDING_PARTNER_DEFAULTS[category] || {})[partnerKey];
      if (!partnerCfg || partnerKey === "manual") return;

      setForm((prev) => {
        const next = { ...prev };
        if (category === "personal") {
          if (partnerCfg.interestRate !== null) next.int_rate = partnerCfg.interestRate;
          if (partnerCfg.termMonths !== null) {
            // Respect Wells Fargo $3k-$4,999 term cap (max 36 mos) vs $5k+ (up to 84 mos)
            next.term = `${partnerCfg.termMonths} months`;
          }
        } else if (category === "student") {
          if (partnerCfg.interestRate !== null) next.indicative_interest_rate = partnerCfg.interestRate;
          if (partnerCfg.termMonths !== null) next.proposed_term_months = partnerCfg.termMonths;
        } else if (category === "business") {
          if (partnerCfg.interestRate !== null) next.assumed_annual_interest_rate_pct = partnerCfg.interestRate;
          if (partnerCfg.termMonths !== null) {
            const hasCollat = Number(prev.available_collateral || 0) > 0;
            next.proposed_term_months = partnerKey === "usbank" ? (hasCollat ? 60 : 48) : partnerCfg.termMonths;
          }
        }
        return next;
      });
    };

    const partnerInfo = (LENDING_PARTNER_DEFAULTS[category] || {})[selectedPartner] || LENDING_PARTNER_DEFAULTS[category].manual;

    const loadPreset = (presetType) => {
      setSelectedPartner("manual");
      if (category === "student" && presetType === "unbacked") {
        setForm({
          ...defaults.student,
          applicant_name: "Maya Lin",
          course_or_degree: "B.Tech Computer Science",
          current_year_of_study: 2,
          expected_graduation_year: 2028,
          employment_duration: 0.0,
          requested_loan_amount: 25000,
          parent_guardian_is_coapplicant_or_guarantor: false,
        });
      } else if (category === "business" && presetType === "overleveraged") {
        setForm({
          ...defaults.business,
          applicant_name: "Overleveraged Ventures Inc",
          business_name: "Overleveraged Ventures Inc",
          business_type: "Retail",
          business_operating_duration: 4.0,
          annual_business_turnover: 500000,
          annual_business_profit: 25000,
          monthly_cash_flow: 6000,
          owner_net_worth: 800000,
          existing_business_liabilities: 600000,
          existing_personal_liabilities: 250000,
          available_collateral: 100000,
          requested_loan_amount: 250000,
        });
      } else if (category === "personal" && presetType === "risky") {
        setForm({
          ...defaults.personal,
          applicant_name: "Sophia Ramirez",
          state: "NY",
          purpose: "car",
          loan_amount: 22000,
          annual_inc: 44000,
          employment_duration: "2 years",
          debt_to_income_ratio: 29.4,
          term: "60 months",
          int_rate: 18.8,
          sub_grade: "D3",
          home_ownership: "RENT",
          fico_score: 655,
          revol_util: 76.0,
          mort_acc: 0,
        });
      } else {
        setForm(defaults[category]);
      }
      setErrorMsg(null);
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      setErrorMsg(null);
      if (!form.applicant_name || !String(form.applicant_name).trim()) {
        setErrorMsg("Please enter an applicant or business name.");
        return;
      }
      setLoading(true);
      try {
        // Keep frontend-only fields (like student indicative_interest_rate) separate from backend payload if blank
        const cleanInputs = { ...form };
        if (category === "student") {
          delete cleanInputs.indicative_interest_rate;
        }
        const res = await fetch(`/api/assess/${category}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicant_name: form.applicant_name,
            state: form.state || null,
            purpose: form.purpose || category,
            save_to_db: true,
            inputs: cleanInputs,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const errs = data?.detail?.errors || [data?.detail?.message || data?.detail || "Validation failed"];
          setErrorMsg(Array.isArray(errs) ? errs.join(" ") : String(errs));
        } else {
          setResultBundle({ ...data, submittedInputs: { ...form } });
          onCompleted();
        }
      } catch (err) {
        setErrorMsg("Network error while contacting FastAPI backend.");
      } finally {
        setLoading(false);
      }
    };

    const meta = {
      student: {
        num: "01",
        title: "Education Financing",
        subtitle: "Rule-Based Student Eligibility & Financial Assessment (Non-ML)",
        img: "/static/assets/category-education.jpg",
        scopeNote: "Employment duration of 0.0 is accepted as valid for enrolled students. Parent/guardian income is evaluated in this separate rule-based pathway and never triggers automatic approval.",
      },
      personal: {
        num: "02",
        title: "Personal & Consumer Lending",
        subtitle: "Existing Stage 1 (Loan Eligibility) & Stage 2 (Repayment Risk) XGBoost Pipeline",
        img: "/static/assets/category-personal.jpg",
        scopeNote: "Scope notice: Trained on LendingClub personal/consumer loan patterns. Does not validate specialized home mortgages, commercial real estate, or dealer auto underwriting.",
      },
      business: {
        num: "03",
        title: "Business & Commercial Financing",
        subtitle: "Rule-Based Commercial Viability & Repayment Capacity Assessment (Non-ML)",
        img: "/static/assets/category-business.jpg",
        scopeNote: "Supports high-value commercial requests without personal-loan ML range caps. Evaluates DSCR, operating cash flow, liabilities, profitability, and optional collateral.",
      },
    }[category];

    const PartnerSelectorBox = h("div", { className: "bg-black/30 border border-emerald-500/20 rounded-xl p-4 space-y-2.5" },
      h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4 items-end" },
        h("div", null,
          h(FieldLabel, {
            label: "Lending Partner (Indicative Rate & Term Defaults)",
            tooltip: "Populates only editable interest rate and loan tenure defaults where verified active terms are published. Does not change ML features or MySQL schema.",
          }),
          h("select", {
            className: "fintech-input",
            value: selectedPartner,
            onChange: (e) => handlePartnerChange(e.target.value),
          },
            h("option", { value: "manual" }, "Manual / Custom"),
            h("option", { value: "wellsfargo" }, "Wells Fargo"),
            h("option", { value: "pnc" }, "PNC Bank"),
            h("option", { value: "usbank" }, "U.S. Bank")
          )
        ),
        h("div", { className: "md:col-span-2 text-xs text-[#9cb5a8] space-y-1" },
          h("div", { className: "flex flex-wrap items-center gap-2" },
            h("span", { className: `font-semibold ${partnerInfo.available ? "text-emerald-300" : "text-amber-300"}` }, partnerInfo.name),
            h("span", { className: "text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 border border-white/10" }, `Verified ${partnerInfo.lastVerified}`),
            partnerInfo.sourceUrl && h("a", {
              href: partnerInfo.sourceUrl,
              target: "_blank",
              rel: "noopener noreferrer",
              className: "text-[11px] text-emerald-400 underline hover:text-emerald-300",
            }, "Official Reference")
          ),
          h("p", { className: "text-[11px] leading-relaxed" }, partnerInfo.note)
        )
      )
    );

    return h("div", { className: "space-y-6 fade-section" },
      // Category Banner
      h("div", { className: "glass-panel rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12" },
        h("div", { className: "md:col-span-4 relative min-h-[180px]" },
          h("img", { src: meta.img, alt: meta.title, className: "w-full h-full object-cover" }),
          h("div", { className: "absolute inset-0 bg-gradient-to-r from-transparent to-[#0b1b14]" })
        ),
        h("div", { className: "md:col-span-8 p-6 space-y-2 flex flex-col justify-center" },
          h("div", { className: "text-xs font-mono text-emerald-400" }, `PATHWAY ${meta.num}`),
          h("h2", { className: "font-editorial text-3xl font-bold text-[#f2f6f3]" }, meta.title),
          h("div", { className: "text-xs font-semibold text-emerald-300" }, meta.subtitle),
          h("p", { className: "text-xs text-[#9cb5a8]" }, meta.scopeNote),
          h("div", { className: "flex flex-wrap gap-2 pt-2" },
            h("button", { type: "button", onClick: () => loadPreset("default"), className: "btn-ghost px-3 py-1.5 rounded-lg text-xs" }, "Load Favorable Sample"),
            category === "student" && h("button", { type: "button", onClick: () => loadPreset("unbacked"), className: "btn-ghost px-3 py-1.5 rounded-lg text-xs" }, "Load Student (0.0 Emp, No Co-Applicant)"),
            category === "personal" && h("button", { type: "button", onClick: () => loadPreset("risky"), className: "btn-ghost px-3 py-1.5 rounded-lg text-xs" }, "Load High-DTI Sample"),
            category === "business" && h("button", { type: "button", onClick: () => loadPreset("overleveraged"), className: "btn-ghost px-3 py-1.5 rounded-lg text-xs" }, "Load High-Liabilities Sample")
          )
        )
      ),

      // Input Form
      h("form", { onSubmit: handleSubmit, className: "glass-panel rounded-2xl p-6 space-y-6" },
        PartnerSelectorBox,

        category === "student" && h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" },
          h("div", null, h(FieldLabel, { label: "Student Name", required: true }), h("input", { className: "fintech-input", value: form.applicant_name, onChange: (e) => setVal("applicant_name", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Course / Degree", required: true }), h("input", { className: "fintech-input", value: form.course_or_degree, onChange: (e) => setVal("course_or_degree", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "College / University", required: true }), h("input", { className: "fintech-input", value: form.college_or_university, onChange: (e) => setVal("college_or_university", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Current Year of Study", required: true }), h("input", { type: "number", min: 1, max: 10, className: "fintech-input", value: form.current_year_of_study, onChange: (e) => setVal("current_year_of_study", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Expected Graduation Year", required: true }), h("input", { type: "number", min: 2024, max: 2040, className: "fintech-input", value: form.expected_graduation_year, onChange: (e) => setVal("expected_graduation_year", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Student Employment Duration (yrs)", tooltip: FIELD_TOOLTIPS.employment_duration_student }), h("input", { type: "number", step: "0.5", min: 0, className: "fintech-input", value: form.employment_duration, onChange: (e) => setVal("employment_duration", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Requested Loan Amount ($)", required: true }), h("input", { type: "number", min: 100, className: "fintech-input", value: form.requested_loan_amount, onChange: (e) => setVal("requested_loan_amount", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Loan Tenure (Months)" }), h("input", { type: "number", min: 12, max: 180, className: "fintech-input", value: form.proposed_term_months, onChange: (e) => setVal("proposed_term_months", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Indicative Interest Rate (% Optional)" }), h("input", { type: "number", step: "0.1", min: 0, max: 35, placeholder: "Manual / custom rate", className: "fintech-input", value: form.indicative_interest_rate, onChange: (e) => setVal("indicative_interest_rate", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Expected Placement Salary ($ Optional)", tooltip: FIELD_TOOLTIPS.placement_salary }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.expected_avg_placement_salary ?? "", onChange: (e) => setVal("expected_avg_placement_salary", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Existing Student Liabilities ($)" }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.existing_student_liabilities, onChange: (e) => setVal("existing_student_liabilities", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Parent / Guardian Employment Status", required: true }),
            h("select", { className: "fintech-input", value: form.parent_guardian_employment_status, onChange: (e) => setVal("parent_guardian_employment_status", e.target.value) },
              ["Salaried", "Self-Employed", "Business", "Retired", "Unemployed"].map((s) => h("option", { key: s, value: s }, s))
            )
          ),
          h("div", null, h(FieldLabel, { label: "Parent / Guardian Annual Income ($)", required: true }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.parent_guardian_annual_income, onChange: (e) => setVal("parent_guardian_annual_income", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Parent Annual Financial Support ($)", required: true, tooltip: FIELD_TOOLTIPS.parent_support }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.parent_guardian_financial_support, onChange: (e) => setVal("parent_guardian_financial_support", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Parent/Guardian Co-Applicant or Guarantor?" }),
            h("select", { className: "fintech-input", value: String(form.parent_guardian_is_coapplicant_or_guarantor), onChange: (e) => setVal("parent_guardian_is_coapplicant_or_guarantor", e.target.value === "true") },
              h("option", { value: "true" }, "Yes — Co-Applicant / Guarantor"),
              h("option", { value: "false" }, "No Co-Applicant / Guarantor")
            )
          ),
          h("div", null, h(FieldLabel, { label: "State (Optional)" }),
            h("select", { className: "fintech-input", value: form.state, onChange: (e) => setVal("state", e.target.value) },
              US_STATES.map((st) => h("option", { key: st, value: st }, st))
            )
          )
        ),

        category === "personal" && h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" },
          h("div", null, h(FieldLabel, { label: "Applicant Name", required: true }), h("input", { className: "fintech-input", value: form.applicant_name, onChange: (e) => setVal("applicant_name", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Requested Loan Amount ($)", required: true }), h("input", { type: "number", min: 100, className: "fintech-input", value: form.loan_amount, onChange: (e) => setVal("loan_amount", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Annual Income ($)", required: true }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.annual_inc, onChange: (e) => setVal("annual_inc", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Employment Duration" }),
            h("select", { className: "fintech-input", value: form.employment_duration, onChange: (e) => setVal("employment_duration", e.target.value) },
              ["< 1 year", "1 year", "2 years", "3 years", "4 years", "5 years", "6 years", "7 years", "8 years", "9 years", "10+ years"].map((v) => h("option", { key: v, value: v }, v))
            )
          ),
          h("div", null, h(FieldLabel, { label: "Debt-to-Income Ratio (DTI %)", tooltip: FIELD_TOOLTIPS.dti }), h("input", { type: "number", step: "0.1", min: 0, max: 100, className: "fintech-input", value: form.debt_to_income_ratio, onChange: (e) => setVal("debt_to_income_ratio", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Loan Purpose" }),
            h("select", { className: "fintech-input", value: form.purpose, onChange: (e) => setVal("purpose", e.target.value) },
              [["debt_consolidation", "Debt Consolidation"], ["credit_card", "Credit Card"], ["home_improvement", "Home Improvement"], ["car", "Vehicle / Car"], ["major_purchase", "Major Purchase"], ["medical", "Medical"], ["other", "Other"]].map(([k, l]) => h("option", { key: k, value: k }, l))
            )
          ),
          h("div", null, h(FieldLabel, { label: "State" }),
            h("select", { className: "fintech-input", value: form.state, onChange: (e) => setVal("state", e.target.value) },
              US_STATES.map((st) => h("option", { key: st, value: st }, st))
            )
          ),
          h("div", null, h(FieldLabel, { label: "Loan Term" }),
            h("select", { className: "fintech-input", value: form.term, onChange: (e) => setVal("term", e.target.value) },
              h("option", { value: "36 months" }, "36 months"),
              h("option", { value: "60 months" }, "60 months")
            )
          ),
          h("div", null, h(FieldLabel, { label: "Interest Rate (%)" }), h("input", { type: "number", step: "0.1", min: 1, max: 40, className: "fintech-input", value: form.int_rate, onChange: (e) => setVal("int_rate", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Credit Subgrade", tooltip: FIELD_TOOLTIPS.sub_grade }),
            h("select", { className: "fintech-input", value: form.sub_grade, onChange: (e) => setVal("sub_grade", e.target.value) },
              ["A1", "A3", "A5", "B1", "B2", "B4", "C1", "C3", "C5", "D1", "D3", "E2", "F1"].map((sg) => h("option", { key: sg, value: sg }, sg))
            )
          ),
          h("div", null, h(FieldLabel, { label: "Home Ownership" }),
            h("select", { className: "fintech-input", value: form.home_ownership, onChange: (e) => setVal("home_ownership", e.target.value) },
              ["MORTGAGE", "OWN", "RENT", "OTHER"].map((ho) => h("option", { key: ho, value: ho }, ho))
            )
          ),
          h("div", null, h(FieldLabel, { label: "FICO Score", tooltip: FIELD_TOOLTIPS.fico_score }), h("input", { type: "number", min: 300, max: 850, className: "fintech-input", value: form.fico_score, onChange: (e) => setVal("fico_score", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Revolving Utilization (%)", tooltip: FIELD_TOOLTIPS.revol_util }), h("input", { type: "number", step: "0.1", min: 0, max: 150, className: "fintech-input", value: form.revol_util, onChange: (e) => setVal("revol_util", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Mortgage Accounts" }), h("input", { type: "number", min: 0, max: 20, className: "fintech-input", value: form.mort_acc, onChange: (e) => setVal("mort_acc", e.target.value) }))
        ),

        category === "business" && h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" },
          h("div", null, h(FieldLabel, { label: "Applicant / Contact Name", required: true }), h("input", { className: "fintech-input", value: form.applicant_name, onChange: (e) => setVal("applicant_name", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Business Name", required: true }), h("input", { className: "fintech-input", value: form.business_name, onChange: (e) => setVal("business_name", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Business Type / Sector", required: true }), h("input", { className: "fintech-input", value: form.business_type, onChange: (e) => setVal("business_type", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Operating Duration (Years)", required: true }), h("input", { type: "number", step: "0.5", min: 0, className: "fintech-input", value: form.business_operating_duration, onChange: (e) => setVal("business_operating_duration", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Annual Business Turnover ($)", required: true }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.annual_business_turnover, onChange: (e) => setVal("annual_business_turnover", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Annual Business Profit ($)", required: true }), h("input", { type: "number", className: "fintech-input", value: form.annual_business_profit, onChange: (e) => setVal("annual_business_profit", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Monthly Cash Flow ($)", required: true, tooltip: FIELD_TOOLTIPS.dscr }), h("input", { type: "number", className: "fintech-input", value: form.monthly_cash_flow, onChange: (e) => setVal("monthly_cash_flow", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Owner Net Worth ($)", required: true, tooltip: FIELD_TOOLTIPS.net_worth }), h("input", { type: "number", className: "fintech-input", value: form.owner_net_worth, onChange: (e) => setVal("owner_net_worth", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Existing Business Liabilities ($)", required: true }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.existing_business_liabilities, onChange: (e) => setVal("existing_business_liabilities", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Existing Personal Liabilities ($)", required: true }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.existing_personal_liabilities, onChange: (e) => setVal("existing_personal_liabilities", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Available Collateral ($ Optional)", tooltip: FIELD_TOOLTIPS.collateral }), h("input", { type: "number", min: 0, className: "fintech-input", value: form.available_collateral, onChange: (e) => setVal("available_collateral", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Requested Loan Amount ($)", required: true }), h("input", { type: "number", min: 1000, className: "fintech-input", value: form.requested_loan_amount, onChange: (e) => setVal("requested_loan_amount", e.target.value), required: true })),
          h("div", null, h(FieldLabel, { label: "Proposed Term (Months)" }), h("input", { type: "number", min: 12, max: 240, className: "fintech-input", value: form.proposed_term_months, onChange: (e) => setVal("proposed_term_months", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Interest Rate (% Assumed)" }), h("input", { type: "number", step: "0.1", min: 1, max: 40, className: "fintech-input", value: form.assumed_annual_interest_rate_pct, onChange: (e) => setVal("assumed_annual_interest_rate_pct", e.target.value) })),
          h("div", null, h(FieldLabel, { label: "State (Optional)" }),
            h("select", { className: "fintech-input", value: form.state, onChange: (e) => setVal("state", e.target.value) },
              US_STATES.map((st) => h("option", { key: st, value: st }, st))
            )
          )
        ),

        errorMsg && h("div", { className: "bg-rose-950/60 border border-rose-500/40 text-rose-200 rounded-xl p-3 text-xs" }, errorMsg),

        h("div", { className: "flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10" },
          h("span", { className: "text-xs text-[#8ba598]" }, "Submitting evaluates via FastAPI, persists to MySQL, and refreshes dashboard analytics."),
          h("button", { type: "submit", disabled: loading, className: "btn-emerald px-6 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2" },
            loading ? "Evaluating..." : "Evaluate & Save Assessment"
          )
        )
      ),

      resultBundle && h(AssessmentResultCard, {
        assessment: resultBundle.assessment,
        record: resultBundle.record,
        submittedInputs: resultBundle.submittedInputs,
        onDownloadPdf,
      })
    );
  }

  // ============================================================================
  // Pure JavaScript Financial Simulators Page (With Animated Risk Donuts)
  // ============================================================================

  function SimulatedRiskDonut({ riskPct, categoryLabel, tone, explanation }) {
    const clamped = Math.max(0, Math.min(100, Number(riskPct) || 0));
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - clamped / 100);
    const strokeColor = tone === "rose" ? "#f43f5e" : tone === "amber" ? "#eab308" : "#10b981";

    return h("div", { className: "bg-black/35 border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4" },
      h("div", { className: "relative w-28 h-28 shrink-0 flex items-center justify-center" },
        h("svg", { viewBox: "0 0 110 110", className: "w-full h-full -rotate-90" },
          h("circle", {
            cx: 55,
            cy: 55,
            r: radius,
            fill: "none",
            stroke: "rgba(148, 176, 162, 0.16)",
            strokeWidth: 10,
          }),
          h("circle", {
            cx: 55,
            cy: 55,
            r: radius,
            fill: "none",
            stroke: strokeColor,
            strokeWidth: 10,
            strokeLinecap: "round",
            strokeDasharray: circumference,
            strokeDashoffset: offset,
            className: "sim-donut-progress",
          })
        ),
        h("div", { className: "absolute inset-0 flex flex-col items-center justify-center text-center" },
          h("span", { className: "font-mono text-lg font-bold text-[#f2f6f3]" }, `${clamped.toFixed(0)}%`),
          h("span", { className: "text-[9px] uppercase tracking-wider text-[#8ba598]" }, "Sim. Risk")
        )
      ),
      h("div", { className: "space-y-1 text-xs flex-1" },
        h("div", { className: "flex flex-wrap items-center gap-2" },
          h("span", { className: "font-semibold text-[#f2f6f3]" }, categoryLabel),
          h("span", { className: "text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/30" }, "Simulated Estimate (Non-ML)")
        ),
        h("p", { className: "text-[#9cb5a8] leading-relaxed" }, explanation)
      )
    );
  }

  function EarlyRepaymentSimulatorSection() {
    const [erSim, setErSim] = useState({
      principal: 30000,
      annualInterestRate: 11.0,
      tenureMonths: 60,
      extraPaymentAmount: 5000,
      extraPaymentMonth: 12,
      strategy: "reduce_tenure",
    });
    const [showSchedule, setShowSchedule] = useState(false);

    const erOut = useMemo(
      () => window.LoanSimulators.calculateEarlyRepaymentComparison(erSim),
      [erSim]
    );

    const comparisonBarData = useMemo(() => {
      if (!erOut.valid) return [];
      return [
        { name: "Normal Repayment", totalInterest: erOut.totalInterestWithoutExtra, months: erOut.originalTenureMonths },
        { name: "With Extra Payment", totalInterest: erOut.totalInterestWithExtra, months: erOut.revisedTotalTenureMonths },
      ];
    }, [erOut]);

    const balanceCurveData = useMemo(() => {
      if (!erOut.valid) return [];
      const maxM = Math.max(erOut.scheduleA.length, erOut.scheduleB.length);
      const pts = [];
      for (let i = 0; i < maxM; i++) {
        const a = erOut.scheduleA[i];
        const b = erOut.scheduleB[i];
        pts.push({
          month: i + 1,
          normalBalance: a ? a.endingBalance : 0,
          earlyBalance: b ? b.endingBalance : 0,
        });
      }
      return pts;
    }, [erOut]);

    return h("div", { className: "glass-panel rounded-2xl p-6 space-y-6 border border-emerald-500/25" },
      h("div", { className: "flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4" },
        h("div", null,
          h("div", { className: "text-[11px] font-mono uppercase tracking-wider text-emerald-300" }, "Amortisation & Prepayment Engine (JavaScript)"),
          h("h3", { className: "font-editorial text-2xl font-bold text-[#f2f6f3]" }, "Early Repayment Financial Simulator"),
          h("p", { className: "text-xs text-[#9cb5a8]" },
            "Model a one-time extra principal payment in any month and compare month-by-month amortisation under both repayment strategies."
          )
        ),
        erOut.valid && h("div", { className: "flex flex-wrap gap-2 text-xs" },
          h("span", { className: "px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/35 text-emerald-300 font-mono font-semibold" },
            `Interest Saved: ${fmtMoney(erOut.totalInterestSaved)}`
          ),
          h("span", { className: "px-3 py-1 rounded-full bg-black/45 border border-white/15 text-[#e5eee9] font-mono font-semibold" },
            `Months Saved: ${erOut.monthsSaved}`
          )
        )
      ),

      // Interactive Controls
      h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" },
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: `Loan Principal (${fmtMoney(erSim.principal)})` }),
          h("input", { type: "number", min: 100, step: 500, className: "fintech-input", value: erSim.principal, onChange: (e) => setErSim({ ...erSim, principal: e.target.value }) }),
          h("input", { type: "range", min: 1000, max: 500000, step: 1000, className: "emerald-slider", value: Math.min(500000, Math.max(1000, Number(erSim.principal) || 1000)), onChange: (e) => setErSim({ ...erSim, principal: Number(e.target.value) }) })
        ),
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: `Annual Interest Rate (${erSim.annualInterestRate}%)` }),
          h("input", { type: "number", min: 0, max: 60, step: 0.25, className: "fintech-input", value: erSim.annualInterestRate, onChange: (e) => setErSim({ ...erSim, annualInterestRate: e.target.value }) }),
          h("input", { type: "range", min: 0, max: 30, step: 0.25, className: "emerald-slider", value: Math.min(30, Math.max(0, Number(erSim.annualInterestRate) || 0)), onChange: (e) => setErSim({ ...erSim, annualInterestRate: Number(e.target.value) }) })
        ),
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: `Loan Tenure (${erSim.tenureMonths} months)` }),
          h("input", { type: "number", min: 1, max: 480, step: 1, className: "fintech-input", value: erSim.tenureMonths, onChange: (e) => setErSim({ ...erSim, tenureMonths: e.target.value }) }),
          h("input", { type: "range", min: 6, max: 240, step: 6, className: "emerald-slider", value: Math.min(240, Math.max(6, Number(erSim.tenureMonths) || 6)), onChange: (e) => setErSim({ ...erSim, tenureMonths: Number(e.target.value) }) })
        ),
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: `One-Time Extra Principal (${fmtMoney(erSim.extraPaymentAmount)})` }),
          h("input", { type: "number", min: 0, step: 250, className: "fintech-input", value: erSim.extraPaymentAmount, onChange: (e) => setErSim({ ...erSim, extraPaymentAmount: e.target.value }) }),
          h("input", { type: "range", min: 0, max: Math.max(10000, Number(erSim.principal) || 50000), step: 250, className: "emerald-slider", value: Math.max(0, Number(erSim.extraPaymentAmount) || 0), onChange: (e) => setErSim({ ...erSim, extraPaymentAmount: Number(e.target.value) }) })
        ),
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: `Extra Payment Applied in Month #${erSim.extraPaymentMonth}` }),
          h("input", { type: "number", min: 1, max: Math.max(1, Number(erSim.tenureMonths) || 60), step: 1, className: "fintech-input", value: erSim.extraPaymentMonth, onChange: (e) => setErSim({ ...erSim, extraPaymentMonth: e.target.value }) }),
          h("input", { type: "range", min: 1, max: Math.max(1, Number(erSim.tenureMonths) || 60), step: 1, className: "emerald-slider", value: Math.min(Math.max(1, Number(erSim.tenureMonths) || 60), Math.max(1, Number(erSim.extraPaymentMonth) || 1)), onChange: (e) => setErSim({ ...erSim, extraPaymentMonth: Number(e.target.value) }) })
        ),
        h("div", { className: "space-y-1.5" },
          h(FieldLabel, { label: "Repayment Strategy After Extra Payment" }),
          h("div", { className: "space-y-2 pt-1" },
            [
              ["reduce_tenure", "Keep EMI unchanged & reduce loan tenure"],
              ["reduce_emi", "Reduce future EMI & keep original tenure"],
            ].map(([val, lbl]) =>
              h("label", {
                key: val,
                className: `flex items-center gap-2 text-xs px-3 py-2 rounded-xl border cursor-pointer transition ${
                  erSim.strategy === val
                    ? "bg-emerald-950/70 border-emerald-500/45 text-emerald-200"
                    : "bg-black/30 border-white/10 text-[#9cb5a8]"
                }`,
              },
                h("input", {
                  type: "radio",
                  name: "early_repayment_strategy",
                  checked: erSim.strategy === val,
                  onChange: () => setErSim({ ...erSim, strategy: val }),
                }),
                h("span", null, lbl)
              )
            )
          )
        )
      ),

      !erOut.valid
        ? h("div", { className: "bg-rose-950/60 border border-rose-500/40 text-rose-200 rounded-xl p-3.5 text-xs space-y-1" },
            erOut.errors.map((err, i) => h("div", { key: i }, err))
          )
        : h("div", { className: "space-y-6" },
            // Side-by-side Scenario A vs Scenario B
            h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-5" },
              h("div", { className: "bg-black/35 border border-white/10 rounded-2xl p-5 space-y-3" },
                h("div", { className: "text-xs font-mono uppercase tracking-wider text-[#9cb5a8]" }, "Scenario A · Normal Repayment (No Extra Payment)"),
                h("div", { className: "grid grid-cols-2 gap-3 text-xs" },
                  [
                    ["Original Monthly EMI", fmtMoney(erOut.originalMonthlyEmi)],
                    ["Original Loan Tenure", `${erOut.originalTenureMonths} months`],
                    ["Total Interest (Normal)", fmtMoney(erOut.totalInterestWithoutExtra)],
                    ["Total Repayment (Normal)", fmtMoney(Number(erSim.principal) + erOut.totalInterestWithoutExtra)],
                  ].map(([k, v]) =>
                    h("div", { key: k, className: "bg-[#08150f] border border-white/10 rounded-xl p-3" },
                      h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                      h("div", { className: "font-mono text-sm font-bold text-[#f2f6f3] mt-0.5" }, v)
                    )
                  )
                )
              ),
              h("div", { className: "bg-emerald-950/25 border border-emerald-500/35 rounded-2xl p-5 space-y-3" },
                h("div", { className: "text-xs font-mono uppercase tracking-wider text-emerald-300" },
                  `Scenario B · With Extra Principal Payment (Month ${erOut.extraPaymentMonth})`
                ),
                h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs" },
                  [
                    ["Additional Payment Applied", fmtMoney(erOut.appliedExtraPayment)],
                    ["Outstanding After Extra", fmtMoney(erOut.outstandingAfterExtra)],
                    ["Revised Monthly EMI", fmtMoney(erOut.revisedMonthlyEmi)],
                    ["Revised Remaining Tenure", `${erOut.revisedRemainingTenureMonths} mos (${erOut.revisedTotalTenureMonths} total)`],
                    ["Total Interest (With Extra)", fmtMoney(erOut.totalInterestWithExtra)],
                    ["Total Interest Saved", fmtMoney(erOut.totalInterestSaved)],
                  ].map(([k, v]) =>
                    h("div", { key: k, className: "bg-[#08150f] border border-emerald-500/20 rounded-xl p-3" },
                      h("div", { className: "text-[10px] text-[#8ba598]" }, k),
                      h("div", { className: "font-mono text-sm font-bold text-emerald-300 mt-0.5" }, v)
                    )
                  )
                )
              )
            ),

            // Comparison Visualisations (Interest & Tenure + Principal Paydown Curve)
            h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-5" },
              h("div", { className: "bg-black/30 border border-white/10 rounded-xl p-4 space-y-2" },
                h("div", { className: "flex items-center justify-between text-xs" },
                  h("span", { className: "font-semibold text-[#f2f6f3]" }, "Interest & Tenure Comparison"),
                  h("span", { className: "font-mono text-emerald-300" }, `Saved ${fmtMoney(erOut.totalInterestSaved)} · ${erOut.monthsSaved} mos`)
                ),
                h("div", { className: "h-56" },
                  RC && h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
                    h(RC.BarChart, { data: comparisonBarData },
                      h(RC.CartesianGrid, { strokeDasharray: "3 3", stroke: "rgba(148,176,162,0.12)" }),
                      h(RC.XAxis, { dataKey: "name", stroke: "#8ba598", fontSize: 11 }),
                      h(RC.YAxis, { yAxisId: "left", stroke: "#8ba598", fontSize: 11, tickFormatter: (v) => `$${Math.round(v / 1000)}k` }),
                      h(RC.YAxis, { yAxisId: "right", orientation: "right", stroke: "#eab308", fontSize: 11, unit: "m" }),
                      h(RC.Tooltip, { contentStyle: CHART_TOOLTIP_STYLE }),
                      h(RC.Legend, { wrapperStyle: { fontSize: "11px" } }),
                      h(RC.Bar, { yAxisId: "left", dataKey: "totalInterest", name: "Total Interest ($)", fill: "#10b981", radius: [6, 6, 0, 0] }),
                      h(RC.Bar, { yAxisId: "right", dataKey: "months", name: "Total Months", fill: "#eab308", radius: [6, 6, 0, 0] })
                    )
                  )
                )
              ),
              h("div", { className: "bg-black/30 border border-white/10 rounded-xl p-4 space-y-2" },
                h("div", { className: "flex items-center justify-between text-xs" },
                  h("span", { className: "font-semibold text-[#f2f6f3]" }, "Outstanding Principal Trajectory"),
                  h("span", { className: "text-[11px] text-[#8ba598]" }, "Month-by-month remaining balance")
                ),
                h("div", { className: "h-56" },
                  RC && h(RC.ResponsiveContainer, { width: "100%", height: "100%" },
                    h(RC.LineChart, { data: balanceCurveData },
                      h(RC.CartesianGrid, { strokeDasharray: "3 3", stroke: "rgba(148,176,162,0.12)" }),
                      h(RC.XAxis, { dataKey: "month", stroke: "#8ba598", fontSize: 11 }),
                      h(RC.YAxis, { stroke: "#8ba598", fontSize: 11, tickFormatter: (v) => `$${Math.round(v / 1000)}k` }),
                      h(RC.Tooltip, { contentStyle: CHART_TOOLTIP_STYLE, formatter: (v) => fmtMoney(v) }),
                      h(RC.Legend, { wrapperStyle: { fontSize: "11px" } }),
                      h(RC.Line, { type: "monotone", dataKey: "normalBalance", name: "Normal Balance", stroke: "#9cb5a8", strokeWidth: 2, dot: false }),
                      h(RC.Line, { type: "monotone", dataKey: "earlyBalance", name: "With Extra Payment", stroke: "#10b981", strokeWidth: 2.5, dot: false })
                    )
                  )
                )
              )
            ),

            // Toggle Month-by-Month Schedule
            h("div", { className: "space-y-3" },
              h("button", {
                type: "button",
                onClick: () => setShowSchedule((v) => !v),
                className: "btn-ghost px-4 py-2 rounded-xl text-xs font-semibold",
              }, showSchedule ? "Hide Month-by-Month Amortisation Schedule" : `Show Month-by-Month Amortisation Schedule (${erOut.scheduleA.length} rows)`),

              showSchedule && h("div", { className: "bg-black/35 border border-white/10 rounded-xl p-4 overflow-x-auto max-h-80 overflow-y-auto" },
                h("table", { className: "w-full text-[11px] text-left font-mono" },
                  h("thead", { className: "text-[#8ba598] border-b border-white/10 sticky top-0 bg-[#08150f]" },
                    h("tr", null,
                      h("th", { className: "py-2 pr-3" }, "Mo"),
                      h("th", { className: "py-2 pr-3" }, "Normal Pmt"),
                      h("th", { className: "py-2 pr-3" }, "Normal Int"),
                      h("th", { className: "py-2 pr-3" }, "Normal Bal"),
                      h("th", { className: "py-2 pr-3 text-emerald-300" }, "Early Pmt"),
                      h("th", { className: "py-2 pr-3 text-emerald-300" }, "Extra Prin."),
                      h("th", { className: "py-2 pr-3 text-emerald-300" }, "Early Int"),
                      h("th", { className: "py-2 text-emerald-300" }, "Early Bal")
                    )
                  ),
                  h("tbody", { className: "divide-y divide-white/5" },
                    erOut.scheduleA.map((rowA, idx) => {
                      const rowB = erOut.scheduleB[idx];
                      const isExtraMo = rowB && rowB.extraPaid > 0;
                      return h("tr", { key: rowA.month, className: isExtraMo ? "bg-emerald-950/35" : "" },
                        h("td", { className: "py-1.5 pr-3" }, rowA.month),
                        h("td", { className: "py-1.5 pr-3" }, fmtMoney(rowA.payment)),
                        h("td", { className: "py-1.5 pr-3 text-amber-200" }, fmtMoney(rowA.interestPaid)),
                        h("td", { className: "py-1.5 pr-3" }, fmtMoney(rowA.endingBalance)),
                        h("td", { className: "py-1.5 pr-3 text-emerald-300" }, rowB ? fmtMoney(rowB.payment) : "—"),
                        h("td", { className: "py-1.5 pr-3 text-emerald-400 font-semibold" }, rowB && rowB.extraPaid > 0 ? fmtMoney(rowB.extraPaid) : "—"),
                        h("td", { className: "py-1.5 pr-3 text-emerald-200" }, rowB ? fmtMoney(rowB.interestPaid) : "—"),
                        h("td", { className: "py-1.5 text-emerald-300" }, rowB ? fmtMoney(rowB.endingBalance) : "$0.00")
                      );
                    })
                  )
                )
              )
            )
          )
    );
  }

  function SimulatorsPage() {
    const [pSim, setPSim] = useState({
      monthlyIncome: 6500,
      requestedAmount: 18000,
      annualInterestRate: 11.2,
      tenureMonths: 36,
      existingMonthlyEmi: 650,
    });
    const [bSim, setBSim] = useState({
      monthlyCashFlow: 26000,
      existingMonthlyDebt: 4500,
      proposedLoanAmount: 300000,
      annualInterestRate: 11.0,
      tenureMonths: 60,
      customProposedMonthlyPayment: "",
      businessNetWorth: 750000,
    });

    const pOut = useMemo(() => window.LoanSimulators.calculatePersonalAffordability(pSim), [pSim]);
    const bOut = useMemo(() => window.LoanSimulators.calculateBusinessRepaymentCapacity(bSim), [bSim]);

    // Simulated Risk % derived cleanly from the existing calculator metrics (zero ML calls)
    const personalSimRisk = useMemo(() => {
      if (pSim.monthlyIncome <= 0 || pOut.monthlyDisposableIncome < 0) {
        return {
          pct: 92,
          tone: "rose",
          label: "High Simulated Affordability Risk",
          text: "Projected monthly debt payments exceed gross monthly income, leaving negative disposable income.",
        };
      }
      const dti = pOut.dtiRatioPct;
      const pct = Math.min(95, Math.max(8, Math.round((dti / 60) * 100)));
      if (dti > 50) {
        return { pct, tone: "rose", label: "High Simulated Affordability Risk", text: `Projected DTI (${dti}%) exceeds 50%, indicating heavy monthly repayment pressure.` };
      }
      if (dti > 36) {
        return { pct, tone: "amber", label: "Moderate Simulated Risk", text: `Projected DTI (${dti}%) is between 36% and 50%; consider a longer tenure or smaller amount to ease monthly pressure.` };
      }
      return { pct, tone: "emerald", label: "Low Simulated Affordability Risk", text: `Projected DTI (${dti}%) stays within comfortable bounds with ${fmtMoney(pOut.monthlyDisposableIncome)} monthly disposable income.` };
    }, [pSim.monthlyIncome, pOut]);

    const businessSimRisk = useMemo(() => {
      if (bSim.monthlyCashFlow <= 0) {
        return {
          pct: 94,
          tone: "rose",
          label: "High Simulated Capacity Risk",
          text: "Non-positive monthly operating cash flow cannot service debt obligations; net worth alone does not offset cash-flow deficit.",
        };
      }
      const dscr = bOut.dscr;
      const pct = Math.min(95, Math.max(8, Math.round(100 - Math.min(2.2, dscr) * 40)));
      if (dscr < 1.15) {
        return { pct, tone: "rose", label: "High Simulated Capacity Risk", text: `Simulated DSCR (${dscr}x) is below 1.15x, indicating insufficient cash-flow coverage for total debt service.` };
      }
      if (dscr < 1.35) {
        return { pct, tone: "amber", label: "Moderate Simulated Risk", text: `Simulated DSCR (${dscr}x) is borderline (1.15x–1.35x); a cash-flow dip could tighten debt coverage.` };
      }
      return { pct, tone: "emerald", label: "Low Simulated Capacity Risk", text: `Simulated DSCR (${dscr}x) shows strong operating cash-flow coverage (${bOut.projectedRepaymentCoveragePct}%) over debt obligations.` };
    }, [bSim.monthlyCashFlow, bOut]);

    const SliderControl = (label, value, min, max, step, unit, onChange) =>
      h("div", { className: "space-y-1.5" },
        h("div", { className: "flex justify-between text-xs" },
          h("span", { className: "text-[#b7cbc0]" }, label),
          h("span", { className: "font-mono font-semibold text-emerald-300" }, unit === "$" ? fmtMoney(value) : `${value}${unit}`)
        ),
        h("input", {
          type: "range",
          min,
          max,
          step,
          value,
          onChange: (e) => onChange(Number(e.target.value)),
          className: "emerald-slider",
        })
      );

    return h("div", { className: "space-y-8 fade-section" },
      h("div", null,
        h("h2", { className: "font-editorial text-3xl font-bold text-[#f2f6f3]" }, "Interactive Financial Simulators"),
        h("p", { className: "text-xs md:text-sm text-[#9cb5a8]" },
          "Instant client-side JavaScript calculations (zero ML model calls). Move sliders to stress-test EMI affordability, commercial DSCR, and simulated risk estimates."
        )
      ),

      h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-6" },
        // Personal EMI Calculator + Animated Risk Donut
        h("div", { className: "glass-panel rounded-2xl p-6 space-y-5" },
          h("div", { className: "flex items-center justify-between border-b border-white/10 pb-3" },
            h("div", null,
              h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, "Personal Loan Affordability Calculator"),
              h("p", { className: "text-[11px] text-[#8ba598]" }, "EMI = P × r × (1+r)^n / ((1+r)^n - 1)")
            ),
            h("span", { className: `text-xs px-2.5 py-1 rounded-full border font-medium ${riskBadgeStyle(pOut.affordabilityTone === "rose" ? "High" : pOut.affordabilityTone === "amber" ? "Moderate" : "Low")}` }, pOut.affordabilityLabel)
          ),
          h(SimulatedRiskDonut, {
            riskPct: personalSimRisk.pct,
            categoryLabel: personalSimRisk.label,
            tone: personalSimRisk.tone,
            explanation: personalSimRisk.text,
          }),
          h("div", { className: "space-y-4" },
            SliderControl("Gross Monthly Income", pSim.monthlyIncome, 1500, 30000, 250, "$", (v) => setPSim({ ...pSim, monthlyIncome: v })),
            SliderControl("Requested Loan Amount", pSim.requestedAmount, 1000, 60000, 500, "$", (v) => setPSim({ ...pSim, requestedAmount: v })),
            SliderControl("Annual Interest Rate", pSim.annualInterestRate, 4, 30, 0.25, "%", (v) => setPSim({ ...pSim, annualInterestRate: v })),
            SliderControl("Loan Tenure (Months)", pSim.tenureMonths, 12, 84, 6, " mos", (v) => setPSim({ ...pSim, tenureMonths: v })),
            SliderControl("Existing Monthly EMI Obligations", pSim.existingMonthlyEmi, 0, 10000, 50, "$", (v) => setPSim({ ...pSim, existingMonthlyEmi: v }))
          ),
          h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2" },
            [
              ["Monthly EMI", fmtMoney(pOut.monthlyEmi)],
              ["Total Interest", fmtMoney(pOut.totalInterest)],
              ["Total Repayment", fmtMoney(pOut.totalRepayment)],
              ["Disposable Income", fmtMoney(pOut.monthlyDisposableIncome)],
              ["Projected DTI", `${pOut.dtiRatioPct}%`],
              ["Existing EMI Burden", `${pOut.existingEmiBurdenPct}%`],
            ].map(([k, v]) => h("div", { key: k, className: "bg-black/35 rounded-xl p-3 border border-white/10" },
              h("div", { className: "text-[11px] text-[#8ba598]" }, k),
              h("div", { className: "text-sm font-bold font-mono text-[#f2f6f3] mt-0.5" }, v)
            ))
          ),
          h("p", { className: "text-[11px] text-[#7c9689] italic" }, "Disclaimer: Client-side affordability and simulated risk estimates are indicative only and do not represent a loan approval or ML prediction.")
        ),

        // Business DSCR Calculator + Animated Risk Donut
        h("div", { className: "glass-panel rounded-2xl p-6 space-y-5" },
          h("div", { className: "flex items-center justify-between border-b border-white/10 pb-3" },
            h("div", null,
              h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, "Business Repayment Capacity Calculator"),
              h("p", { className: "text-[11px] text-[#8ba598]" }, "DSCR = Net Operating Cash Flow / Total Debt Service (consistent monthly & annual periods)")
            ),
            h("span", { className: `text-xs px-2.5 py-1 rounded-full border font-medium ${riskBadgeStyle(bOut.capacityTone === "rose" ? "High" : bOut.capacityTone === "amber" ? "Moderate" : "Low")}` }, bOut.capacityStatus)
          ),
          h(SimulatedRiskDonut, {
            riskPct: businessSimRisk.pct,
            categoryLabel: businessSimRisk.label,
            tone: businessSimRisk.tone,
            explanation: businessSimRisk.text,
          }),
          h("div", { className: "space-y-4" },
            SliderControl("Monthly Business Operating Cash Flow", bSim.monthlyCashFlow, -5000, 100000, 500, "$", (v) => setBSim({ ...bSim, monthlyCashFlow: v })),
            SliderControl("Existing Monthly Debt Obligations", bSim.existingMonthlyDebt, 0, 50000, 250, "$", (v) => setBSim({ ...bSim, existingMonthlyDebt: v })),
            SliderControl("Proposed Commercial Loan Amount", bSim.proposedLoanAmount, 10000, 1500000, 10000, "$", (v) => setBSim({ ...bSim, proposedLoanAmount: v })),
            SliderControl("Business / Owner Net Worth", bSim.businessNetWorth, 0, 3000000, 25000, "$", (v) => setBSim({ ...bSim, businessNetWorth: v })),
            h("div", { className: "grid grid-cols-2 gap-3" },
              h("div", null, h(FieldLabel, { label: "Proposed Tenure (Months)" }), h("input", { type: "number", min: 12, max: 240, className: "fintech-input", value: bSim.tenureMonths, onChange: (e) => setBSim({ ...bSim, tenureMonths: Number(e.target.value) || 60 }) })),
              h("div", null, h(FieldLabel, { label: "Override Monthly Payment ($ Opt.)" }), h("input", { type: "number", min: 0, placeholder: "Auto from loan", className: "fintech-input", value: bSim.customProposedMonthlyPayment, onChange: (e) => setBSim({ ...bSim, customProposedMonthlyPayment: e.target.value }) }))
            )
          ),
          h("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2" },
            [
              ["DSCR Ratio", `${bOut.dscr}x`],
              ["Projected Coverage", `${bOut.projectedRepaymentCoveragePct}%`],
              ["Monthly Debt Service", fmtMoney(bOut.totalMonthlyDebtObligations)],
              ["Net Monthly Surplus", fmtMoney(bOut.availableCashFlowAfterDebt)],
              ["Annual Cash Flow", fmtMoney(bOut.annualCashFlow)],
              ["Business Net Worth", fmtMoney(bOut.businessNetWorth)],
            ].map(([k, v]) => h("div", { key: k, className: "bg-black/35 rounded-xl p-3 border border-white/10" },
              h("div", { className: "text-[11px] text-[#8ba598]" }, k),
              h("div", { className: "text-sm font-bold font-mono text-[#f2f6f3] mt-0.5" }, v)
            ))
          ),
          h("p", { className: "text-[11px] text-amber-300/90" }, bOut.netWorthCaveat)
        )
      ),

      h(EarlyRepaymentSimulatorSection)
    );
  }

  // ============================================================================
  // Lending Partners & Market Insights (Wells Fargo, PNC Bank, U.S. Bank)
  // ============================================================================

  function LendingPartnersPage() {
    const [compareMode, setCompareMode] = useState(false);

    return h("div", { className: "space-y-6 fade-section" },
      h("div", { className: "flex flex-wrap items-end justify-between gap-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-3xl font-bold text-[#f2f6f3]" }, "Lending Partners & Market Insights"),
          h("p", { className: "text-xs md:text-sm text-[#9cb5a8]" },
            "Published personal-loan benchmarks from major U.S. banks. APR ranges are published disclosures—not guaranteed borrower offers."
          )
        ),
        h("button", {
          onClick: () => setCompareMode((v) => !v),
          className: "btn-ghost px-4 py-2 rounded-xl text-xs font-semibold",
        }, compareMode ? "Switch to Card View" : "Side-by-Side Comparison Table")
      ),

      compareMode
        ? h("div", { className: "glass-panel rounded-2xl p-6 overflow-x-auto" },
            h("table", { className: "w-full text-xs text-left" },
              h("thead", { className: "text-[#8ba598] border-b border-white/10" },
                h("tr", null,
                  h("th", { className: "py-2.5 pr-4" }, "Feature"),
                  VERIFIED_BANKS.map((b) => h("th", { key: b.id, className: "py-2.5 pr-4 text-emerald-300 font-semibold" }, b.name))
                )
              ),
              h("tbody", { className: "divide-y divide-white/10" },
                [
                  ["Published APR Range", (b) => b.aprRange],
                  ["Loan Amount Range", (b) => b.amountRange],
                  ["Repayment Terms", (b) => b.repaymentTerms],
                  ["Key Advantages", (b) => b.advantages[0]],
                  ["Key Eligibility Restriction", (b) => b.restrictions[0]],
                  ["Last Verified", (b) => b.lastVerified],
                ].map(([label, fn]) => h("tr", { key: label },
                  h("td", { className: "py-3 pr-4 font-semibold text-[#e2ece6]" }, label),
                  VERIFIED_BANKS.map((b) => h("td", { key: b.id, className: "py-3 pr-4 text-[#b7cbc0]" }, fn(b)))
                ))
              )
            )
          )
        : h("div", { className: "grid grid-cols-1 lg:grid-cols-3 gap-5" },
            VERIFIED_BANKS.map((bank) =>
              h("div", { key: bank.id, className: "glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col justify-between space-y-5" },
                h("div", { className: "space-y-4" },
                  h("div", { className: "flex items-center justify-between" },
                    h("div", { className: "flex items-center gap-3" },
                      h("div", { className: "w-11 h-11 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center font-editorial text-lg font-bold text-emerald-300" }, bank.shortCode),
                      h("div", null,
                        h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, bank.name),
                        h("span", { className: "text-[10px] text-[#8ba598]" }, `Verified ${bank.lastVerified}`)
                      )
                    ),
                    h("span", { className: "text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[#9cb5a8]" }, "Published Range")
                  ),
                  h("div", { className: "bg-black/35 rounded-xl p-3.5 border border-white/10 space-y-1.5 text-xs" },
                    h("div", { className: "flex justify-between" }, h("span", { className: "text-[#8ba598]" }, "APR Range"), h("span", { className: "font-mono font-semibold text-emerald-300" }, bank.aprRange)),
                    h("div", { className: "flex justify-between gap-2" }, h("span", { className: "text-[#8ba598]" }, "Amounts"), h("span", { className: "font-mono text-right text-[#e5eee9]" }, bank.amountRange)),
                    h("div", { className: "flex justify-between gap-2" }, h("span", { className: "text-[#8ba598]" }, "Terms"), h("span", { className: "font-mono text-right text-[#e5eee9]" }, bank.repaymentTerms))
                  ),
                  h("p", { className: "text-[11px] text-[#8ba598]" }, bank.aprNote),
                  h("div", { className: "space-y-1.5" },
                    h("div", { className: "text-[11px] font-semibold uppercase tracking-wider text-emerald-400" }, "Advantages"),
                    h("ul", { className: "text-xs text-[#b9cdc2] space-y-1 list-disc pl-4" }, bank.advantages.map((a, i) => h("li", { key: i }, a)))
                  ),
                  h("div", { className: "space-y-1.5" },
                    h("div", { className: "text-[11px] font-semibold uppercase tracking-wider text-amber-300" }, "Eligibility & Restrictions"),
                    h("ul", { className: "text-xs text-[#9cb5a8] space-y-1 list-disc pl-4" }, bank.restrictions.map((r, i) => h("li", { key: i }, r)))
                  )
                ),
                h("a", {
                  href: bank.url,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  className: "btn-emerald w-full py-2.5 rounded-xl text-xs font-semibold text-center block",
                }, `Visit Official ${bank.name} Page`)
              )
            )
          )
    );
  }

  // ============================================================================
  // Application History, CRUD, Comparison & CSV Export Page
  // ============================================================================

  function HistoryPage({ records, onRefresh, onDownloadPdf }) {
    const [filters, setFilters] = useState({ search: "", loan_category: "all", risk_bucket: "all", state: "all", min_amount: "", max_amount: "" });
    const [selectedIds, setSelectedIds] = useState([]);
    const [inspectRec, setInspectRec] = useState(null);
    const [editRec, setEditRec] = useState(null);
    const [editJsonText, setEditJsonText] = useState("");
    const [editName, setEditName] = useState("");
    const [confirmAction, setConfirmAction] = useState(null);
    const [compareOpen, setCompareOpen] = useState(false);

    const filtered = useMemo(() => {
      return records.filter((r) => {
        if (filters.search) {
          const s = filters.search.toLowerCase();
          if (!r.applicant_name.toLowerCase().includes(s) && !r.record_code.toLowerCase().includes(s)) return false;
        }
        if (filters.loan_category !== "all" && r.loan_category !== filters.loan_category) return false;
        if (filters.risk_bucket !== "all" && r.risk_bucket !== filters.risk_bucket) return false;
        if (filters.state !== "all" && (r.state || "") !== filters.state) return false;
        if (filters.min_amount !== "" && r.requested_amount < Number(filters.min_amount)) return false;
        if (filters.max_amount !== "" && r.requested_amount > Number(filters.max_amount)) return false;
        return true;
      });
    }, [records, filters]);

    const toggleSelect = (id) => {
      setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    };

    const openEdit = (rec) => {
      setEditRec(rec);
      setEditName(rec.applicant_name);
      setEditJsonText(JSON.stringify(rec.input_data, null, 2));
    };

    const saveEdit = async () => {
      try {
        const parsed = JSON.parse(editJsonText);
        const res = await fetch(`/api/applications/${editRec.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applicant_name: editName, inputs: parsed }),
        });
        if (res.ok) {
          setEditRec(null);
          await onRefresh();
        }
      } catch (e) {
        alert("Invalid JSON in editable inputs.");
      }
    };

    const handleReevaluate = async (id) => {
      const res = await fetch(`/api/applications/${id}/reevaluate`, { method: "POST" });
      if (res.ok) {
        await onRefresh();
        if (inspectRec && inspectRec.id === id) {
          const data = await res.json();
          setInspectRec(data.record);
        }
      } else {
        const err = await res.json();
        alert(err?.detail?.errors?.join("\n") || "Re-evaluation failed validation.");
      }
    };

    const executeConfirmed = async () => {
      if (!confirmAction) return;
      if (confirmAction.type === "delete") {
        await fetch(`/api/applications/${confirmAction.id}`, { method: "DELETE" });
        if (inspectRec && inspectRec.id === confirmAction.id) setInspectRec(null);
      } else if (confirmAction.type === "clear") {
        await fetch("/api/applications/clear", { method: "POST" });
        setInspectRec(null);
        setSelectedIds([]);
      }
      setConfirmAction(null);
      await onRefresh();
    };

    const comparedRecords = records.filter((r) => selectedIds.includes(r.id));

    return h("div", { className: "space-y-6 fade-section" },
      h("div", { className: "flex flex-wrap items-end justify-between gap-4" },
        h("div", null,
          h("h2", { className: "font-editorial text-3xl font-bold text-[#f2f6f3]" }, "Application History & Analyst Tools"),
          h("p", { className: "text-xs md:text-sm text-[#9cb5a8]" },
            "Full MySQL CRUD lifecycle: search, filter, edit inputs (flags outdated predictions), re-evaluate, compare side-by-side, export CSV, or restore demo data."
          )
        ),
        h("div", { className: "flex flex-wrap gap-2" },
          h("button", {
            disabled: comparedRecords.length < 2,
            onClick: () => setCompareOpen((v) => !v),
            className: "btn-ghost px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-40",
          }, `Compare Selected (${comparedRecords.length})`),
          h("button", { onClick: () => downloadCsv(filtered), className: "btn-ghost px-3.5 py-2 rounded-xl text-xs font-semibold" }, "Export CSV"),
          h("button", {
            onClick: () => setConfirmAction({ type: "clear", label: "Clear all history and restore the initial 6 labelled demonstration records?" }),
            className: "px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-950/70 text-rose-200 border border-rose-500/35 hover:bg-rose-900/80",
          }, "Clear History")
        )
      ),

      // Filter Bar
      h("div", { className: "glass-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3" },
        h("input", { placeholder: "Search name or ID...", className: "fintech-input text-xs", value: filters.search, onChange: (e) => setFilters({ ...filters, search: e.target.value }) }),
        h("select", { className: "fintech-input text-xs", value: filters.loan_category, onChange: (e) => setFilters({ ...filters, loan_category: e.target.value }) },
          h("option", { value: "all" }, "All Categories"),
          h("option", { value: "student" }, "Education Financing"),
          h("option", { value: "personal" }, "Personal & Consumer"),
          h("option", { value: "business" }, "Business & Commercial")
        ),
        h("select", { className: "fintech-input text-xs", value: filters.risk_bucket, onChange: (e) => setFilters({ ...filters, risk_bucket: e.target.value }) },
          h("option", { value: "all" }, "All Risk Levels"),
          h("option", { value: "Low Risk" }, "Low Risk"),
          h("option", { value: "Moderate Risk" }, "Moderate Risk"),
          h("option", { value: "High Risk" }, "High Risk")
        ),
        h("select", { className: "fintech-input text-xs", value: filters.state, onChange: (e) => setFilters({ ...filters, state: e.target.value }) },
          h("option", { value: "all" }, "All States"),
          US_STATES.map((st) => h("option", { key: st, value: st }, st))
        ),
        h("input", { type: "number", placeholder: "Min Amount ($)", className: "fintech-input text-xs", value: filters.min_amount, onChange: (e) => setFilters({ ...filters, min_amount: e.target.value }) }),
        h("input", { type: "number", placeholder: "Max Amount ($)", className: "fintech-input text-xs", value: filters.max_amount, onChange: (e) => setFilters({ ...filters, max_amount: e.target.value }) })
      ),

      // Side-by-Side Comparison View
      compareOpen && comparedRecords.length >= 2 && h("div", { className: "glass-panel rounded-2xl p-5 space-y-3 border border-emerald-500/35" },
        h("div", { className: "flex justify-between items-center" },
          h("h3", { className: "text-sm font-semibold text-emerald-300" }, `Side-by-Side Comparison (${comparedRecords.length} Records)`),
          h("button", { onClick: () => setCompareOpen(false), className: "text-xs text-[#9cb5a8] hover:text-white" }, "Close")
        ),
        h("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" },
          comparedRecords.map((r) => h("div", { key: r.id, className: "bg-black/40 border border-white/10 rounded-xl p-4 space-y-2 text-xs" },
            h("div", { className: "font-mono text-emerald-300" }, r.record_code),
            h("div", { className: "text-sm font-bold text-[#f2f6f3]" }, r.applicant_name),
            h("div", null, `Category: `, h("span", { className: "capitalize font-semibold" }, r.loan_category)),
            h("div", null, `Amount: `, h("span", { className: "font-mono" }, fmtMoney(r.requested_amount))),
            h("div", null, `Outcome: `, h("span", { className: "font-mono" }, r.overall_outcome)),
            h("div", null, `Risk: `, h("span", { className: `px-2 py-0.5 rounded-full ${riskBadgeStyle(r.risk_bucket)}` }, r.risk_classification)),
            h("div", { className: "text-[#8ba598]" }, r.ml_prediction_used ? "Existing XGBoost ML" : "Rule-Based Logic")
          ))
        )
      ),

      // Records Table
      h("div", { className: "glass-panel rounded-2xl p-5 overflow-x-auto" },
        h("table", { className: "w-full text-xs text-left" },
          h("thead", { className: "text-[#8ba598] border-b border-white/10" },
            h("tr", null,
              h("th", { className: "py-2 pr-2" }, "Cmp"),
              h("th", { className: "py-2 pr-3" }, "Record"),
              h("th", { className: "py-2 pr-3" }, "Applicant"),
              h("th", { className: "py-2 pr-3" }, "Category"),
              h("th", { className: "py-2 pr-3" }, "Amount"),
              h("th", { className: "py-2 pr-3" }, "Risk"),
              h("th", { className: "py-2 pr-3" }, "Status"),
              h("th", { className: "py-2 text-right" }, "Actions")
            )
          ),
          h("tbody", { className: "divide-y divide-white/5" },
            filtered.length === 0
              ? h("tr", null, h("td", { colSpan: 8, className: "py-8 text-center text-[#8ba598]" }, "No matching records found."))
              : filtered.map((r) => h("tr", { key: r.id, className: "hover:bg-white/[0.02]" },
                  h("td", { className: "py-3 pr-2" },
                    h("input", { type: "checkbox", checked: selectedIds.includes(r.id), onChange: () => toggleSelect(r.id) })
                  ),
                  h("td", { className: "py-3 pr-3 font-mono" },
                    h("div", { className: "text-[#e5eee9]" }, r.record_code),
                    h("span", { className: `text-[10px] px-1.5 py-0.5 rounded ${r.is_demo ? "bg-amber-950/70 text-amber-300" : "bg-emerald-950/80 text-emerald-300"}` }, r.is_demo ? "DEMO" : "LIVE")
                  ),
                  h("td", { className: "py-3 pr-3 font-medium text-[#f2f6f3]" }, r.applicant_name),
                  h("td", { className: "py-3 pr-3 capitalize text-[#b7cbc0]" }, r.loan_category, r.state ? ` (${r.state})` : ""),
                  h("td", { className: "py-3 pr-3 font-mono" }, fmtMoney(r.requested_amount)),
                  h("td", { className: "py-3 pr-3" }, h("span", { className: `px-2 py-0.5 rounded-full text-[11px] ${riskBadgeStyle(r.risk_bucket)}` }, r.risk_bucket)),
                  h("td", { className: "py-3 pr-3" },
                    r.needs_reevaluation
                      ? h("span", { className: "text-[11px] text-amber-300 font-semibold" }, "Inputs Edited · Re-evaluate")
                      : h("span", { className: "text-[11px] text-[#8ba598]" }, r.ml_prediction_used ? "ML Verified" : "Rule Verified")
                  ),
                  h("td", { className: "py-3 text-right space-x-1.5 whitespace-nowrap" },
                    h("button", { onClick: () => setInspectRec(r), className: "btn-ghost px-2 py-1 rounded text-[11px]" }, "View"),
                    h("button", { onClick: () => openEdit(r), className: "btn-ghost px-2 py-1 rounded text-[11px]" }, "Edit"),
                    r.needs_reevaluation && h("button", { onClick: () => handleReevaluate(r.id), className: "btn-emerald px-2 py-1 rounded text-[11px]" }, "Re-evaluate"),
                    h("button", { onClick: () => onDownloadPdf(r.id), className: "btn-ghost px-2 py-1 rounded text-[11px]" }, "PDF"),
                    h("button", {
                      onClick: () => setConfirmAction({ type: "delete", id: r.id, label: `Delete record ${r.record_code} (${r.applicant_name})?` }),
                      className: "px-2 py-1 rounded text-[11px] bg-rose-950/60 text-rose-300 border border-rose-500/30 hover:bg-rose-900/70",
                    }, "✕")
                  )
                ))
          )
        )
      ),

      // Inspect Selected Record
      inspectRec && h("div", { className: "space-y-2" },
        h("div", { className: "flex justify-between items-center" },
          h("span", { className: "text-xs text-emerald-300 font-semibold" }, `Inspecting Stored Assessment: ${inspectRec.record_code}`),
          h("button", { onClick: () => setInspectRec(null), className: "text-xs text-[#9cb5a8] hover:text-white" }, "Close Preview")
        ),
        inspectRec.needs_reevaluation && h("div", { className: "bg-amber-950/50 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200 flex justify-between items-center" },
          h("span", null, "Input values were modified after this assessment ran. Previous prediction may no longer be valid."),
          h("button", { onClick: () => handleReevaluate(inspectRec.id), className: "btn-emerald px-3 py-1 rounded-lg text-xs" }, "Re-evaluate Now")
        ),
        h(AssessmentResultCard, { assessment: inspectRec.result_data, record: inspectRec, onDownloadPdf })
      ),

      // Edit Modal
      editRec && h("div", { className: "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" },
        h("div", { className: "glass-panel rounded-2xl p-6 max-w-xl w-full space-y-4 border border-emerald-500/35" },
          h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, `Edit Record ${editRec.record_code}`),
          h("p", { className: "text-xs text-[#9cb5a8]" }, "Saving changes marks this record as needing re-evaluation so outdated predictions are never silently kept."),
          h("div", null, h(FieldLabel, { label: "Applicant Name" }), h("input", { className: "fintech-input", value: editName, onChange: (e) => setEditName(e.target.value) })),
          h("div", null, h(FieldLabel, { label: "Input Payload (JSON)" }), h("textarea", { rows: 10, className: "fintech-input font-mono text-xs", value: editJsonText, onChange: (e) => setEditJsonText(e.target.value) })),
          h("div", { className: "flex justify-end gap-2" },
            h("button", { onClick: () => setEditRec(null), className: "btn-ghost px-4 py-2 rounded-xl text-xs" }, "Cancel"),
            h("button", { onClick: saveEdit, className: "btn-emerald px-4 py-2 rounded-xl text-xs font-semibold" }, "Save Inputs")
          )
        )
      ),

      // Confirmation Modal
      confirmAction && h("div", { className: "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" },
        h("div", { className: "glass-panel rounded-2xl p-6 max-w-md w-full space-y-4 border border-rose-500/35" },
          h("h3", { className: "font-editorial text-xl font-bold text-[#f2f6f3]" }, "Confirm Action"),
          h("p", { className: "text-xs text-[#c5d6cd]" }, confirmAction.label),
          h("div", { className: "flex justify-end gap-2" },
            h("button", { onClick: () => setConfirmAction(null), className: "btn-ghost px-4 py-2 rounded-xl text-xs" }, "Cancel"),
            h("button", { onClick: executeConfirmed, className: "px-4 py-2 rounded-xl text-xs font-semibold bg-rose-700 hover:bg-rose-600 text-white" }, "Confirm")
          )
        )
      )
    );
  }

  // ============================================================================
  // Root Application Shell
  // ============================================================================

  function App() {
    const [page, setPage] = useState("overview");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [dashboard, setDashboard] = useState(null);
    const [records, setRecords] = useState([]);
    const [dbError, setDbError] = useState(null);

    const loadAllData = async () => {
      try {
        const [dRes, aRes] = await Promise.all([
          fetch("/api/dashboard"),
          fetch("/api/applications"),
        ]);
        if (dRes.ok) {
          setDashboard(await dRes.json());
          setDbError(null);
        } else {
          const err = await dRes.json().catch(() => ({}));
          setDbError(err.detail || `HTTP ${dRes.status}`);
          setDashboard((prev) => prev || { stored_summary: null });
        }
        if (aRes.ok) {
          const aJson = await aRes.json();
          setRecords(aJson.records || []);
        }
      } catch (e) {
        console.error("Failed loading dashboard/records", e);
        setDbError("Backend unreachable");
        setDashboard((prev) => prev || { stored_summary: null });
      }
    };

    useEffect(() => { loadAllData(); }, []);

    const navigate = (target) => {
      setPage(target);
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleDownloadPdf = (recordId) => {
      window.open(`/api/applications/${recordId}/report.pdf`, "_blank");
    };

    const navItems = [
      ["overview", "Overview & Analytics"],
      ["student", "01 Education"],
      ["personal", "02 Personal"],
      ["business", "03 Business"],
      ["simulators", "Simulators"],
      ["partners", "Lending Partners"],
      ["history", "History & Compare"],
    ];

    return h("div", { className: "min-h-screen flex flex-col" },
      // Top Header
      h("header", { className: "sticky top-0 z-40 backdrop-blur-xl bg-[#050c09]/85 border-b border-white/10" },
        h("div", { className: "max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4" },
          h("button", { onClick: () => navigate("overview"), className: "flex items-center gap-2.5 text-left" },
            h("div", { className: "w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-950 border border-emerald-400/40 flex items-center justify-center font-editorial text-lg font-bold text-emerald-100" }, "V"),
            h("div", null,
              h("div", { className: "font-editorial text-lg font-bold text-[#f2f6f3] leading-none" }, "Verdant Credit"),
              h("div", { className: "text-[10px] tracking-wider uppercase text-[#8ba598]" }, "Risk Analytics Platform")
            )
          ),
          h("nav", { className: "hidden lg:flex items-center gap-1.5" },
            navItems.map(([key, label]) =>
              h("button", {
                key,
                onClick: () => navigate(key),
                className: `nav-pill px-3 py-1.5 rounded-xl text-xs font-medium ${page === key ? "active" : ""}`,
              }, label)
            )
          ),
          h("button", {
            onClick: () => setMobileMenuOpen((v) => !v),
            className: "lg:hidden btn-ghost px-3 py-1.5 rounded-lg text-xs",
          }, mobileMenuOpen ? "Close" : "Menu")
        ),
        mobileMenuOpen && h("div", { className: "lg:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-1.5 bg-[#07130e]" },
          navItems.map(([key, label]) =>
            h("button", {
              key,
              onClick: () => navigate(key),
              className: `nav-pill px-3 py-2 rounded-xl text-xs font-medium text-left ${page === key ? "active" : ""}`,
            }, label)
          )
        )
      ),

      // Main Content
      h("main", { className: "flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-8" },
        page === "overview" && h(OverviewDashboard, { dashboard, records, dbError, onNavigate: navigate }),
        (page === "student" || page === "personal" || page === "business") && h(AssessmentPage, {
          category: page,
          onCompleted: loadAllData,
          onDownloadPdf: handleDownloadPdf,
        }),
        page === "simulators" && h(SimulatorsPage),
        page === "partners" && h(LendingPartnersPage),
        page === "history" && h(HistoryPage, { records, onRefresh: loadAllData, onDownloadPdf: handleDownloadPdf })
      ),

      // Footer
      h("footer", { className: "border-t border-white/10 py-6 text-center text-[11px] text-[#7c9689]" },
        "Verdant Credit Analytics · Academic Loan Risk Research Platform · Preserves existing Stage 1 & Stage 2 XGBoost models and notebook rule-based pathways."
      )
    );
  }

  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
})();
