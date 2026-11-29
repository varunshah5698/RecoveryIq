export interface PincodeDetails {
  pincode: string;
  city: string;
  state: string;
  postOffice: string;
}

interface IndiaPostOffice {
  Name?: string;
  District?: string;
  Block?: string;
  State?: string;
}

interface IndiaPostEntry {
  Status?: string;
  PostOffice?: IndiaPostOffice[] | null;
}

/**
 * India Post returns an array with a status and a list of post offices.
 * Keep the parser pure so it can be tested without the network.
 */
export function parsePincodeResponse(pincode: string, payload: unknown): PincodeDetails | null {
  if (!Array.isArray(payload)) return null;
  const entry = payload[0] as IndiaPostEntry | undefined;
  if (!entry || entry.Status !== "Success" || !entry.PostOffice?.length) return null;

  const office = entry.PostOffice.find((item) => item.District && item.State) ?? entry.PostOffice[0];
  const city = office.District?.trim() || office.Block?.trim() || "";
  const state = office.State?.trim() || "";
  if (!city || !state) return null;

  return {
    pincode,
    city,
    state,
    postOffice: office.Name?.trim() || "",
  };
}
