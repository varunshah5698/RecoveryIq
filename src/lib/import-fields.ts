export const IMPORT_FIELDS = [
  { key: "account_number", label: "Account number", required: true, aliases: ["accountno", "accountnumber", "loanaccount", "loanaccountnumber", "acno"] },
  { key: "borrower_name", label: "Borrower name", required: true, aliases: ["borrowername", "customername", "name", "borrower"] },
  { key: "phone", label: "Mobile number", required: true, aliases: ["phone", "mobile", "mobileno", "phonenumber", "contact"] },
  { key: "city", label: "City", required: true, aliases: ["city", "town"] },
  { key: "state", label: "State", required: true, aliases: ["state", "province"] },
  { key: "pincode", label: "PIN code", required: true, aliases: ["pincode", "pin", "postalcode", "zip"] },
  { key: "product", label: "Product", required: true, aliases: ["product", "producttype", "loantype"] },
  { key: "disbursed_amount", label: "Disbursed amount", required: true, aliases: ["disbursedamount", "disbursed", "loanamount", "sanctionedamount"] },
  { key: "emi_amount", label: "EMI amount", required: true, aliases: ["emiamount", "emi", "installment"] },
  { key: "outstanding", label: "Outstanding", required: true, aliases: ["outstanding", "outstandingamount", "balance", "principaloutstanding"] },
  { key: "overdue_amount", label: "Overdue amount", required: true, aliases: ["overdueamount", "overdue", "amountoverdue"] },
  { key: "dpd", label: "DPD", required: true, aliases: ["dpd", "dayspastdue", "delinquency"] },
  { key: "missed_emis", label: "Missed EMIs", required: true, aliases: ["missedemis", "missedinstallments", "missedemi"] },
  { key: "repayment_score", label: "Repayment score (0-100)", required: true, aliases: ["repaymentscore", "repaymenthistory", "paymenthistory"] },
  { key: "contactability", label: "Contactability (0-100)", required: true, aliases: ["contactability", "contactscore"] },
  { key: "recovery_history", label: "Recovery history (0-100)", required: true, aliases: ["recoveryhistory", "recoveryscore"] },
  { key: "branch_code", label: "Branch code", required: true, aliases: ["branchcode", "branch", "branchname"] },
  { key: "email", label: "Email", required: false, aliases: ["email", "emailaddress"] },
  { key: "language", label: "Language", required: false, aliases: ["language", "lang", "preferredlanguage"] },
  { key: "opened_at", label: "Opened date", required: false, aliases: ["openedat", "opendate", "disburseddate"] },
  { key: "last_payment_at", label: "Last payment date", required: false, aliases: ["lastpaymentat", "lastpaymentdate"] },
] as const;

export const SAMPLE_CSV = [
  "account_number,borrower_name,phone,city,state,pincode,product,disbursed_amount,emi_amount,outstanding,overdue_amount,dpd,missed_emis,repayment_score,contactability,recovery_history,branch_code,email,language,opened_at,last_payment_at",
  "MUM900009999,Ravi Menon,9876500011,Mumbai,Maharashtra,400058,Personal loan,450000,12500,268000,68000,74,3,52,64,48,MUM,ravi.menon@example.demo,en-IN,2025-04-12,2026-09-18",
  "BLR900009998,Kavya Rao,9876500022,Bengaluru,Karnataka,560038,Two-wheeler loan,180000,6800,96000,21000,38,2,71,78,66,BLR,kavya.rao@example.demo,en-IN,2025-08-03,2026-10-02",
].join("\n");

export function autoMap(headers: string[]) {
  const mapping: Record<string, string> = {};
  for (const field of IMPORT_FIELDS) {
    const match = headers.find((header) => {
      const normalized = header.toLowerCase().replace(/[^a-z0-9]/g, "");
      return (field.aliases as readonly string[]).includes(normalized) || normalized === field.key;
    });
    if (match) mapping[field.key] = match;
  }
  return mapping;
}

