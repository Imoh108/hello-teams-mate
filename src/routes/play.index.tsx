import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { joinSessionByCode } from "@/lib/quiz.functions";
import { AVATARS } from "@/lib/scoring";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { WorkmateJoining } from "@/components/workmate-joining";

const searchSchema = z.object({
  code: fallback(z.string().optional(), undefined),
  preview: fallback(z.string().optional(), undefined),
  name: fallback(z.string().optional(), undefined),
  avatar: fallback(z.string().optional(), undefined),
  auto: fallback(z.string().optional(), undefined),
});

export const Route = createFileRoute("/play/")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Join a quiz — QuizPulse" },
      { name: "description", content: "Enter the join code your host shared to jump into a live quiz round. No account required." },
      { property: "og:title", content: "Join a quiz — QuizPulse" },
      { property: "og:description", content: "Enter your host's code and join a live QuizPulse game." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const navigate = useNavigate();
  const joinFn = useServerFn(joinSessionByCode);
  const { code: prefilledCode, preview, name: prefilledName, avatar: prefilledAvatar, auto } = Route.useSearch();

  const [code, setCode] = useState((prefilledCode ?? "").toUpperCase());
  const [name, setName] = useState(
    prefilledName ?? (preview ? "Host preview" : "")
  );
  const [loading, setLoading] = useState(false);
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);
  useEffect(() => { const fromLink = AVATARS.find((x) => x === prefilledAvatar); if (fromLink) { setAvatar(fromLink); localStorage.setItem("qp.avatar", fromLink); return; } const a = localStorage.getItem("qp.avatar"); if (a) setAvatar(a); else setAvatar(AVATARS[Math.floor(Math.random() * AVATARS.length)]); }, []);
  const [authedUserId, setAuthedUserId] = useState<string | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const autoTriedRef = useRef(false);

  // Detect existing session (real user or previous guest)
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setAuthedUserId(data.user?.id ?? null);
      setCheckedAuth(true);
    })();
  }, []);

  const doJoin = async (rawCode: string, displayName: string, asGuest: boolean) => {
    const trimmedCode = rawCode.trim().toUpperCase();
    if (trimmedCode.length < 4) {
      toast.error("Enter the full join code");
      return;
    }
    if (asGuest && !displayName.trim()) {
      toast.error("Enter a display name");
      return;
    }
    setLoading(true);
    try {
      if (asGuest) {
        // Anonymous sign-in carries the display name so the profile trigger picks it up
        const { error: signErr } = await supabase.auth.signInAnonymously({
          options: { data: { display_name: displayName.trim() } },
        });
        if (signErr) throw signErr;
        // Keep profile.display_name in sync (anon users may rejoin with a new name)
        const { data: u } = await supabase.auth.getUser();
        if (u.user) {
          await supabase
            .from("profiles")
            .update({ display_name: displayName.trim() })
            .eq("id", u.user.id);
        }
      }
      const res = (await joinFn({ data: { code: trimmedCode, avatar: localStorage.getItem("qp.avatar") ?? avatar } })) as { session_id: string };
      navigate({ to: "/play/$sessionId", params: { sessionId: res.session_id } });
    } catch (err: any) {
      toast.error(err.message ?? "Could not join");
    } finally {
      setLoading(false);
    }
  };

  // Auto-join existing signed-in users when a code is in the URL
  useEffect(() => {
    if (!checkedAuth || autoTriedRef.current) return;
    const c = (prefilledCode ?? "").trim().toUpperCase();
    if (authedUserId && c.length >= 4) {
      autoTriedRef.current = true;
      void doJoin(c, "", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedAuth, authedUserId, prefilledCode]);

  // The phone app sends code, name and avatar: join as a guest straight away
  useEffect(() => {
    if (!checkedAuth || autoTriedRef.current || authedUserId || !auto) return;
    const c = (prefilledCode ?? "").trim();
    const n = (prefilledName ?? "").trim();
    if (c.length >= 4 && n) {
      autoTriedRef.current = true;
      void doJoin(c, n, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedAuth, authedUserId, auto]);

  const onGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void doJoin(code, name, true);
  };

  return (
    <div className="min-h-screen grid place-items-center px-4">
      <div className="w-full max-w-md kahoot-radius kahoot-shadow border-4 border-black/10 bg-card p-8">
        <div className="text-center">
          <div className="mx-auto size-14 kahoot-radius bg-kahoot-purple grid place-items-center text-kahoot-purple-foreground font-display font-black text-2xl kahoot-shadow-sm">Q</div>
          <h1 className="mt-4 font-display text-3xl font-black tracking-tight">Join a live quiz</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {authedUserId
              ? "Joining your host's quiz…"
              : preview
              ? "Preview the player experience — no account needed."
              : "Join in your browser as a guest — no account or Teams installation needed."}
          </p>
        </div>

        {!authedUserId && (
          <form onSubmit={onGuestSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                autoFocus
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sarah K."
                maxLength={40}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Pick your avatar</Label>
              <div className="mt-2 grid grid-cols-8 gap-1" role="radiogroup" aria-label="Avatar">
                {AVATARS.map((a) => (
                  <button key={a} type="button" role="radio" aria-checked={avatar === a} aria-label={`Avatar ${a}`}
                    onClick={() => { setAvatar(a); localStorage.setItem("qp.avatar", a); }}
                    className={`text-2xl rounded-lg p-1 border-2 ${avatar === a ? "border-primary bg-primary/15" : "border-transparent hover:border-border"}`}>{a}</button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="code">Join code</Label>
              <Input
                id="code"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="mt-1 text-center font-mono-tab text-lg tracking-[0.3em] uppercase"
                maxLength={10}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Joining…" : "Join as guest"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Want points, badges, and history?{" "}
              <Link
                to="/auth"
                search={{ redirect: `/play?code=${encodeURIComponent(code || prefilledCode || "")}` }}
                className="text-foreground underline hover:no-underline"
              >
                Sign in instead
              </Link>
            </p>
          </form>
        )}

        {authedUserId && !prefilledCode && (
          <form onSubmit={(e) => { e.preventDefault(); void doJoin(code, "", false); }} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="code-auth">Join code</Label>
              <Input
                id="code-auth"
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="mt-1 text-center font-mono-tab text-lg tracking-[0.3em] uppercase"
                maxLength={10}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Joining…" : "Join quiz"}
            </Button>
          </form>
        )}

        <WorkmateJoining />
        <div className="mt-6 text-center text-xs text-muted-foreground">
          <Button asChild variant="link" size="sm"><Link to="/how-to-play">How to play</Link></Button>
          <Link to="/" className="hover:text-foreground">Back home</Link>
        </div>
      </div>
    </div>
  );
}
