import { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "@/store";
import { setCredentials } from "@/store/auth-slice";
import { setWorkspaces, Workspace } from "@/store/workspace-slice";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Upload } from "lucide-react";
import { WorkspaceAvatar } from "@/components/layout/workspace-switcher";
import toast from "react-hot-toast";
import request from "@/utils/request";
import { PasskeysCard } from "./passkeys-card";

export function SettingsPage() {
  const dispatch = useDispatch();
  const { user, account, token } = useSelector((state: RootState) => state.auth);
  const workspaces = useSelector((state: RootState) => state.workspace.workspaces);
  const [name, setName] = useState(account?.name || "");
  const [trackingDomain, setTrackingDomain] = useState(account?.tracking_domain || "");
  const [retentionDays, setRetentionDays] = useState(account?.message_retention_days ?? 180);
  const [saving, setSaving] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    setName(account?.name || "");
    setTrackingDomain(account?.tracking_domain || "");
    setRetentionDays(account?.message_retention_days ?? 180);
  }, [account?.name, account?.tracking_domain, account?.message_retention_days]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Workspace name can't be empty");
      return;
    }
    setSaving(true);
    try {
      const res = await request.patch(`/accounts/${account?.id}`, {
        account: {
          name: name.trim(),
          tracking_domain: trackingDomain.trim() || null,
          message_retention_days: retentionDays,
        },
      });
      dispatch(setCredentials({ user: user!, account: res.data, token: token! }));
      // The switcher reads names from its own list, so rename it there too.
      dispatch(
        setWorkspaces(workspaces.map((w) => (w.id === res.data.id ? { ...w, name: res.data.name } : w)))
      );
      toast.success("Settings saved");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const isAdmin = user?.role === "admin" || user?.is_super_admin === true;
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);

  // Upload or (file = null) remove the workspace logo, then mirror it into the
  // switcher's list, which reads `avatar_url`.
  const handleLogo = async (file: File | null) => {
    setLogoBusy(true);
    try {
      let res;
      if (file) {
        const formData = new FormData();
        formData.append("logo", file);
        res = await request.patch(`/accounts/${account?.id}/logo`, formData);
      } else {
        res = await request.delete(`/accounts/${account?.id}/logo`);
      }
      dispatch(setCredentials({ user: user!, account: res.data, token: token! }));
      dispatch(
        setWorkspaces(workspaces.map((w) => (w.id === res.data.id ? { ...w, avatar_url: res.data.logo_url } : w)))
      );
      toast.success(file ? "Logo updated" : "Logo removed");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to update logo");
    } finally {
      setLogoBusy(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleEmailChange = async () => {
    setSendingEmail(true);
    try {
      const res = await request.post("/users/email_change", { email: newEmail.trim() });
      toast.success(`Confirmation link sent to ${res.data.email}`);
      setNewEmail("");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to send confirmation link");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Account Settings</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Your Login Email</CardTitle>
          <CardDescription>
            You sign in with <strong>{user?.email}</strong>. To change it, enter the new address and
            click the confirmation link we send there. Nothing changes until you do.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-email">New email</Label>
              <Input
                id="new-email"
                type="email"
                placeholder="you@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <Button onClick={handleEmailChange} disabled={sendingEmail || !newEmail.trim()} size="sm">
              {sendingEmail ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending...
                </>
              ) : (
                "Send confirmation link"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <PasskeysCard />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Workspace</CardTitle>
          <CardDescription>
            How this workspace is named in the switcher and in emails we send about it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Logo</Label>
              <div className="flex items-center gap-4">
                {account && (
                  <WorkspaceAvatar
                    ws={{ id: account.id, name: account.name, avatar_url: account.logo_url } as Workspace}
                    className="h-12 w-12"
                  />
                )}
                {isAdmin && (<>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleLogo(file);
                  }}
                />
                <Button variant="outline" size="sm" disabled={logoBusy} onClick={() => logoInputRef.current?.click()}>
                  {logoBusy ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 mr-1" />
                  )}
                  {logoBusy ? "Saving…" : account?.logo_url ? "Change logo" : "Upload logo"}
                </Button>
                {account?.logo_url && (
                  <Button variant="ghost" size="sm" disabled={logoBusy} onClick={() => handleLogo(null)}>
                    Remove logo
                  </Button>
                )}
                </>)}
              </div>
              {isAdmin && (
                <p className="text-xs text-muted-foreground">PNG, JPEG, WebP or GIF, up to 2 MB. Shown cropped to a circle.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Name</Label>
              <Input
                id="workspace-name"
                placeholder="Acme Inc."
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Button onClick={handleSave} disabled={saving} size="sm">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Custom Tracking Domain</CardTitle>
          <CardDescription>
            Serve tracking links (clicks, opens, unsubscribe) from your own domain to improve
            email deliverability. HTTPS is handled automatically by Cloudflare, with no certificate
            setup on your side.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Setup (Cloudflare)</p>
              <ol className="list-decimal pl-5 space-y-1">
                <li>
                  In your domain's Cloudflare dashboard, add a <strong>CNAME</strong> record:{" "}
                  <code className="bg-muted px-1 py-0.5 rounded">track</code> →{" "}
                  <code className="bg-muted px-1 py-0.5 rounded">api.messy.sh</code>
                </li>
                <li>
                  Set the record to <strong>Proxied</strong> (orange cloud). This is required. It
                  lets Cloudflare issue and serve the HTTPS certificate for your subdomain.
                </li>
                <li>
                  Under <strong>SSL/TLS → Overview</strong>, set the mode to <strong>Full</strong>{" "}
                  (not Flexible, which causes redirect loops).
                </li>
                <li>Enter your subdomain below and save.</li>
              </ol>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tracking-domain">Tracking Domain</Label>
              <Input
                id="tracking-domain"
                placeholder="track.yourdomain.com"
                value={trackingDomain}
                onChange={(e) => setTrackingDomain(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to use the default (api.messy.sh). Not on Cloudflare? Move your domain's
                DNS to Cloudflare's free plan, or contact us to provision a certificate directly.
              </p>
            </div>
            <Button onClick={handleSave} disabled={saving} size="sm">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Message Retention</CardTitle>
          <CardDescription>
            Messages older than the retention period will be automatically pruned along with their
            delivery logs and open tracking data. This applies to all environments in this account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="retention-days">Retention Period</Label>
              <Select
                value={retentionDays.toString()}
                onValueChange={(v) => setRetentionDays(parseInt(v))}
              >
                <SelectTrigger id="retention-days" className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="60">60 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="180">180 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleSave} disabled={saving} size="sm">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
