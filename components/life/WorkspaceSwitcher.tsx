"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Workspace = { id: string; name: string; isDefault: boolean };

export function WorkspaceSwitcher() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState("");
  const [newName, setNewName] = useState("");

  async function load() {
    const res = await fetch("/api/life/workspaces");
    if (!res.ok) return;
    const data = await res.json();
    setWorkspaces(data.workspaces ?? []);
    setActiveId(data.activeWorkspaceId ?? "");
  }

  useEffect(() => {
    void load();
  }, []);

  async function switchWorkspace(id: string) {
    const res = await fetch("/api/life/workspaces/active", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: id }),
    });
    if (res.ok) {
      setActiveId(id);
      toast.success("Workspace switched");
    }
  }

  async function create() {
    if (!newName.trim()) return;
    const res = await fetch("/api/life/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, setActive: true }),
    });
    if (res.ok) {
      setNewName("");
      await load();
      toast.success("Workspace created");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Select value={activeId} onValueChange={(v) => void switchWorkspace(v)}>
          <SelectTrigger>
            <SelectValue placeholder="Workspace" />
          </SelectTrigger>
          <SelectContent>
            {workspaces.map((w) => (
              <SelectItem key={w.id} value={w.id}>
                {w.name}
                {w.isDefault ? " (default)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2">
        <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New workspace" />
        <Button type="button" variant="secondary" onClick={() => void create()}>
          Create
        </Button>
      </div>
    </div>
  );
}