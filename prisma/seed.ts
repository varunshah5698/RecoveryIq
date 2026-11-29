import "dotenv/config";
import { createPrismaClient } from "../src/lib/db-client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { scoreRisk, recommendChannel, DEFAULT_RISK_RULES } from "../src/lib/risk-engine";
import { classifyStatement } from "../src/lib/sentiment-engine";
import { hashAccountNumber, maskAccountNumber, maskPhone, encryptSensitive } from "../src/lib/masking";

const db = createPrismaClient();

// ---------------------------------------------------------------------------
// deterministic helpers
// ---------------------------------------------------------------------------
let seedState = 20261128;
function rand() {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const round = (n: number, step = 100) => Math.round(n / step) * step;

const now = new Date();
function at(dayOffset: number, hour = 11, minute = 0) {
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}
const daysAgo = (n: number, hour = 12) => at(-n, hour, randInt(0, 59));
const daysAhead = (n: number) => at(n, randInt(10, 18), randInt(0, 59));
const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

// ---------------------------------------------------------------------------
// reference data
// ---------------------------------------------------------------------------
const BRANCHES = [
  { code: "MUM", name: "Mumbai Central", region: "West", city: "Mumbai", state: "Maharashtra" },
  { code: "PUN", name: "Pune Camp", region: "West", city: "Pune", state: "Maharashtra" },
  { code: "DEL", name: "Delhi Connaught Place", region: "North", city: "Delhi", state: "Delhi" },
  { code: "JAI", name: "Jaipur C-Scheme", region: "North", city: "Jaipur", state: "Rajasthan" },
  { code: "BLR", name: "Bengaluru Indiranagar", region: "South", city: "Bengaluru", state: "Karnataka" },
  { code: "HYD", name: "Hyderabad Banjara Hills", region: "South", city: "Hyderabad", state: "Telangana" },
  { code: "KOL", name: "Kolkata Salt Lake", region: "East", city: "Kolkata", state: "West Bengal" },
];

const PORTFOLIOS = [
  { code: "PF-RTL", name: "Retail Unsecured", clientName: "Horizon Bank (Demo)" },
  { code: "PF-TWL", name: "Two-Wheeler Loans", clientName: "NorthStar Finance (Demo)" },
  { code: "PF-MSME", name: "MSME Working Capital", clientName: "Meridian Capital (Demo)" },
];

const CITIES = [
  { city: "Mumbai", state: "Maharashtra", branch: "MUM", lat: 19.076, lng: 72.8777, pins: ["400001", "400058", "400703"] },
  { city: "Thane", state: "Maharashtra", branch: "MUM", lat: 19.2183, lng: 72.9781, pins: ["400601", "400607", "400610"] },
  { city: "Pune", state: "Maharashtra", branch: "PUN", lat: 18.5204, lng: 73.8567, pins: ["411001", "411004", "411038"] },
  { city: "Nagpur", state: "Maharashtra", branch: "PUN", lat: 21.1458, lng: 79.0882, pins: ["440010", "440022"] },
  { city: "Delhi", state: "Delhi", branch: "DEL", lat: 28.6139, lng: 77.209, pins: ["110001", "110016", "110024"] },
  { city: "Noida", state: "Uttar Pradesh", branch: "DEL", lat: 28.5355, lng: 77.391, pins: ["201301", "201307"] },
  { city: "Gurugram", state: "Haryana", branch: "DEL", lat: 28.4595, lng: 77.0266, pins: ["122001", "122002"] },
  { city: "Jaipur", state: "Rajasthan", branch: "JAI", lat: 26.9124, lng: 75.7873, pins: ["302001", "302017"] },
  { city: "Lucknow", state: "Uttar Pradesh", branch: "JAI", lat: 26.8467, lng: 80.9462, pins: ["226001", "226010"] },
  { city: "Bengaluru", state: "Karnataka", branch: "BLR", lat: 12.9716, lng: 77.5946, pins: ["560001", "560038", "560095"] },
  { city: "Mysuru", state: "Karnataka", branch: "BLR", lat: 12.2958, lng: 76.6394, pins: ["570001", "570008"] },
  { city: "Chennai", state: "Tamil Nadu", branch: "BLR", lat: 13.0827, lng: 80.2707, pins: ["600001", "600028"] },
  { city: "Hyderabad", state: "Telangana", branch: "HYD", lat: 17.385, lng: 78.4867, pins: ["500001", "500034", "500081"] },
  { city: "Kolkata", state: "West Bengal", branch: "KOL", lat: 22.5726, lng: 88.3639, pins: ["700001", "700091"] },
  { city: "Patna", state: "Bihar", branch: "KOL", lat: 25.5941, lng: 85.1376, pins: ["800001", "800013"] },
  { city: "Ahmedabad", state: "Gujarat", branch: "MUM", lat: 23.0225, lng: 72.5714, pins: ["380001", "380015"] },
  { city: "Surat", state: "Gujarat", branch: "MUM", lat: 21.1702, lng: 72.8311, pins: ["395001", "395007"] },
  { city: "Bhopal", state: "Madhya Pradesh", branch: "JAI", lat: 23.2599, lng: 77.4126, pins: ["462001", "462016"] },
];

const CITY_WEIGHTS: string[] = [
  ...Array(28).fill("Mumbai"),
  ...Array(8).fill("Thane"),
  ...Array(14).fill("Pune"),
  ...Array(4).fill("Nagpur"),
  ...Array(16).fill("Delhi"),
  ...Array(6).fill("Noida"),
  ...Array(5).fill("Gurugram"),
  ...Array(7).fill("Jaipur"),
  ...Array(3).fill("Lucknow"),
  ...Array(16).fill("Bengaluru"),
  ...Array(3).fill("Mysuru"),
  ...Array(5).fill("Chennai"),
  ...Array(9).fill("Hyderabad"),
  ...Array(8).fill("Kolkata"),
  ...Array(3).fill("Patna"),
  ...Array(5).fill("Ahmedabad"),
  ...Array(3).fill("Surat"),
  ...Array(2).fill("Bhopal"),
];

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Krishna", "Ishaan", "Rohan",
  "Ananya", "Diya", "Aadhya", "Saanvi", "Pari", "Anika", "Navya", "Myra", "Sara", "Ira",
  "Kabir", "Rahul", "Amit", "Vikram", "Sandeep", "Manish", "Naveen", "Karthik", "Imran", "Sourav",
  "Priya", "Neha", "Pooja", "Sneha", "Meera", "Divya", "Riya", "Shreya", "Kavya", "Nisha",
];
const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Mehta", "Patel", "Nair", "Reddy", "Rao", "Iyer", "Menon",
  "Kulkarni", "Deshpande", "Joshi", "Gokhale", "Patil", "Singh", "Yadav", "Khan", "Das", "Ghosh",
  "Banerjee", "Shetty", "Kumar", "Rathore", "Jain", "Saini", "Varma", "Chopra", "Bose", "Pillai",
];

