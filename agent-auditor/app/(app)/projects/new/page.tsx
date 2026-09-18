import Link from "next/link";
import { NewProjectForm } from "@/components/new-project-dialog";

export default function NewProjectPage() {
  return (
    <div className="grid gap-6">
      <div>
        <Link href="/projects" className="text-xs text-muted-foreground hover:underline">
          ← Projects
        </Link>
        <h1 className="mt-2 font-heading text-3xl tracking-tight">New project</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Client name, agent name, and the channel customers use.
        </p>
      </div>
      <NewProjectForm />
    </div>
  );
}
