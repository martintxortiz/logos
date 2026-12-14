"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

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
  return localStorage.getItem(testConnectionKey) === "true" ? testDetails : null;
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

  function setTestConnection(enabled: boolean) {
    localStorage.setItem(testConnectionKey, String(enabled));
    reloadConnection();
  }

  function reloadConnection() {
    setDetails(readTestConnection());
  }

  return (
    <ConnectionContext.Provider value={{ connected: details !== null, details, setTestConnection, reloadConnection }}>
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection() {
  const connection = useContext(ConnectionContext);
  if (!connection) throw new Error("useConnection must be used within ConnectionProvider");
  return connection;
}
