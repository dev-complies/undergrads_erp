import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-6 text-center space-y-4">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-danger/20 bg-danger-subtle text-danger">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-base font-semibold">
            Access restricted
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            You do not have permission to view this page. Contact your Super Admin or HR administrator if you believe this is an error.
          </p>
        </div>
        <div className="flex justify-center gap-2 pt-1">
          <Button asChild variant="secondary">
            <Link href="/">Return to Overview</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