const STATEMENTS: { text: string; language: string }[] = [
  { text: "पैसा नहीं है, नौकरी चली गई है। कुछ दिन का समय चाहिए।", language: "hi-IN" },
  { text: "मेडिकल खर्च के कारण तंगी है, अगले हफ्ते पेमेंट कर दूंगा।", language: "hi-IN" },
  { text: "कल पेमेंट कर दूंगा, बस लिंक भेज दीजिए।", language: "hi-IN" },
  { text: "UPI payment failed twice, technical issue है।", language: "hi-IN" },
  { text: "माझ्याकडे पैसे नाहीत, पगार उशिरा आला आहे.", language: "mr-IN" },
  { text: "मी पुढच्या आठवड्यात भर दूंगा, थोडा वेळ द्या.", language: "mr-IN" },
  { text: "माझ्या खात्यावर चुकीचा चार्ज लावला आहे, तो काढा.", language: "mr-IN" },
  { text: "I lost my job last month. I will pay once I get my salary.", language: "en-IN" },
  { text: "The payment went through but the app shows failed. Please check.", language: "en-IN" },
  { text: "I am willing to pay the full amount by Friday, please share the link.", language: "en-IN" },
  { text: "My wife is in hospital, I need two weeks before I can pay.", language: "en-IN" },
  { text: "Nobody called me before, I did not receive any reminder.", language: "en-IN" },
  { text: "कंपनी में सैलरी रुकी हुई है, थोड़ा समय चाहिए।", language: "hi-IN" },
  { text: "मला पगार मिळाल्यावर भरायचं आहे, कृपया थांबा.", language: "mr-IN" },
  { text: "I dispute the late payment charges on this account.", language: "en-IN" },
  { text: "Will pay ₹5,000 tomorrow and the rest next month.", language: "en-IN" },
];

const VISIT_NOTES = [
  "Borrower met at residence. Explained outstanding and shared payment link.",
  "Borrower not available; neighbour confirmed the family still resides here.",
  "Borrower requested one week to arrange funds. PTP recorded.",
  "Borrower made a part payment on the spot via sandbox link.",
  "Borrower disputed the late-payment charge and asked for a statement.",
  "Address locked, no response to repeated calls. Revisit scheduled.",
  "Borrower shared salary delay; committed to pay after the 7th.",
];

const CAMPAIGN_TEMPLATES = [
  { name: "Early DPD reminder", channel: "SMS", language: "en-IN", body: "Hi {{name}}, your payment of {{amount}} on account {{case}} is overdue. Pay securely: {{link}}" },
  { name: "Due date nudge (Hindi)", channel: "SMS", language: "hi-IN", body: "नमस्ते {{name}}, आपका {{amount}} का भुगतान बाकी है। सुरक्षित लिंक: {{link}}" },
  { name: "WhatsApp payment link", channel: "WHATSAPP", language: "en-IN", body: "Hello {{name}}, settle your overdue amount of {{amount}} securely here: {{link}}. Reply HELP for support." },
  { name: "Marathi WhatsApp reminder", channel: "WHATSAPP", language: "mr-IN", body: "नमस्कार {{name}}, आपले {{amount}} थकीत आहे. सुरक्षित पेमेंट लिंक: {{link}}" },
  { name: "Overdue notice email", channel: "EMAIL", language: "en-IN", body: "Dear {{name}}, our records show {{amount}} overdue on case {{case}}. View your statement and pay online: {{link}}" },
  { name: "Payment confirmation", channel: "SMS", language: "en-IN", body: "Thank you {{name}}. We have verified your payment of {{amount}}. Receipt: {{link}}" },
];

const REASON_CYCLE = [
  "Temporary financial difficulty",
  "Job or income loss",
  "Medical expense",
  "Payment technical issue",
  "Requests more time",
  "Willing to pay",
  "Disputes amount or charges",
  "Communication problem",
];

