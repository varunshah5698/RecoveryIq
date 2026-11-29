import { describe, expect, it } from "vitest";
import { IMPORT_FIELDS, SAMPLE_CSV, autoMap } from "@/lib/import-fields";

describe("import column mapping", () => {
  it("maps human spreadsheet headers to required fields", () => {
    const headers = [
      "Account No",
      "Customer Name",
      "Mobile",
      "City",
      "State",
      "PIN Code",
      "Product",
      "Disbursed Amount",
      "EMI",
      "Outstanding",
      "Overdue",
      "DPD",
      "Missed EMIs",
      "Repayment Score",
      "Contactability",
      "Recovery History",
      "Branch Code",
    ];
    const mapping = autoMap(headers);
    for (const field of IMPORT_FIELDS.filter((f) => f.required)) {
      expect(mapping[field.key], `missing ${field.key}`).toBeTruthy();
    }
    expect(mapping.account_number).toBe("Account No");
    expect(mapping.branch_code).toBe("Branch Code");
  });

  it("leaves unmapped optional fields empty", () => {
    const mapping = autoMap(["Account No", "Customer Name"]);
    expect(mapping.email).toBeUndefined();
    expect(mapping.account_number).toBe("Account No");
  });

  it("ships a usable sample with every required column", () => {
    const headers = SAMPLE_CSV.split("\n")[0].split(",");
    for (const field of IMPORT_FIELDS) {
      expect(headers).toContain(field.key);
    }
  });
});
