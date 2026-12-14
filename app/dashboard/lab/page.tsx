"use client";

import { Switch } from "@/components/ui/switch";
import { useConnection } from "../connection";
import { DashboardHeading } from "../heading";
import { lab } from "../sections";

export default function Lab() {
  const { connected, setTestConnection } = useConnection();

  return (
    <div className="flex max-w-sm flex-col gap-4">
      <DashboardHeading>{lab.label}</DashboardHeading>
      <div className="flex items-center justify-between gap-4 rounded-xs bg-topbar-menu p-3">
        <div>
          <label htmlFor="test-connection" className="text-sm text-foreground">Simulate server connection</label>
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
    </div>
  );
}
