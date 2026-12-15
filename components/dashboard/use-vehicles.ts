import { useEffect, useState } from "react";
import { restoreVehicles, vehicles, type Vehicle } from "@/lib/vehicles";

const storageKey = "logos.vehicles.v1";

export function useVehicles() {
  const [rows, setRows] = useState(vehicles);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return;
      const previous = JSON.parse(saved);
      const restored = restoreVehicles(previous);
      setRows(restored);
      if (previous !== restored) localStorage.setItem(storageKey, JSON.stringify(restored));
    } catch {
      setMessage("Saved vehicles could not be loaded.");
    }
  }, []);

  function save(next: Vehicle[]) {
    setRows(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMessage("");
    } catch {
      setMessage("Changes apply to this session only. Browser storage is unavailable.");
    }
  }

  return { rows, save, message };
}
