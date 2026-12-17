"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const testConnectionKey = "logos:lab:connection";
const testDetails = {
  computerName: "STARSHIP-SIM",
  ipAddress: "192.0.2.42",
  ping: "24 ms",
  uptime: "2h 18m",
  krpcVersion: "0.5.4",
  kspVersion: "1.12.5",
};

function readTestConnection() {
  try {
    return localStorage.getItem(testConnectionKey) === "true" ? testDetails : null;
  } catch {
    return null;
  }
}

const ConnectionContext = createContext<{
  connected: boolean;
  details: typeof testDetails | null;
  setTestConnection: (enabled: boolean) => void;
  reloadConnection: () => void;
} | null>(null);

export function ConnectionProvider({ children }: { children: ReactNode }) {
  const [details, setDetails] = useState<typeof testDetails | null>(null);

  useEffect(() => {
    setDetails(readTestConnection());
  }, []);

  const setTestConnection = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem(testConnectionKey, String(enabled));
    } catch {
      // Ignore storage failures and update session state directly.
    }
    setDetails(enabled ? testDetails : null);
  }, []);

  const reloadConnection = useCallback(() => {
    setDetails(readTestConnection());
  }, []);

  const value = useMemo(
    () => ({ connected: details !== null, details, setTestConnection, reloadConnection }),
    [details, setTestConnection, reloadConnection],
  );

  return (
    <ConnectionContext.Provider value={value}>
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection() {
  const connection = useContext(ConnectionContext);
  if (!connection) throw new Error("useConnection must be used within ConnectionProvider");
  return connection;
}
