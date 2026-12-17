import type { CSSProperties } from "react";
import type { MemberColorKey } from "../../shared/types";

export interface MemberColorStyle {
  dotStyle: CSSProperties;
  badgeStyle: CSSProperties;
  textStyle: CSSProperties;
}

export function getMemberColorStyle(colorKey: MemberColorKey | "family"): MemberColorStyle {
  if (colorKey === "family") {
    return {
      dotStyle: { backgroundColor: "var(--hb-secondary)" },
      badgeStyle: {
        backgroundColor: "var(--hb-secondary-container)",
        color: "var(--hb-on-secondary-container)",
      },
      textStyle: { color: "var(--hb-on-secondary-container)" },
    };
  }

  return {
    dotStyle: { backgroundColor: `var(--hb-m-${colorKey})` },
    badgeStyle: {
      backgroundColor: `var(--hb-m-${colorKey}-bg)`,
      color: `var(--hb-m-${colorKey}-text)`,
    },
    textStyle: { color: `var(--hb-m-${colorKey}-text)` },
  };
}
