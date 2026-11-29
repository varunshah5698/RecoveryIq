import { describe, expect, it } from "vitest";
import { parsePincodeResponse } from "@/lib/pincode";

const success = [
  {
    Message: "Number of pincode(s) found:1",
    Status: "Success",
    PostOffice: [
      {
        Name: "Indiranagar (Bangalore)",
        District: "Bangalore",
        Block: "Bangalore North",
        State: "Karnataka",
      },
    ],
  },
];

describe("India Post pincode parser", () => {
  it("maps a successful response to city and state", () => {
    expect(parsePincodeResponse("560038", success)).toEqual({
      pincode: "560038",
      city: "Bangalore",
      state: "Karnataka",
      postOffice: "Indiranagar (Bangalore)",
    });
  });

  it("rejects an error response", () => {
    expect(parsePincodeResponse("000000", [{ Status: "Error", PostOffice: null }])).toBeNull();
  });

  it("rejects malformed payloads", () => {
    expect(parsePincodeResponse("560038", { Status: "Success" })).toBeNull();
    expect(parsePincodeResponse("560038", [{ Status: "Success", PostOffice: [] }])).toBeNull();
    expect(parsePincodeResponse("560038", [{ Status: "Success", PostOffice: [{ Name: "X" }] }])).toBeNull();
  });
});
