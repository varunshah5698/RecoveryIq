/**
 * Plain (non-client) colour tokens. Server components must import chart colours
 * from here: importing a value from a "use client" module yields an opaque
 * client reference in the RSC graph, so the values arrive as undefined.
 */
export const CHART_COLORS = {
  lime: "#B9FF66",
  limeDeep: "#9BE84A",
  ink: "#191A23",
  grey: "#C9C9CE",
  greyDark: "#7A7B86",
  coral: "#D9644A",
  amber: "#E3B341",
  sage: "#4F8A63",
  sky: "#6B9FD4",
} as const;
