"use client";

import { createProjectAction } from "@/lib/actions/projects";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function NewProjectDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>New project</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create project</DialogTitle>
          <DialogDescription>Client name, agent name, and the channel customers use.</DialogDescription>
        </DialogHeader>
        <form action={createProjectAction} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="clientName">Client name</Label>
            <Input id="clientName" name="clientName" required placeholder="Northwind Retail" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="name">Agent name</Label>
            <Input id="name" name="name" required placeholder="Support concierge" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="channel">Channel</Label>
            <select
              id="channel"
              name="channel"
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              defaultValue="api"
            >
              <option value="web-chat">web-chat</option>
              <option value="api">api</option>
              <option value="iframe-url">iframe-url</option>
            </select>
          </div>
          <SubmitButton pendingLabel="Creating…">Create project</SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
