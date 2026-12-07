// ** React/Next.js Imports
import { useCallback, useEffect, useState } from "react";

const KEY = "fansync:flat";

/**
 * 2D card for weak devices or by choice. Defaults to flat on low-end hardware
 * (≤4 cores and ≤2 GB memory reported); the user can always switch.
 */
export function useFlatMode() {
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved != null) return setFlat(saved === "1");
    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak =
      (nav.hardwareConcurrency ?? 8) <= 4 && (nav.deviceMemory ?? 8) <= 2;
    setFlat(weak);
  }, []);

  const toggle = useCallback(() => {
    setFlat((f) => {
      localStorage.setItem(KEY, f ? "0" : "1");
      return !f;
    });
  }, []);

  return { flat, toggle };
}
