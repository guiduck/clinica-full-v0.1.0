"use client";

import { useEffect, useState } from "react";

export function usePairingExpiry(expiresAt?: string) {
  const [expiredCode, setExpiredCode] = useState<string | null>(null);

  // Synchronize with the external clock once per code, without a polling loop.
  useEffect(() => {
    if (!expiresAt) return;
    const remaining = new Date(expiresAt).getTime() - Date.now();
    if (!(remaining > 0)) return;
    const timer = window.setTimeout(() => setExpiredCode(expiresAt), remaining);
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  if (!expiresAt) return false;
  return expiredCode === expiresAt || new Date(expiresAt).getTime() <= Date.now();
}
