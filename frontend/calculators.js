/**
 * Pure JavaScript Financial Simulators (Zero ML / Backend Calls)
 * 1. Personal Loan Repayment Affordability Calculator (Standard EMI Formula)
 * 2. Business Repayment Capacity Calculator (Consistent-Period DSCR)
 */

(function (global) {
  "use strict";

  /**
   * Standard EMI formula:
   *   EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
   * where P = principal, r = monthly interest rate, n = tenure in months.
   */
  function calculatePersonalAffordability({
    monthlyIncome,
    requestedAmount,
    annualInterestRate,
    tenureMonths,
    existingMonthlyEmi,
  }) {
    const P = Math.max(0, Number(requestedAmount) || 0);
    const income = Math.max(0, Number(monthlyIncome) || 0);
    const ratePct = Math.max(0, Number(annualInterestRate) || 0);
    const n = Math.max(1, Math.round(Number(tenureMonths) || 1));
    const existingEmi = Math.max(0, Number(existingMonthlyEmi) || 0);

    const r = (ratePct / 100) / 12;
    let monthlyEmi = 0;
    if (P > 0) {
      if (r === 0) {
        monthlyEmi = P / n;
      } else {
        const factor = Math.pow(1 + r, n);
        monthlyEmi = (P * r * factor) / (factor - 1);
      }
    }

    const totalRepayment = monthlyEmi * n;
    const totalInterest = Math.max(0, totalRepayment - P);
    const totalMonthlyDebt = existingEmi + monthlyEmi;
    const disposableIncome = income - totalMonthlyDebt;
    const dtiRatioPct = income > 0 ? (totalMonthlyDebt / income) * 100 : 100;
    const existingBurdenPct = income > 0 ? (existingEmi / income) * 100 : 100;

    let affordabilityLabel = "Comfortable Affordability";
    let affordabilityTone = "emerald";
    if (income <= 0 || disposableIncome < 0 || dtiRatioPct > 50) {
      affordabilityLabel = "Stressed / Overextended";
      affordabilityTone = "rose";
    } else if (dtiRatioPct > 36) {
      affordabilityLabel = "Moderate Pressure (Watch DTI)";
      affordabilityTone = "amber";
    }

    return {
      monthlyEmi: round2(monthlyEmi),
      totalInterest: round2(totalInterest),
      totalRepayment: round2(totalRepayment),
      totalMonthlyDebt: round2(totalMonthlyDebt),
      monthlyDisposableIncome: round2(disposableIncome),
      dtiRatioPct: round2(dtiRatioPct),
      existingEmiBurdenPct: round2(existingBurdenPct),
      affordabilityLabel,
      affordabilityTone,
    };
  }

  /**
   * Business Repayment Capacity Calculator:
   *   DSCR = Net Operating Cash Flow / Total Debt Service
   * Both numerator and denominator are evaluated on a consistent monthly AND annual basis.
   * Net worth is displayed alongside DSCR but NEVER used as proof of repayment capacity.
   */
  function calculateBusinessRepaymentCapacity({
    monthlyCashFlow,
    existingMonthlyDebt,
    proposedLoanAmount,
    annualInterestRate,
    tenureMonths,
    customProposedMonthlyPayment,
    businessNetWorth,
  }) {
    const mCashFlow = Number(monthlyCashFlow) || 0;
    const mExistingDebt = Math.max(0, Number(existingMonthlyDebt) || 0);
    const netWorth = Number(businessNetWorth) || 0;

    let mProposedPayment = 0;
    if (customProposedMonthlyPayment !== null && customProposedMonthlyPayment !== undefined && customProposedMonthlyPayment !== "") {
      mProposedPayment = Math.max(0, Number(customProposedMonthlyPayment) || 0);
    } else {
      const pSim = calculatePersonalAffordability({
        monthlyIncome: 1,
        requestedAmount: proposedLoanAmount,
        annualInterestRate,
        tenureMonths,
        existingMonthlyEmi: 0,
      });
      mProposedPayment = pSim.monthlyEmi;
    }

    const totalMonthlyDebt = mExistingDebt + mProposedPayment;
    const annualCashFlow = mCashFlow * 12;
    const annualDebtService = totalMonthlyDebt * 12;
    const netSurplusMonthly = mCashFlow - totalMonthlyDebt;

    // Consistent-period DSCR (monthly/monthly === annual/annual)
    const dscr = annualDebtService > 0 ? annualCashFlow / annualDebtService : 0;
    const projectedCoveragePct = dscr * 100;

    let capacityStatus = "Healthy Repayment Coverage";
    let capacityTone = "emerald";
    if (mCashFlow <= 0 || dscr < 1.15) {
      capacityStatus = "Insufficient Cash-Flow Coverage (DSCR < 1.15x)";
      capacityTone = "rose";
    } else if (dscr < 1.35) {
      capacityStatus = "Borderline Coverage (1.15x - 1.35x)";
      capacityTone = "amber";
    }

    const netWorthCaveat =
      mCashFlow <= 0 || dscr < 1.15
        ? "Important: Positive net worth alone does NOT substitute for operating cash-flow repayment capacity."
        : "Net worth acts as a balance-sheet cushion; operating cash flow remains the primary repayment source.";

    return {
      monthlyCashFlow: round2(mCashFlow),
      annualCashFlow: round2(annualCashFlow),
      proposedMonthlyRepayment: round2(mProposedPayment),
      totalMonthlyDebtObligations: round2(totalMonthlyDebt),
      totalAnnualDebtService: round2(annualDebtService),
      availableCashFlowAfterDebt: round2(netSurplusMonthly),
      dscr: Math.round(dscr * 1000) / 1000,
      projectedRepaymentCoveragePct: round2(projectedCoveragePct),
      businessNetWorth: round2(netWorth),
      capacityStatus,
      capacityTone,
      netWorthCaveat,
    };
  }

  /**
   * Reverse EMI formula to estimate an indicative affordable borrowing limit
   * when an application is rejected or declined.
   *   P_max = EMI_allowed * ((1 + r)^n - 1) / (r * (1 + r)^n)
   */
  function calculateAffordableBorrowingLimit({
    monthlyIncome,
    existingMonthlyDebt,
    maxEmiToIncomePct,
    annualInterestRate,
    tenureMonths,
  }) {
    const income = Math.max(0, Number(monthlyIncome) || 0);
    const existingDebt = Math.max(0, Number(existingMonthlyDebt) || 0);
    const maxRatioPct = Math.min(80, Math.max(5, Number(maxEmiToIncomePct) || 35));
    const ratePct = Math.max(0, Number(annualInterestRate) || 0);
    const n = Math.max(1, Math.round(Number(tenureMonths) || 36));

    const maxTotalMonthlyDebt = income * (maxRatioPct / 100);
    const allowedNewEmi = Math.max(0, maxTotalMonthlyDebt - existingDebt);

    const r = (ratePct / 100) / 12;
    let suggestedPrincipal = 0;
    if (allowedNewEmi > 0) {
      if (r === 0) {
        suggestedPrincipal = allowedNewEmi * n;
      } else {
        const factor = Math.pow(1 + r, n);
        suggestedPrincipal = allowedNewEmi * (factor - 1) / (r * factor);
      }
    }

    const remainingDisposableIncome = income - existingDebt - allowedNewEmi;

    return {
      suggestedAffordableAmount: round2(suggestedPrincipal),
      suggestedMonthlyEmi: round2(allowedNewEmi),
      remainingDisposableIncome: round2(remainingDisposableIncome),
      maxTotalMonthlyDebt: round2(maxTotalMonthlyDebt),
      maxEmiToIncomePct: round2(maxRatioPct),
      annualInterestRate: round2(ratePct),
      tenureMonths: n,
    };
  }

  /**
   * Month-by-month amortisation schedule comparing:
   *  Scenario A: Normal repayment without additional payments
   *  Scenario B: Repayment with a one-time extra principal payment in month k
   * Supports two strategies:
   *  - "reduce_tenure": Keep EMI unchanged and finish earlier
   *  - "reduce_emi": Keep original remaining tenure and lower future EMI
   */
  function calculateEarlyRepaymentComparison({
    principal,
    annualInterestRate,
    tenureMonths,
    extraPaymentAmount,
    extraPaymentMonth,
    strategy,
  }) {
    const P = Number(principal);
    const ratePct = Number(annualInterestRate);
    const n = Number(tenureMonths);
    const extra = Number(extraPaymentAmount);
    const extraMonth = Number(extraPaymentMonth);
    const mode = strategy === "reduce_emi" ? "reduce_emi" : "reduce_tenure";

    const errors = [];
    if (!Number.isFinite(P) || P <= 0) errors.push("Loan principal must be greater than $0.");
    if (!Number.isFinite(ratePct) || ratePct < 0 || ratePct > 60) errors.push("Annual interest rate must be between 0% and 60%.");
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 480) errors.push("Tenure must be a whole number of months (1–480).");
    if (!Number.isFinite(extra) || extra < 0) errors.push("Additional principal payment cannot be negative.");
    if (!Number.isFinite(extraMonth) || !Number.isInteger(extraMonth) || extraMonth < 1 || (Number.isFinite(n) && extraMonth > n)) {
      errors.push("Additional payment month must be a whole number between 1 and the loan tenure.");
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    const r = (ratePct / 100) / 12;
    const baseCalc = calculatePersonalAffordability({
      monthlyIncome: 1,
      requestedAmount: P,
      annualInterestRate: ratePct,
      tenureMonths: n,
      existingMonthlyEmi: 0,
    });
    const originalEmi = baseCalc.monthlyEmi;

    // Exact unrounded monthly EMI for amortisation precision
    const exactEmi = r === 0
      ? P / n
      : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    // Scenario A: Normal schedule
    let balA = P;
    let totalInterestA = 0;
    const scheduleA = [];
    for (let m = 1; m <= n && balA > 0.005; m++) {
      const interest = balA * r;
      let principalPaid = exactEmi - interest;
      if (principalPaid > balA || m === n) {
        principalPaid = balA;
      }
      const payment = principalPaid + interest;
      balA = Math.max(0, balA - principalPaid);
      totalInterestA += interest;
      scheduleA.push({
        month: m,
        payment: round2(payment),
        principalPaid: round2(principalPaid),
        interestPaid: round2(interest),
        extraPaid: 0,
        endingBalance: round2(balA),
      });
    }

    // Scenario B: With one-time extra principal payment at month = extraMonth
    let balB = P;
    let totalInterestB = 0;
    let appliedExtra = 0;
    let outstandingAfterExtra = 0;
    let currentEmiB = exactEmi;
    let revisedFutureEmi = exactEmi;
    const scheduleB = [];

    for (let m = 1; m <= n && balB > 0.005; m++) {
      const interest = balB * r;
      let principalPaid = currentEmiB - interest;
      const isFinalScheduled = (mode === "reduce_emi" && m === n);
      if (principalPaid > balB || isFinalScheduled) {
        principalPaid = balB;
      }
      const regularPayment = principalPaid + interest;
      balB = Math.max(0, balB - principalPaid);
      totalInterestB += interest;

      let extraThisMonth = 0;
      if (m === extraMonth && balB > 0 && extra > 0) {
        extraThisMonth = Math.min(balB, extra);
        appliedExtra = extraThisMonth;
        balB = Math.max(0, balB - extraThisMonth);
        outstandingAfterExtra = balB;

        const remainingMonths = n - m;
        if (mode === "reduce_emi" && remainingMonths > 0 && balB > 0) {
          revisedFutureEmi = r === 0
            ? balB / remainingMonths
            : (balB * r * Math.pow(1 + r, remainingMonths)) / (Math.pow(1 + r, remainingMonths) - 1);
          currentEmiB = revisedFutureEmi;
        } else if (balB === 0) {
          revisedFutureEmi = 0;
        }
      } else if (m === extraMonth) {
        outstandingAfterExtra = balB;
        if (balB === 0) revisedFutureEmi = 0;
      }

      scheduleB.push({
        month: m,
        payment: round2(regularPayment + extraThisMonth),
        regularPayment: round2(regularPayment),
        principalPaid: round2(principalPaid),
        interestPaid: round2(interest),
        extraPaid: round2(extraThisMonth),
        endingBalance: round2(balB),
      });
    }

    const totalMonthsA = scheduleA.length;
    const totalMonthsB = scheduleB.length;
    const monthsSaved = Math.max(0, totalMonthsA - totalMonthsB);
    const totalInterestSaved = Math.max(0, totalInterestA - totalInterestB);

    return {
      valid: true,
      errors: [],
      strategy: mode,
      originalMonthlyEmi: round2(originalEmi),
      revisedMonthlyEmi: round2(mode === "reduce_emi" ? revisedFutureEmi : originalEmi),
      appliedExtraPayment: round2(appliedExtra),
      extraPaymentMonth: extraMonth,
      outstandingAfterExtra: round2(outstandingAfterExtra),
      originalTenureMonths: totalMonthsA,
      revisedTotalTenureMonths: totalMonthsB,
      revisedRemainingTenureMonths: Math.max(0, totalMonthsB - extraMonth),
      monthsSaved,
      totalInterestWithoutExtra: round2(totalInterestA),
      totalInterestWithExtra: round2(totalInterestB),
      totalInterestSaved: round2(totalInterestSaved),
      scheduleA,
      scheduleB,
    };
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  global.LoanSimulators = {
    calculatePersonalAffordability,
    calculateBusinessRepaymentCapacity,
    calculateAffordableBorrowingLimit,
    calculateEarlyRepaymentComparison,
  };
})(window);
