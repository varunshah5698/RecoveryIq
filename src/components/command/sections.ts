export const SECTIONS = [
  { id: "overview", label: "Overview", hint: "Recovery, target and signals" },
  { id: "trend", label: "Trend", hint: "Monthly and daily recovery" },
  { id: "book", label: "Book matrix", hint: "DPD × risk exposure" },
  { id: "funnel", label: "Funnel", hint: "Contact to cash conversion" },
  { id: "scenario", label: "Scenario lab", hint: "What-if recovery model" },
  { id: "queue", label: "Action queue", hint: "Next best actions" },
  { id: "agents", label: "People", hint: "Agents and branches" },
  { id: "channels", label: "Behaviour", hint: "Channels, promises, sentiment" },
  { id: "watch", label: "Watchlist", hint: "Accounts you track" },
] as const;