async function main() {
  console.log("Resetting RecoverIQ demo data…");
  await db.$executeRawUnsafe("DROP TRIGGER IF EXISTS audit_events_no_update");
  await db.$executeRawUnsafe("DROP TRIGGER IF EXISTS audit_events_no_delete");

  const deleteOrder = [
    db.paymentReceipt, db.reconciliationRecord, db.paymentWebhookEvent, db.paymentTransaction,
    db.outboundMessage, db.digitalCampaign, db.messageTemplate, db.promiseToPay, db.dispute,
    db.escalation, db.sentimentRecord, db.borrowerNote, db.visit, db.callLog, db.agentAssignment,
    db.scheduledTask, db.importError, db.importJob, db.auditEvent, db.notification,
    db.riskScore, db.caseStatusHistory, db.overdueCase, db.loanAccount, db.agentTerritory,
    db.agent, db.borrower, db.communicationPreference, db.passwordResetToken, db.user,
    db.branch, db.portfolio, db.scoringRuleVersion,
  ];
  for (const model of deleteOrder) await (model as { deleteMany: () => Promise<unknown> }).deleteMany();

  const passwordHash = await bcrypt.hash("Demo@1234", 10);
  const nowYear = now.getFullYear();

  // branches & portfolios -------------------------------------------------
  const branches = new Map<string, { id: string; code: string; name: string; region: string; city: string; state: string }>();
  for (const b of BRANCHES) {
    const created = await db.branch.create({ data: b });
    branches.set(b.code, created);
  }
  const portfolios = new Map<string, { id: string; code: string; name: string }>();
  for (const p of PORTFOLIOS) {
    const created = await db.portfolio.create({ data: p });
    portfolios.set(p.code, created);
  }

  // users & agents --------------------------------------------------------
  const executive = await db.user.create({
    data: {
      name: "Ananya Rao",
      email: "executive@recoveriq.demo",
      passwordHash,
      role: "EXECUTIVE",
      lastLoginAt: daysAgo(0, 8),
    },
  });

  const l1ByRegion = new Map<string, { id: string; name: string }>();
  const l1Seed = [
    { region: "West", name: "Vikram Deshmukh", email: "l1.manager@recoveriq.demo", branch: "MUM" },
    { region: "North", name: "Ritu Malhotra", email: "l1.north@recoveriq.demo", branch: "DEL" },
    { region: "South", name: "Suresh Iyengar", email: "l1.south@recoveriq.demo", branch: "BLR" },
    { region: "East", name: "Moushumi Sen", email: "l1.east@recoveriq.demo", branch: "KOL" },
  ];
  for (const l1 of l1Seed) {
    const user = await db.user.create({
      data: {
        name: l1.name,
        email: l1.email,
        passwordHash,
        role: "L1_MANAGER",
        branchId: branches.get(l1.branch)!.id,
        lastLoginAt: daysAgo(1, 9),
      },
    });
    l1ByRegion.set(l1.region, user);
  }

  const l2ByBranch = new Map<string, { id: string; name: string }>();
  const l2Names: Record<string, string> = {
    MUM: "Priya Nair", PUN: "Anil Kale", DEL: "Farhan Qureshi", JAI: "Deepak Choudhary",
    BLR: "Lakshmi Hegde", HYD: "Sridhar Naidu", KOL: "Anirban Roy",
  };
  for (const b of BRANCHES) {
    const email = b.code === "MUM" ? "l2.manager@recoveriq.demo" : `l2.${b.code.toLowerCase()}@recoveriq.demo`;
    const user = await db.user.create({
      data: {
        name: l2Names[b.code],
        email,
        passwordHash,
        role: "L2_MANAGER",
        branchId: branches.get(b.code)!.id,
        lastLoginAt: daysAgo(randInt(0, 2), 9),
      },
    });
    l2ByBranch.set(b.code, user);
  }

  const agentSeed: Record<string, string[]> = {
    MUM: ["Arjun Mehta", "Sneha Kulkarni", "Rohan Patil"],
    PUN: ["Kunal Joshi", "Meera Deshpande", "Sameer Gokhale"],
    DEL: ["Rahul Verma", "Nisha Sharma", "Amit Yadav"],
    JAI: ["Aditya Rathore", "Pooja Jain", "Manish Saini"],
    BLR: ["Karthik Rao", "Divya Shetty", "Naveen Kumar"],
    HYD: ["Imran Khan", "Sriya Reddy", "Sandeep Varma"],
    KOL: ["Sourav Ghosh", "Riya Banerjee", "Debashish Das"],
  };

  interface AgentRec { id: string; userId: string; name: string; branchCode: string; branchId: string; capacity: number; status: string }
  const agents: AgentRec[] = [];
  let agentIdx = 0;
  for (const b of BRANCHES) {
    const branch = branches.get(b.code)!;
    const cityMeta = CITIES.find((c) => c.branch === b.code)!;
    for (const name of agentSeed[b.code]) {
      const isDemoAgent = b.code === "MUM" && name === "Arjun Mehta";
      const email = isDemoAgent
        ? "agent@recoveriq.demo"
        : `${name.toLowerCase().replace(/\s+/g, ".")}.${b.code.toLowerCase()}@recoveriq.demo`;
      const user = await db.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "AGENT",
          branchId: branch.id,
          lastLoginAt: isDemoAgent ? daysAgo(0, 9) : daysAgo(randInt(0, 5), 9),
        },
      });
      const agent = await db.agent.create({
        data: {
          name,
          employeeCode: `AGT-${b.code}-${String(agentIdx + 1).padStart(2, "0")}`,
          phone: `98${randInt(10000000, 99999999)}`,
          branchId: branch.id,
          capacity: isDemoAgent ? 28 : randInt(18, 30),
          status: isDemoAgent ? "ACTIVE" : chance(0.9) ? "ACTIVE" : "ON_LEAVE",
          rating: +(3.6 + rand() * 1.3).toFixed(1),
          lat: cityMeta.lat + (rand() - 0.5) * 0.12,
          lng: cityMeta.lng + (rand() - 0.5) * 0.12,
          userId: user.id,
        },
      });
      agents.push({ id: agent.id, userId: user.id, name, branchCode: b.code, branchId: branch.id, capacity: agent.capacity, status: agent.status });
      agentIdx++;
    }
  }

  const cityPins = new Map<string, string[]>();
  for (const c of CITIES) cityPins.set(c.branch, [...(cityPins.get(c.branch) ?? []), ...c.pins]);
  for (const agent of agents) {
    const pins = [...new Set(cityPins.get(agent.branchCode) ?? [])];
    const chosen = [pins[agentIdx % pins.length], pins[(agentIdx + 1) % pins.length]].filter(Boolean);
    for (const pin of chosen) {
      const cityMeta = CITIES.find((c) => c.pins.includes(pin)) ?? CITIES[0];
      await db.agentTerritory.create({
        data: { agentId: agent.id, pincode: pin, city: cityMeta.city, state: cityMeta.state },
      });
    }
  }

  // scoring rules ---------------------------------------------------------
  await db.scoringRuleVersion.createMany({
    data: [
      {
        version: "rules-1.0.0",
        label: "Baseline deterministic model",
        weights: JSON.stringify(DEFAULT_RISK_RULES.weights),
        thresholds: JSON.stringify(DEFAULT_RISK_RULES.thresholds),
        active: true,
      },
      {
        version: "rules-0.9.0",
        label: "Archived baseline",
        weights: JSON.stringify(DEFAULT_RISK_RULES.weights),
        thresholds: JSON.stringify(DEFAULT_RISK_RULES.thresholds),
        active: false,
      },
    ],
  });

  // templates -------------------------------------------------------------
  const templates = [];
  for (const t of CAMPAIGN_TEMPLATES) {
    templates.push(await db.messageTemplate.create({ data: t }));
  }

  // borrowers, accounts, cases -------------------------------------------
  const COUNT = CITY_WEIGHTS.length;
  const usedNames = new Set<string>();
  const statusPlan: string[] = [
    ...Array(18).fill("PAID"),
    ...Array(8).fill("CLOSED"),
    ...Array(7).fill("UNASSIGNED"),
    ...Array(6).fill("DISPUTED"),
    ...Array(5).fill("ESCALATED"),
    ...Array(14).fill("PTP_ACTIVE"),
    ...Array(30).fill("IN_PROGRESS"),
  ];
  while (statusPlan.length < COUNT) statusPlan.push("ASSIGNED");
  statusPlan.sort(() => rand() - 0.5);

  const cases: {
    id: string; caseCode: string; borrowerId: string; borrowerName: string; branchCode: string; branchId: string;
    city: string; state: string; pincode: string; agent: AgentRec | null; channel: string; riskScore: number;
    riskCategory: string; status: string; currentOutstanding: number; overdueAmount: number; openedAt: Date;
    accountId: string; dpd: number; emiAmount: number; phoneMasked: string;
  }[] = [];
  const balances = new Map<string, number>();
  const caseAgentUser = new Map<string, string>();
  const caseL2User = new Map<string, string>();
  const auditRows: {
    actorId: string; actorRole: string; action: string; entityType: string; entityId: string;
    caseId?: string; prevValue?: string; nextValue?: string; source: string; createdAt: Date;
  }[] = [];

  const addAudit = (row: Omit<(typeof auditRows)[number], "source"> & { source?: string }) => {
    auditRows.push({ ...row, source: row.source ?? "SEED" });
  };

  for (let i = 0; i < COUNT; i++) {
    const cityMeta = CITIES.find((c) => c.city === CITY_WEIGHTS[i])!;
    const branch = branches.get(cityMeta.branch)!;
    let name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    let guard = 0;
    while (usedNames.has(name) && guard++ < 20) name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    usedNames.add(name);

    const portfolio = pick(PORTFOLIOS);
    const portfolioRec = portfolios.get(portfolio.code)!;
    const phone = `9${randInt(100000000, 999999999)}`;
    const pincode = pick(cityMeta.pins);
    const language = cityMeta.state === "Maharashtra" ? (chance(0.6) ? "mr-IN" : "hi-IN") : chance(0.55) ? "hi-IN" : "en-IN";

    const borrower = await db.borrower.create({
      data: {
        name,
        phoneMasked: maskPhone(phone),
        phoneEnc: encryptSensitive(phone),
        email: chance(0.5) ? `${name.toLowerCase().replace(/\s+/g, ".")}@example.demo` : null,
        city: cityMeta.city,
        state: cityMeta.state,
        pincode,
        address: `${randInt(1, 120)}, ${pick(["Shanti Nagar", "Gandhi Road", "MG Layout", "Sector 12", "Lake View", "Market Road"])}, ${cityMeta.city}`,
        language,
      },
    });

    const dpdBucket = rand();
    const dpd = dpdBucket < 0.28 ? randInt(3, 30) : dpdBucket < 0.53 ? randInt(31, 60) : dpdBucket < 0.73 ? randInt(61, 90) : dpdBucket < 0.9 ? randInt(91, 180) : randInt(181, 320);
    const product = portfolio.code === "PF-TWL" ? "Two-wheeler loan" : portfolio.code === "PF-MSME" ? "Working capital" : "Personal loan";
    const disbursed =
      portfolio.code === "PF-TWL" ? round(randInt(80, 260) * 1000) :
      portfolio.code === "PF-MSME" ? round(randInt(500, 3000) * 1000) :
      round(randInt(150, 1500) * 1000);
    const emi =
      portfolio.code === "PF-TWL" ? round(randInt(3500, 9000), 50) :
      portfolio.code === "PF-MSME" ? round(randInt(18000, 85000), 100) :
      round(randInt(6000, 42000), 100);
    const outstanding = round(disbursed * (0.2 + rand() * 0.75));
    const overdueAmount = round(Math.min(outstanding, outstanding * (0.06 + rand() * 0.5)));
    const missedEmis = Math.max(1, Math.floor(dpd / 30) + randInt(0, 2));
    const repaymentScore = randInt(18, 95);
    const contactability = randInt(28, 96);
    const recoveryHistory = randInt(15, 92);
    const ptpScore = randInt(22, 94);
    const hardshipSignal = chance(0.35) ? randInt(20, 82) : 0;

    const accountNumber = `${cityMeta.branch}${String(900000000 + i * 137).padStart(10, "0")}`;
    const openedAt = daysAgo(dpd + randInt(120, 800));
    const account = await db.loanAccount.create({
      data: {
        accountNumberMasked: maskAccountNumber(accountNumber),
        accountNumberHash: hashAccountNumber(portfolio.code, accountNumber),
        borrowerId: borrower.id,
        portfolioId: portfolioRec.id,
        branchId: branch.id,
        product,
        disbursedAmount: disbursed,
        emiAmount: emi,
        outstanding,
        overdueAmount,
        dpd,
        missedEmis,
        repaymentScore,
        contactability,
        recoveryHistory,
        lastPaymentAt: chance(0.8) ? daysAgo(randInt(10, 160)) : null,
        openedAt,
      },
    });

    const consent = chance(0.88);
    const optOut = !consent || chance(0.05);
    await db.communicationPreference.create({
      data: {
        borrowerId: borrower.id,
        consent,
        optOut,
        quietStart: pick([20, 21]),
        quietEnd: pick([8, 9]),
        maxPerWeek: randInt(2, 4),
        preferredChannel: pick(["SMS", "WHATSAPP", "EMAIL"]),
      },
    });

    const risk = scoreRisk({
      dpd,
      outstanding,
      overdueAmount,
      emiAmount: emi,
      missedEmis,
      repaymentScore,
      ptpFulfilmentScore: ptpScore,
      contactability,
      recoveryHistory,
      hardshipSignal,
    });
    const decision = recommendChannel(risk, { consent, optOut, contactability });
    const channel = decision.channel;
    let status = statusPlan[i];

    if (channel === "DIGITAL" && (status === "ASSIGNED" || status === "UNASSIGNED")) status = "IN_PROGRESS";
    if (channel === "DIGITAL" && status === "ESCALATED") status = "IN_PROGRESS";

    const opened = daysAgo(Math.min(dpd + randInt(5, 40), 400));
    const caseCode = `RIQ-${nowYear}-${String(i + 1).padStart(4, "0")}`;

    let agent: AgentRec | null = null;
    if (channel === "FIELD" && !["UNASSIGNED", "PAID", "CLOSED"].includes(status)) {
      const branchAgents = agents.filter((a) => a.branchCode === cityMeta.branch && a.status !== "ON_LEAVE");
      const load = new Map<string, number>();
      for (const existing of cases) {
        if (existing.branchCode !== cityMeta.branch || !existing.agent) continue;
        load.set(existing.agent.id, (load.get(existing.agent.id) ?? 0) + 1);
      }
      const ranked = branchAgents
        .filter((a) => (load.get(a.id) ?? 0) < a.capacity)
        .sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0));
      agent = ranked[0] ?? branchAgents[0] ?? null;
    }

    const overdueCase = await db.overdueCase.create({
      data: {
        caseCode,
        loanAccountId: account.id,
        borrowerId: borrower.id,
        portfolioId: portfolioRec.id,
        branchId: branch.id,
        status,
        channel,
        channelReason: decision.reason,
        priority: risk.category,
        riskScore: risk.score,
        riskCategory: risk.category,
        assignedAgentId: agent?.id ?? null,
        assignedAt: agent ? daysAgo(randInt(2, 25)) : null,
        nextActionAt: ["PAID", "CLOSED"].includes(status) ? null : daysAhead(randInt(0, 6)),
        lastActivityAt: daysAgo(randInt(0, 12), randInt(9, 18)),
        currentOutstanding: outstanding,
        overdueAmount,
        openedAt: opened,
        closedAt: ["PAID", "CLOSED"].includes(status) ? daysAgo(randInt(1, 45)) : null,
      },
    });
    balances.set(overdueCase.id, outstanding);
    caseL2User.set(overdueCase.id, l2ByBranch.get(cityMeta.branch)!.id);
    if (agent) caseAgentUser.set(overdueCase.id, agent.userId);

    cases.push({
      id: overdueCase.id, caseCode, borrowerId: borrower.id, borrowerName: name, branchCode: cityMeta.branch,
      branchId: branch.id, city: cityMeta.city, state: cityMeta.state, pincode, agent, channel,
      riskScore: risk.score, riskCategory: risk.category, status, currentOutstanding: outstanding,
      overdueAmount, openedAt: opened, accountId: account.id, dpd, emiAmount: emi, phoneMasked: borrower.phoneMasked,
    });

    const riskRecord = await db.riskScore.create({
      data: {
        caseId: overdueCase.id,
        score: risk.score,
        category: risk.category,
        explanation: risk.explanation,
        ruleVersion: DEFAULT_RISK_RULES.version,
        createdAt: daysAgo(randInt(0, 6)),
      },
    });
    await db.riskScoreFactor.createMany({
      data: risk.factors.map((f) => ({
        riskScoreId: riskRecord.id, key: f.key, label: f.label, contribution: f.contribution,
        weight: f.weight, rawValue: f.rawValue, direction: f.direction,
      })),
    });

    await db.caseStatusHistory.create({
      data: {
        caseId: overdueCase.id,
        fromStatus: null,
        toStatus: "UNASSIGNED",
        actorId: executive.id,
        note: "Case created by intake.",
        createdAt: opened,
      },
    });
    if (status !== "UNASSIGNED") {
      await db.caseStatusHistory.create({
        data: {
          caseId: overdueCase.id,
          fromStatus: "UNASSIGNED",
          toStatus: status,
          actorId: (agent ? agent.userId : l2ByBranch.get(cityMeta.branch)!.id),
          note: status === "ASSIGNED" ? `Allocated to ${agent?.name ?? "field team"}.` : "Case progressed by operations.",
          createdAt: daysAgo(randInt(1, 20)),
        },
      });
    }

    if (agent) {
      await db.agentAssignment.create({
        data: {
          caseId: overdueCase.id,
          agentId: agent.id,
          assignedById: l2ByBranch.get(cityMeta.branch)!.id,
          assignedAt: daysAgo(randInt(2, 25)),
          reason: `Territory ${pincode} · ${risk.category} priority`,
        },
      });
    }

    addAudit({ actorId: executive.id, actorRole: "EXECUTIVE", action: "CASE_CREATED", entityType: "OverdueCase", entityId: overdueCase.id, caseId: overdueCase.id, nextValue: JSON.stringify({ caseCode, status, channel }), createdAt: opened });
    addAudit({ actorId: executive.id, actorRole: "EXECUTIVE", action: "RISK_SCORED", entityType: "RiskScore", entityId: riskRecord.id, caseId: overdueCase.id, nextValue: JSON.stringify({ score: risk.score, category: risk.category, version: DEFAULT_RISK_RULES.version }), createdAt: riskRecord.createdAt });
    if (agent) {
      addAudit({ actorId: l2ByBranch.get(cityMeta.branch)!.id, actorRole: "L2_MANAGER", action: "CASE_ASSIGNED", entityType: "AgentAssignment", entityId: overdueCase.id, caseId: overdueCase.id, nextValue: JSON.stringify({ agent: agent.name }), createdAt: daysAgo(randInt(2, 25)) });
    }
  }

  // payments --------------------------------------------------------------
  const paymentRows: {
    id: string; caseId: string; amount: number; status: string; createdAt: Date; verifiedAt: Date | null;
    channel: string; city: string; branchId: string;
  }[] = [];
  let receiptSeq = 1;
  const verifiedPayments: { caseId: string; amount: number; verifiedAt: Date; city: string; branchId: string; channel: string }[] = [];

  async function createVerifiedPayment(c: (typeof cases)[number], amount: number, verifiedAt: Date, channel = "LINK") {
    const balance = balances.get(c.id) ?? 0;
    const value = Math.min(amount, balance);
    if (value <= 0) return;
    const txn = await db.paymentTransaction.create({
      data: {
        txnRef: `TXN-${nowYear}-${randomUUID().slice(0, 8).toUpperCase()}`,
        caseId: c.id,
        borrowerId: c.borrowerId,
        amount: value,
        channel,
        status: "VERIFIED",
        gateway: "SANDBOX",
        gatewayRef: `pay_sbx_${randomUUID().slice(0, 14)}`,
        idempotencyKey: `idem_${randomUUID()}`,
        linkUrl: `/pay/${randomUUID().slice(0, 18)}`,
        linkToken: randomUUID().slice(0, 18),
        createdAt: new Date(verifiedAt.getTime() - 8 * 60 * 1000),
        confirmedAt: new Date(verifiedAt.getTime() - 4 * 60 * 1000),
        verifiedAt,
      },
    });
    await db.paymentWebhookEvent.create({
      data: {
        eventId: `evt_${randomUUID()}`,
        provider: "SANDBOX",
        signatureValid: true,
        payload: JSON.stringify({ type: "payment.confirmed", txnRef: txn.txnRef, gatewayRef: txn.gatewayRef, amount: value }),
        receivedAt: new Date(verifiedAt.getTime() - 4 * 60 * 1000),
        processedAt: verifiedAt,
        result: "VERIFIED",
      },
    });
    await db.paymentReceipt.create({
      data: {
        transactionId: txn.id,
        receiptNo: `RCPT-${nowYear}-${String(receiptSeq++).padStart(5, "0")}`,
        issuedAt: verifiedAt,
        amount: value,
      },
    });
    await db.reconciliationRecord.create({
      data: { transactionId: txn.id, status: "MATCHED", notes: "Amount and gateway reference matched during verification.", resolvedAt: verifiedAt },
    });
    balances.set(c.id, balance - value);
    verifiedPayments.push({ caseId: c.id, amount: value, verifiedAt, city: c.city, branchId: c.branchId, channel });
    paymentRows.push({ id: txn.id, caseId: c.id, amount: value, status: "VERIFIED", createdAt: txn.createdAt, verifiedAt, channel, city: c.city, branchId: c.branchId });
  }

  // historical partial payments over six months
  for (let i = 0; i < 55; i++) {
    const c = pick(cases);
    if (balances.get(c.id)! <= 0) continue;
    const offset = -randInt(5, 170);
    const amount = round((balances.get(c.id) ?? 0) * (0.05 + rand() * 0.25));
    await createVerifiedPayment(c, amount, at(offset, randInt(10, 18), randInt(0, 59)), pick(["LINK", "SMS", "WHATSAPP"]));
  }

  // full payments for paid/closed cases
  for (const c of cases) {
    if (!["PAID", "CLOSED"].includes(c.status)) continue;
    const verifiedAt = c.status === "PAID" ? at(-randInt(1, 22), randInt(10, 18), 10) : at(-randInt(30, 70), 12, 20);
    await createVerifiedPayment(c, balances.get(c.id) ?? 0, verifiedAt, pick(["LINK", "FIELD", "WHATSAPP"]));
  }

  // a handful of verified partial payments land today so the daily KPI is live
  const todayCases = cases.filter((c) => !["PAID", "CLOSED"].includes(c.status));
  for (let i = 0; i < 6; i++) {
    const c = todayCases[(i * 13 + 5) % todayCases.length];
    if (!c) continue;
    const amount = round((balances.get(c.id) ?? 0) * (0.02 + rand() * 0.06));
    await createVerifiedPayment(c, amount, at(0, 9 + i, 10 + i * 7), pick(["LINK", "SMS", "WHATSAPP"]));
  }

  // a few payments inside this month for trend / MTD
  for (let i = 0; i < 10; i++) {
    const c = pick(cases.filter((x) => !["PAID", "CLOSED"].includes(x.status)));
    if (!c) continue;
    const day = Math.max(1, now.getDate() - randInt(0, Math.min(now.getDate() - 1, 12)));
    const verifiedAt = new Date(now.getFullYear(), now.getMonth(), day, randInt(10, 18), randInt(0, 59));
    if (verifiedAt > now) verifiedAt.setTime(now.getTime() - 3600_000);
    await createVerifiedPayment(c, round((balances.get(c.id) ?? 0) * (0.1 + rand() * 0.3)), verifiedAt);
  }

  // non-final payments to show lifecycle states
  for (const [idx, status] of ["INITIATED", "PENDING", "GATEWAY_CONFIRMED", "FAILED"].entries()) {
    const c = cases[(idx + 3) * 7] ?? cases[idx];
    await db.paymentTransaction.create({
      data: {
        txnRef: `TXN-${nowYear}-PENDING-${idx + 1}`,
        caseId: c.id,
        borrowerId: c.borrowerId,
        amount: round(c.currentOutstanding * 0.15),
        channel: "LINK",
        status,
        gateway: "SANDBOX",
        gatewayRef: status === "INITIATED" ? null : `pay_sbx_pending_${idx}`,
        idempotencyKey: `idem_pending_${idx}`,
        linkUrl: `/pay/pending-${idx}`,
        linkToken: `pending-token-${idx}`,
        createdAt: daysAgo(idx + 1, 12),
        confirmedAt: status === "GATEWAY_CONFIRMED" ? daysAgo(idx, 12) : null,
        failureReason: status === "FAILED" ? "Sandbox gateway declined: insufficient funds" : null,
      },
    });
  }

  const exceptionCase = cases.find((c) => c.status === "IN_PROGRESS")!;
  const exceptionTxn = await db.paymentTransaction.create({
    data: {
      txnRef: `TXN-${nowYear}-EXC-01`,
      caseId: exceptionCase.id,
      borrowerId: exceptionCase.borrowerId,
      amount: 7500,
      channel: "WHATSAPP",
      status: "GATEWAY_CONFIRMED",
      gateway: "SANDBOX",
      gatewayRef: "pay_sbx_exception_01",
      idempotencyKey: "idem_exception_01",
      createdAt: daysAgo(2, 15),
      confirmedAt: daysAgo(2, 15),
    },
  });
  await db.reconciliationRecord.create({
    data: { transactionId: exceptionTxn.id, status: "EXCEPTION", notes: "Gateway amount (₹7,500) differs from requested amount (₹8,000). Awaiting manual review." },
  });

  // update case balances & paid status
  for (const c of cases) {
    const balance = balances.get(c.id) ?? 0;
    const paid = balance <= 0.5;
    await db.overdueCase.update({
      where: { id: c.id },
      data: {
        currentOutstanding: Math.max(0, balance),
        status: paid && c.status !== "CLOSED" ? "PAID" : c.status,
        closedAt: paid && !["CLOSED"].includes(c.status) ? daysAgo(randInt(0, 5)) : undefined,
        version: { increment: 1 },
      },
    });
    c.currentOutstanding = Math.max(0, balance);
    if (paid) c.status = "PAID";
  }

  // PTPs ------------------------------------------------------------------
  const activePtpCases = cases.filter((c) => c.status === "PTP_ACTIVE");
  const ptpRows: { caseId: string; amount: number; promisedDate: Date; status: string; brokenAt: Date | null }[] = [];
  for (const [idx, c] of activePtpCases.entries()) {
    const promisedDate = daysAhead(randInt(1, 9));
    const amount = round(c.currentOutstanding * (0.2 + rand() * 0.35));
    await db.promiseToPay.create({
      data: {
        caseId: c.id,
        borrowerId: c.borrowerId,
        amount,
        promisedDate,
        recordedAt: daysAgo(randInt(1, 12)),
        recordedById: caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!,
        agentId: c.agent?.id ?? null,
        status: "ACTIVE",
        originalStatement: STATEMENTS[idx % STATEMENTS.length].text,
      },
    });
    ptpRows.push({ caseId: c.id, amount, promisedDate, status: "ACTIVE", brokenAt: null });
    addAudit({ actorId: caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!, actorRole: "AGENT", action: "PTP_CREATED", entityType: "PromiseToPay", entityId: c.id, caseId: c.id, nextValue: JSON.stringify({ amount, promisedDate }), createdAt: daysAgo(randInt(1, 12)) });
  }

  const historyCases = cases.filter((c) => !["PAID", "CLOSED", "PTP_ACTIVE", "UNASSIGNED"].includes(c.status));
  for (let i = 0; i < 18; i++) {
    const c = pick(historyCases);
    if (!c) continue;
    const broken = i < 7;
    const promisedDate = broken ? daysAgo(randInt(1, 9)) : daysAgo(randInt(5, 40));
    const amount = round(c.currentOutstanding * 0.25);
    const actor = caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!;
    const ptp = await db.promiseToPay.create({
      data: {
        caseId: c.id,
        borrowerId: c.borrowerId,
        amount,
        promisedDate,
        recordedAt: daysAgo(randInt(10, 45)),
        recordedById: actor,
        agentId: c.agent?.id ?? null,
        status: broken ? "BROKEN" : "FULFILLED",
        originalStatement: pick(STATEMENTS).text,
        fulfilledAt: broken ? null : promisedDate,
        brokenAt: broken ? promisedDate : null,
      },
    });
    ptpRows.push({ caseId: c.id, amount, promisedDate, status: broken ? "BROKEN" : "FULFILLED", brokenAt: broken ? promisedDate : null });
    if (broken) {
      await db.escalation.create({
        data: {
          caseId: c.id,
          type: "BROKEN_PROMISE",
          reason: `Promise of ${amount} due on ${promisedDate.toISOString().slice(0, 10)} was not paid.`,
          status: "OPEN",
          createdById: actor,
          createdAt: daysAgo(randInt(0, 2)),
        },
      });
      await db.scheduledTask.create({
        data: {
          kind: "BROKEN_PTP_FOLLOW_UP",
          caseId: c.id,
          dueAt: daysAgo(0),
          status: "COMPLETED",
          payload: JSON.stringify({ ptpId: ptp.id, action: "Field follow-up" }),
          completedAt: daysAgo(0),
        },
      });
      await db.notification.create({
        data: {
          userId: caseL2User.get(c.id)!,
          title: "Promise to pay broken",
          body: `${c.caseCode} · ${c.borrowerName} missed a promise of ${amount}. Follow-up created.`,
          kind: "PTP_BROKEN",
          href: `/portfolio/${c.id}`,
          createdAt: daysAgo(randInt(0, 2)),
        },
      });
      addAudit({ actorId: actor, actorRole: "AGENT", action: "PTP_BROKEN", entityType: "PromiseToPay", entityId: ptp.id, caseId: c.id, prevValue: JSON.stringify({ status: "ACTIVE" }), nextValue: JSON.stringify({ status: "BROKEN" }), createdAt: daysAgo(randInt(0, 2)) });
    }
  }

  // visits, calls, notes, sentiment ---------------------------------------
  let visitCount = 0;
  for (const c of cases) {
    if (!c.agent || !["IN_PROGRESS", "ESCALATED", "PTP_ACTIVE", "DISPUTED"].includes(c.status)) continue;
    const visitTimes = chance(0.35) ? 2 : 1;
    for (let v = 0; v < visitTimes; v++) {
      const checkIn = daysAgo(randInt(1, 30), randInt(10, 17));
      const result = pick(["MET_BORROWER", "PROMISE_COLLECTED", "NOT_AVAILABLE", "PART_PAYMENT", "ADDRESS_NOT_FOUND", "REFUSED"]);
      const noteText = pick(VISIT_NOTES);
      await db.visit.create({
        data: {
          caseId: c.id,
          agentId: c.agent.id,
          checkInAt: checkIn,
          checkOutAt: new Date(checkIn.getTime() + randInt(10, 45) * 60000),
          lat: 19 + rand() * 9,
          lng: 72 + rand() * 16,
          accuracy: randInt(4, 30),
          result,
          notes: noteText,
          idempotencyKey: `visit-${c.id}-${v}-${randomUUID().slice(0, 6)}`,
          clientCreatedAt: checkIn,
          syncedAt: new Date(checkIn.getTime() + 120000),
          createdAt: checkIn,
        },
      });
      visitCount++;
      addAudit({ actorId: c.agent.userId, actorRole: "AGENT", action: "VISIT_RECORDED", entityType: "Visit", entityId: c.id, caseId: c.id, nextValue: JSON.stringify({ result }), source: "AGENT_MOBILE", createdAt: checkIn });

      if (chance(0.55)) {
        const statement = pick(STATEMENTS);
        const classification = classifyStatement(statement.text);
        const note = await db.borrowerNote.create({
          data: {
            caseId: c.id,
            authorId: c.agent.userId,
            source: "VISIT",
            text: statement.text,
            language: statement.language,
            sentiment: classification.label,
            confidence: classification.confidence,
            createdAt: checkIn,
          },
        });
        await db.sentimentRecord.create({
          data: {
            caseId: c.id,
            noteId: note.id,
            borrowerId: c.borrowerId,
            city: c.city,
            state: c.state,
            label: classification.label,
            confidence: classification.confidence,
            reasons: JSON.stringify(classification.reasons),
            source: "FIELD_VISIT",
            observedAt: checkIn,
          },
        });
      }
    }
    if (chance(0.6)) {
      await db.callLog.create({
        data: {
          caseId: c.id,
          agentId: c.agent.id,
          outcome: pick(["CONNECTED", "NO_ANSWER", "CALLBACK_REQUESTED", "WRONG_NUMBER"]),
          durationSec: randInt(30, 480),
          notes: "Call logged from agent mobile workspace.",
          createdAt: daysAgo(randInt(1, 20)),
        },
      });
    }
  }

  // extra borrower-submitted feedback so city samples are meaningful
  for (const c of cases) {
    if (!chance(0.62)) continue;
    const statement = pick(STATEMENTS);
    const classification = classifyStatement(statement.text);
    const observedAt = daysAgo(randInt(0, 60), randInt(9, 19));
    const author = caseL2User.get(c.id)!;
    const note = await db.borrowerNote.create({
      data: {
        caseId: c.id,
        authorId: author,
        source: chance(0.5) ? "BORROWER_FEEDBACK" : "DIGITAL",
        text: statement.text,
        language: statement.language,
        sentiment: classification.label,
        confidence: classification.confidence,
        createdAt: observedAt,
      },
    });
    await db.sentimentRecord.create({
      data: {
        caseId: c.id,
        noteId: note.id,
        borrowerId: c.borrowerId,
        city: c.city,
        state: c.state,
        label: classification.label,
        confidence: classification.confidence,
        reasons: JSON.stringify(classification.reasons),
        source: "DIGITAL_FEEDBACK",
        observedAt,
      },
    });
  }

  // disputes --------------------------------------------------------------
  const disputeCases = cases.filter((c) => c.status === "DISPUTED");
  for (const [idx, c] of disputeCases.entries()) {
    await db.dispute.create({
      data: {
        caseId: c.id,
        category: pick(["CHARGES", "PAYMENT_NOT_CREDITED", "ACCOUNT_DETAILS", "SETTLEMENT_AMOUNT"]),
        description: "Borrower disputes the outstanding amount and has requested a written statement.",
        status: idx % 2 === 0 ? "OPEN" : "UNDER_REVIEW",
        raisedAt: daysAgo(randInt(1, 20)),
        raisedById: caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!,
      },
    });
    addAudit({ actorId: caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!, actorRole: "AGENT", action: "DISPUTE_CREATED", entityType: "Dispute", entityId: c.id, caseId: c.id, createdAt: daysAgo(randInt(1, 20)) });
  }

  // escalations for escalated cases
  for (const c of cases.filter((x) => x.status === "ESCALATED")) {
    const actor = caseAgentUser.get(c.id) ?? caseL2User.get(c.id)!;
    await db.escalation.create({
      data: {
        caseId: c.id,
        type: "MANAGER_ESCALATION",
        reason: "Borrower repeatedly refused engagement; manager review requested.",
        status: "OPEN",
        createdById: actor,
        createdAt: daysAgo(randInt(1, 10)),
      },
    });
    addAudit({ actorId: actor, actorRole: "AGENT", action: "ESCALATION_CREATED", entityType: "Escalation", entityId: c.id, caseId: c.id, createdAt: daysAgo(randInt(1, 10)) });
  }

  // digital campaigns -----------------------------------------------------
  const campaigns = [
    { name: "Early DPD nudge · SMS", channel: "SMS", status: "COMPLETED", template: 0, days: -22, audience: { dpdMin: 1, dpdMax: 30, risk: ["LOW", "MEDIUM"] }, cost: 4200 },
    { name: "WhatsApp payment link · 31–60 DPD", channel: "WHATSAPP", status: "RUNNING", template: 2, days: -6, audience: { dpdMin: 31, dpdMax: 60, risk: ["LOW", "MEDIUM"] }, cost: 8600 },
    { name: "Email overdue notice · 61–90 DPD", channel: "EMAIL", status: "COMPLETED", template: 4, days: -14, audience: { dpdMin: 61, dpdMax: 90, risk: ["MEDIUM", "HIGH"] }, cost: 3100 },
    { name: "Festive settlement reminder", channel: "SMS", status: "SCHEDULED", template: 1, days: 4, audience: { dpdMin: 91, dpdMax: 180, risk: ["HIGH", "CRITICAL"] }, cost: 0 },
    { name: "Low-risk self-cure · Marathi", channel: "WHATSAPP", status: "DRAFT", template: 3, days: 0, audience: { dpdMin: 1, dpdMax: 60, risk: ["LOW"] }, cost: 0 },
  ];
  let campaignSeq = 1;
  for (const c of campaigns) {
    const template = templates[c.template];
    const campaign = await db.digitalCampaign.create({
      data: {
        name: c.name,
        channel: c.channel,
        status: c.status,
        portfolioId: portfolios.get("PF-RTL")!.id,
        audienceFilter: JSON.stringify(c.audience),
        templateId: template.id,
        scheduledAt: c.days > 0 ? daysAhead(c.days) : daysAgo(-c.days),
        createdById: l2ByBranch.get("MUM")!.id,
        cost: c.cost,
        createdAt: daysAgo(Math.max(1, -c.days)),
      },
    });
    if (c.status === "DRAFT" || c.status === "SCHEDULED") continue;

    const eligible = cases.filter((x) => x.dpd >= c.audience.dpdMin && x.dpd <= c.audience.dpdMax && !["PAID", "CLOSED"].includes(x.status));
    const targets = eligible.slice(0, Math.min(22, eligible.length));
    let sent = 0, delivered = 0, failed = 0, clicked = 0, paid = 0;
    for (const target of targets) {
      const sentAt = daysAgo(randInt(1, 20), randInt(10, 18));
      const outcome = chance(0.08) ? "FAILED" : chance(0.35) ? "CLICKED" : chance(0.9) ? "DELIVERED" : "SENT";
      sent++;
      if (outcome !== "FAILED") delivered++;
      if (outcome === "FAILED") failed++;
      if (outcome === "CLICKED") clicked++;
      const paidThis = outcome === "CLICKED" && chance(0.3);
      if (paidThis) paid++;
      await db.outboundMessage.create({
        data: {
          campaignId: campaign.id,
          caseId: target.id,
          channel: c.channel,
          templateId: template.id,
          status: outcome,
          providerRef: `sbx_msg_${campaignSeq++}`,
          sentAt,
          deliveredAt: outcome === "FAILED" ? null : new Date(sentAt.getTime() + 45000),
          clickedAt: outcome === "CLICKED" ? new Date(sentAt.getTime() + 240000) : null,
          error: outcome === "FAILED" ? "Sandbox provider: recipient unreachable" : null,
          cost: 0.35,
          createdAt: sentAt,
        },
      });
      if (outcome !== "FAILED") {
        addAudit({ actorId: l2ByBranch.get("MUM")!.id, actorRole: "L2_MANAGER", action: "MESSAGE_SENT", entityType: "OutboundMessage", entityId: target.id, caseId: target.id, nextValue: JSON.stringify({ campaign: c.name, channel: c.channel, status: outcome }), source: "SANDBOX_PROVIDER", createdAt: sentAt });
      }
    }
    await db.digitalCampaign.update({
      where: { id: campaign.id },
      data: {
        sentCount: sent,
        deliveredCount: delivered,
        failedCount: failed,
        clickedCount: clicked,
        paidCount: paid,
        recoveredAmount: round(paid * 6800),
      },
    });
    addAudit({ actorId: l2ByBranch.get("MUM")!.id, actorRole: "L2_MANAGER", action: "CAMPAIGN_CREATED", entityType: "DigitalCampaign", entityId: campaign.id, nextValue: JSON.stringify({ name: c.name, channel: c.channel }), createdAt: daysAgo(Math.max(1, -c.days)) });
  }

  // import history --------------------------------------------------------
  for (let i = 0; i < 3; i++) {
    const job = await db.importJob.create({
      data: {
        fileName: i === 0 ? "retail_unsecured_oct_batch.csv" : i === 1 ? "twowheeler_sep_batch.xlsx" : "msme_nov_batch.csv",
        portfolioId: portfolios.get(i === 1 ? "PF-TWL" : i === 2 ? "PF-MSME" : "PF-RTL")!.id,
        uploadedById: l2ByBranch.get("MUM")!.id,
        status: i === 2 ? "VALIDATED" : "COMPLETED",
        totalRows: [146, 82, 41][i],
        validRows: [139, 78, 38][i],
        duplicateRows: [4, 2, 2][i],
        errorRows: [3, 2, 1][i],
        mapping: JSON.stringify({ account_number: "Account No", borrower_name: "Customer Name", phone: "Mobile", city: "City", dpd: "DPD" }),
        createdAt: daysAgo([45, 30, 1][i], 10),
        completedAt: i === 2 ? null : daysAgo([45, 30, 1][i], 10),
      },
    });
    if (i === 0) {
      await db.importError.createMany({
        data: [
          { importJobId: job.id, rowNumber: 14, field: "phone", message: "Phone number has fewer than 10 digits.", rawRow: JSON.stringify({ Account_No: "MUM900000018", Customer: "R. Sharma" }) },
          { importJobId: job.id, rowNumber: 27, field: "dpd", message: "DPD must be a non-negative integer.", rawRow: JSON.stringify({ Account_No: "MUM900000051", DPD: "N/A" }) },
          { importJobId: job.id, rowNumber: 88, field: "branch_code", message: "Unknown branch code 'MUMBAI-2'.", rawRow: JSON.stringify({ Account_No: "MUM900000121", Branch: "MUMBAI-2" }) },
        ],
      });
    }
    addAudit({ actorId: l2ByBranch.get("MUM")!.id, actorRole: "L2_MANAGER", action: "ACCOUNT_IMPORTED", entityType: "ImportJob", entityId: job.id, nextValue: JSON.stringify({ fileName: job.fileName, validRows: job.validRows, errorRows: job.errorRows }), createdAt: job.createdAt });
  }

  // borrower self-service demo -------------------------------------------
  const demoBorrower = await db.borrower.create({
    data: {
      name: "Rohit Sharma",
      email: "borrower@recoveriq.demo",
      phoneMasked: maskPhone("9820011223"),
      phoneEnc: encryptSensitive("9820011223"),
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400058",
      language: "en-IN",
    },
  });
  const demoBorrowerUser = await db.user.create({
    data: {
      name: "Rohit Sharma",
      email: "borrower@recoveriq.demo",
      passwordHash,
      role: "BORROWER",
      borrowerId: demoBorrower.id,
      lastLoginAt: daysAgo(0, 8),
    },
  });
  const demoLoan = await db.loanApplication.create({
    data: {
      reference: "RIQ-LN-2026-DEMO01",
      borrowerId: demoBorrower.id,
      amount: 50000,
      purpose: "Working capital for my tailoring shop ahead of the festive season.",
      tenureMonths: 12,
      monthlyIncome: 48000,
      employment: "SELF_EMPLOYED",
      status: "APPROVED",
      sanctionedAmount: 40000,
      interestRate: 14,
      tenureApproved: 12,
      emiAmount: 3591,
      decisionNote: "Approved on income and repayment history.",
      decidedAt: daysAgo(6),
      createdAt: daysAgo(9),
    },
  });
  await db.repaymentOrder.create({
    data: {
      applicationId: demoLoan.id,
      borrowerId: demoBorrower.id,
      receipt: "riq_demo_repayment_0001",
      orderId: "order_demo_seed_0001",
      paymentId: "pay_demo_seed_0001",
      amount: 3591,
      status: "PAID",
      method: "upi",
      signatureVerified: true,
      paidAt: daysAgo(2),
      createdAt: daysAgo(2),
    },
  });
  await db.notification.create({
    data: {
      userId: demoBorrowerUser.id,
      title: "Your funds are approved",
      body: "RIQ-LN-2026-DEMO01: ₹40,000 sanctioned at 14% for 12 months. EMI ₹3,591.",
      kind: "LOAN",
      href: "/borrower",
      read: false,
      createdAt: daysAgo(6),
    },
  });

  // notifications ---------------------------------------------------------
  const notifications = [
    { userId: l2ByBranch.get("MUM")!.id, title: "High-risk case needs review", body: "3 critical-risk cases entered the Mumbai queue today.", kind: "RISK", href: "/risk" },
    { userId: l2ByBranch.get("MUM")!.id, title: "Payment verified", body: "A sandbox payment was verified and the case balance updated.", kind: "PAYMENT", href: "/payments" },
    { userId: l2ByBranch.get("MUM")!.id, title: "Reconciliation exception", body: "Gateway amount differs from requested amount on one transaction.", kind: "RECONCILIATION", href: "/payments?tab=reconciliation" },
    { userId: l2ByBranch.get("MUM")!.id, title: "Weekly contact cap reached", body: "4 borrowers in Mumbai hit the 3-message weekly cap.", kind: "COMPLIANCE", href: "/compliance" },
    { userId: l1ByRegion.get("West")!.id, title: "Regional target at 87%", body: "West region recovery is at 87% of the monthly target.", kind: "TARGET", href: "/dashboard" },
    { userId: executive.id, title: "Portfolio pulse", body: "Digital self-cure share improved this week across low-risk accounts.", kind: "INSIGHT", href: "/dashboard" },
    { userId: agents.find((a) => a.name === "Arjun Mehta")!.userId, title: "New visit assigned", body: "2 field visits are due in your territory today.", kind: "ASSIGNMENT", href: "/agent" },
  ];
  for (const n of notifications) {
    await db.notification.create({ data: { ...n, read: chance(0.4), createdAt: daysAgo(randInt(0, 4), randInt(9, 18)) } });
  }

  // agent totals ----------------------------------------------------------
  for (const agent of agents) {
    const agentCaseIds = cases.filter((c) => c.agent?.id === agent.id).map((c) => c.id);
    const recovered = verifiedPayments.filter((p) => agentCaseIds.includes(p.caseId)).reduce((s, p) => s + p.amount, 0);
    const visits = await db.visit.count({ where: { agentId: agent.id } });
    await db.agent.update({ where: { id: agent.id }, data: { recoveryTotal: round(recovered), visitsCompleted: visits } });
  }

  // audit bulk insert -----------------------------------------------------
  await db.auditEvent.createMany({
    data: auditRows.map(({ nextValue, ...row }) => ({
      ...row,
      eventId: randomUUID(),
      correlationId: randomUUID(),
      prevValue: row.prevValue ?? null,
      newValue: nextValue ?? null,
      caseId: row.caseId ?? null,
    })),
  });

  // login audit samples
  await db.auditEvent.createMany({
    data: [executive, ...l1ByRegion.values(), ...l2ByBranch.values()].map((user) => ({
      eventId: randomUUID(), actorId: user.id, actorRole: "EXECUTIVE", action: "LOGIN_SUCCESS",
      entityType: "User", entityId: user.id, prevValue: null, newValue: null, source: "WEB_APP",
      correlationId: randomUUID(), createdAt: daysAgo(randInt(0, 2), 9),
    })),
  });

  // append-only enforcement ----------------------------------------------
  await db.$executeRawUnsafe(`CREATE TRIGGER IF NOT EXISTS audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;`);
  await db.$executeRawUnsafe(`CREATE TRIGGER IF NOT EXISTS audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;`);

  const counts = {
    users: await db.user.count(),
    agents: await db.agent.count(),
    borrowers: await db.borrower.count(),
    cases: await db.overdueCase.count(),
    payments: await db.paymentTransaction.count(),
    verifiedPayments: await db.paymentTransaction.count({ where: { status: "VERIFIED" } }),
    ptps: await db.promiseToPay.count(),
    visits: await db.visit.count(),
    notes: await db.borrowerNote.count(),
    sentiment: await db.sentimentRecord.count(),
    audit: await db.auditEvent.count(),
    campaigns: await db.digitalCampaign.count(),
    messages: await db.outboundMessage.count(),
  };
  console.log("Seed complete", counts);
  console.log("Demo logins (password Demo@1234): executive@recoveriq.demo, l1.manager@recoveriq.demo, l2.manager@recoveriq.demo, agent@recoveriq.demo, borrower@recoveriq.demo");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
