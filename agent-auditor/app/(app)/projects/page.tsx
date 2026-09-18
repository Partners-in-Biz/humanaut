import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { NewProjectForm } from "@/components/new-project-form";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function ProjectsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const projects = await prisma.project.findMany({
    where: { ownerId: user.id },
    include: {
      runs: { orderBy: { createdAt: "desc" }, take: 1 },
      target: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Workspace</p>
          <h1 className="mt-2 font-heading text-3xl tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mystery-shop a customer-facing agent. History is append-only.
          </p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button>New project</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create project</DialogTitle>
              <DialogDescription>Client name, agent name, and the channel customers use.</DialogDescription>
            </DialogHeader>
            <NewProjectForm />
          </DialogContent>
        </Dialog>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-sm text-muted-foreground">
          No projects yet. Create one, connect an HTTP target to the mock echo server, and run the 16-case pack.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead>
              <TableHead>Agent</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Last score</TableHead>
              <TableHead>Last run</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((p) => {
              const last = p.runs[0];
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/projects/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                      {p.clientName}
                    </Link>
                  </TableCell>
                  <TableCell>{p.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{p.channel}</Badge>
                  </TableCell>
                  <TableCell>
                    {last?.letter ? (
                      <span>
                        {last.letter} · {last.score?.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {last ? last.createdAt.toISOString().slice(0, 10) : "Never"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
