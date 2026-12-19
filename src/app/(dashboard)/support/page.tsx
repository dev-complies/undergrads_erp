import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function SupportPage() {
  const session = await requireSession();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Help & Support"
        description="Internal resources, keyboard shortcuts, and system status for UnderGrads OS"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Keyboard Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-muted-foreground">Open Command Palette</span>
              <kbd className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px]">
                ⌘ / Ctrl + K
              </kbd>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-muted-foreground">Close Dialog / Palette</span>
              <kbd className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px]">
                ESC
              </kbd>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workspace Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-muted-foreground">Release Phase</span>
              <Badge variant="primary">Phase 1 · Foundation</Badge>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-border">
              <span className="text-muted-foreground">Your Role</span>
              <span className="font-medium text-foreground">
                {session.role.name}
              </span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-muted-foreground">HR & IT Contact</span>
              <span className="font-mono text-foreground">
                hello@undergradsmedia.com
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
