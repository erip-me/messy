import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { KeyRound, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import request from "@/utils/request";
import { Passkey, passkeyCreationSupported, registerPasskey } from "@/utils/passkeys";

const formatDate = (iso: string) => new Date(iso).toLocaleDateString();

// The signed-in person's passkeys: add one on this device, or remove one.
export function PasskeysCard() {
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [listState, setListState] = useState<"loading" | "error" | "ready">("loading");

  const loadPasskeys = () => {
    setListState("loading");
    request
      .get("/passkeys")
      .then((res) => {
        setPasskeys(res.data);
        setListState("ready");
      })
      .catch(() => setListState("error"));
  };

  useEffect(loadPasskeys, []);

  const handleAdd = async () => {
    setAdding(true);
    try {
      const passkey = await registerPasskey(name.trim());
      setPasskeys((list) => [...list, passkey]);
      setName("");
      toast.success("Passkey added");
    } catch (error: any) {
      // NotAllowedError: the person closed the browser's passkey prompt.
      if (error?.name === "InvalidStateError") toast.error("This device already has a passkey for you");
      else if (error?.name !== "NotAllowedError") toast.error(error.response?.data?.error || "Failed to add passkey");
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (passkey: Passkey) => {
    if (!confirm(`Remove the passkey "${passkey.name}"? You can't sign in with it after this.`)) return;
    try {
      await request.delete(`/passkeys/${passkey.id}`);
      setPasskeys((list) => list.filter((p) => p.id !== passkey.id));
      toast.success("Passkey removed");
    } catch {
      toast.error("Failed to remove passkey");
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">Passkeys</CardTitle>
        <CardDescription>
          Sign in with your fingerprint, face or device PIN instead of waiting for a magic link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {listState === "loading" && (
            <p className="flex items-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Loading your passkeys...
            </p>
          )}
          {listState === "error" && (
            <div className="flex items-center gap-3">
              <p className="text-sm text-destructive">Your passkeys could not be loaded.</p>
              <Button variant="outline" size="sm" onClick={loadPasskeys}>
                Try again
              </Button>
            </div>
          )}
          {listState === "ready" && passkeys.length === 0 && (
            <p className="text-sm text-muted-foreground">You have no passkeys yet.</p>
          )}
          {listState === "ready" && passkeys.length > 0 && (
            <ul className="divide-y rounded-md border">
              {passkeys.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 px-3 py-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <KeyRound className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Added {formatDate(p.created_at)}
                        {p.last_used_at ? ` · Last used ${formatDate(p.last_used_at)}` : " · Never used"}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleRemove(p)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {passkeyCreationSupported() ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="passkey-name">Name</Label>
                <Input
                  id="passkey-name"
                  placeholder="MacBook, iPhone, YubiKey…"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <Button onClick={handleAdd} disabled={adding} size="sm">
                {adding ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Waiting for your device...
                  </>
                ) : (
                  "Add a passkey"
                )}
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">This browser can't create passkeys. Try a recent Chrome, Safari or Firefox.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
