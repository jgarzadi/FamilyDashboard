import { useEffect, useState } from "react";
import { getLocalTodayStr } from "../utils/dates";

/**
 * Tracks the local YYYY-MM-DD date and rolls over automatically at midnight
 * so an always-on kitchen tablet never displays yesterday's date.
 */
export function useToday(): string {
  const [todayStr, setTodayStr] = useState<string>(() => getLocalTodayStr());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getLocalTodayStr();
      setTodayStr((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return todayStr;
}
