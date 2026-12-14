"use client";

import { Switch } from "@/components/ui/switch";
import { useConnection } from "./connection-provider";

export function ConnectionSettings() {
  const { connected, setTestConnection } = useConnection();

  return (
    <div className="flex items-center justify-between gap-4 rounded-xs bg-topbar-menu p-3">
      <div>
        <label htmlFor="test-connection" className="text-sm text-foreground">
          Simulate server connection
        </label>
        <p id="test-connection-description" className="text-xs text-muted-foreground">
          Preview the server status without connecting to a simulator.
        </p>
      </div>
      <Switch
        id="test-connection"
        aria-describedby="test-connection-description"
        checked={connected}
        onCheckedChange={setTestConnection}
      />
    </div>
  );
}
