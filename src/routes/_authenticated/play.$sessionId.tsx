import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { submitAnswer, usePowerUp, FREEZE_BONUS_S } from "@/lib/quiz.functions";
import { permutationFor, AVATARS } from "@/lib/scoring";
import { track } from "@/lib/track";
import { toast } from "sonner";
import { AnswerBlock } from "@/components/quiz/AnswerBlock";
import { CircularTimer } from "@/components/quiz/CircularTimer";
import { FeedbackOverlay } from "@/components/quiz/FeedbackOverlay";
import { CountdownGo } from "@/components/quiz/CountdownGo";
import { PodiumLeaderboard, type LbRow } from "@/components/quiz/PodiumLeaderboard";
import { Flame, Scissors, Zap, Snowflake } from "lucide-react";
import { ReactionBar, ReactionLayer, MuteToggle } from "@/components/quiz/Reactions";
import { sfx } from "@/lib/sfx";
import { TeamBoard, TeamBadge, type TeamMember } from "@/components/quiz/TeamBoard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/play/$sessionId")({
  head: () => ({ meta: [{ title: "Play — QuizPulse" }] }),
  component: PlayScreen,
});

type Session = { id: string; paused_at?: string | null; status: string; current_question_id: string | null; question_started_at: string | null; time_limit_override_s: number | null; join_code: string; team_count?: number };
type Question = { id: string; prompt: string; options: string[]; correct_index: number; time_limit_s: number; kind?: string };

function PlayScreen() {
  const { sessionId } = Route.useParams();
  const navigate = useNavigate();
  const submitFn = useServerFn(submitAnswer);

  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [submittedFor, setSubmittedFor] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<{ points: number; isCorrect: boolean } | null>(null);
  const [showCountdown, setShowCountdown] = useState(false);
  const [streak, setStreak] = useState(0);
  const [lbRows, setLbRows] = useState<LbRow[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [myTeam, setMyTeam] = useState<number | null>(null);
  const usePowerUpFn = useServerFn(usePowerUp);
  const [wallet, setWallet] = useState<Record<string, number>>({ fifty_fifty: 1, double: 1, freeze: 1 });
  const [usedThisQ, setUsedThisQ] = useState<string[]>([]);
  const [fiftyHidden, setFiftyHidden] = useState<number[]>([]);
  const blurredRef = useRef(false);
  const lastQuestionRef = useRef<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setUserId(data.user?.id ?? null);
      if (data.user?.id) {
        const { data: p } = await supabase.from("session_players")
          .select("display_name,team_index,powerups,avatar").eq("session_id", sessionId).eq("user_id", data.user.id).maybeSingle();
        if (p) {
          setDisplayName((p as any).display_name ?? "");
          setAvatar((p as any).avatar ?? null);
          setMyTeam((p as any).team_index ?? null);
          setWallet((p as any).powerups ?? {});
        }
      }
    })();
  }, [sessionId]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 150); return () => clearInterval(t); }, []);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.from("sessions").select("*").eq("id", sessionId).single();
      setSession(s as any);
    })();
    const ch = supabase.channel(`play-${sessionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
        (p) => setSession(p.new as any))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "session_players", filter: `session_id=eq.${sessionId}` },
        async () => {
          const { data: u } = await supabase.auth.getUser();
          if (!u.user) return;
          const { data: me } = await supabase.from("session_players").select("team_index,powerups").eq("session_id", sessionId).eq("user_id", u.user.id).maybeSingle();
          setMyTeam((me as any)?.team_index ?? null);
          setWallet((me as any)?.powerups ?? {});
        })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [sessionId]);

  useEffect(() => {
    const qid = session?.current_question_id ?? null;
    if (!qid) { setQuestion(null); return; }
    (async () => {
      const { data } = await supabase.from("questions").select("*").eq("id", qid).single();
      if (data) setQuestion({ ...(data as any), options: (data as any).options as string[] });
      setSelected(null); setResult(null); blurredRef.current = false;
      setUsedThisQ([]); setFiftyHidden([]);
      if (lastQuestionRef.current !== qid) {
        lastQuestionRef.current = qid;
        setShowCountdown(true);
      }
    })();
  }, [session?.current_question_id]);

  useEffect(() => { if (session?.status === "ended") navigate({ to: "/results/$sessionId", params: { sessionId } }); }, [session?.status, sessionId, navigate]);

  // Anti-cheat: auto-submit (null) on blur if active and unanswered.
  useEffect(() => {
    const onBlur = async () => {
      if (blurredRef.current) return;
      if (!question || !session || session.status !== "active") return;
      if (submittedFor === question.id) return;
      blurredRef.current = true;
      try {
        await submitFn({ data: { session_id: sessionId, question_id: question.id, selected_index: null, flagged: true } });
        setSubmittedFor(question.id);
        toast.error("Tab switch detected — answer locked");
      } catch {}
    };
    window.addEventListener("blur", onBlur);
    const vis = () => { if (document.hidden) onBlur(); };
    document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("blur", onBlur); document.removeEventListener("visibilitychange", vis); };
  }, [question, session, submittedFor, sessionId, submitFn]);

  // Per-player shuffle
  const permutation = useMemo(() => {
    if (!question) return [0, 1, 2, 3];
    const n = question.options.length;
    if (!userId || question.kind === "tf") return Array.from({ length: n }, (_, i) => i);
    return permutationFor(`${userId}:${question.id}`, n);
  }, [question, userId]);

  const limit = session?.time_limit_override_s ?? question?.time_limit_s ?? 20;
  const frozen = usedThisQ.includes("freeze");
  const doubled = usedThisQ.includes("double");
  const effectiveLimit = limit + (frozen ? FREEZE_BONUS_S : 0);
  const paused = !!session?.paused_at;
  const clock = session?.paused_at ? new Date(session.paused_at).getTime() : now;
  const elapsed = session?.question_started_at ? Math.max(0, (clock - new Date(session.question_started_at).getTime()) / 1000) : 0;
  const remaining = Math.max(0, effectiveLimit - elapsed);
  const remSec = Math.ceil(remaining);
  useEffect(() => {
    if (session?.status === "active" && question && submittedFor !== question.id && remSec > 0 && remSec <= 5) sfx.tick();
  }, [remSec, session?.status, question, submittedFor]);
  useEffect(() => { if (result) (result.isCorrect ? sfx.correct : sfx.wrong)(); }, [result]);

  // Auto-submit when time is up
  useEffect(() => {
    if (!question || !session || session.status !== "active") return;
    if (submittedFor === question.id) return;
    if (remaining <= 0 && !paused) {
      (async () => {
        try {
          const r: any = await submitFn({ data: { session_id: sessionId, question_id: question.id, selected_index: selected } });
          setSubmittedFor(question.id);
          setResult({ points: r.points, isCorrect: r.isCorrect });
          setStreak((s) => r.isCorrect ? s + 1 : 0);
        } catch {}
      })();
    }
  }, [remaining, paused, question, session, submittedFor, selected, sessionId, submitFn]);

  // Load leaderboard during reveal
  useEffect(() => {
    if (session?.status !== "reveal") return;
    let cancelled = false;
    const load = async () => {
      const [{ data: players }, { data: ans }] = await Promise.all([
        supabase.from("session_players").select("user_id,display_name,team_index,avatar").eq("session_id", sessionId),
        supabase.from("answers").select("user_id,points,is_correct,created_at").eq("session_id", sessionId).order("created_at"),
      ]);
      const scores: Record<string, number> = {};
      const streaks: Record<string, number> = {};
      const cur: Record<string, number> = {};
      (ans ?? []).forEach((a: any) => {
        scores[a.user_id] = (scores[a.user_id] ?? 0) + (a.points ?? 0);
        if (a.is_correct) { cur[a.user_id] = (cur[a.user_id] ?? 0) + 1; streaks[a.user_id] = Math.max(streaks[a.user_id] ?? 0, cur[a.user_id]); }
        else { cur[a.user_id] = 0; }
      });
      const rows: LbRow[] = (players ?? []).map((p: any) => ({
        user_id: p.user_id, display_name: `${p.avatar ? p.avatar + " " : ""}${p.display_name}`, score: scores[p.user_id] ?? 0, streak: cur[p.user_id] ?? 0,
      }));
      if (!cancelled) { setLbRows(rows); setMembers((players ?? []).map((p: any) => ({ user_id: p.user_id, team_index: p.team_index, score: scores[p.user_id] ?? 0 }))); }
    };
    load();
    const ch = supabase.channel(`lb-play-${sessionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "answers", filter: `session_id=eq.${sessionId}` }, load)
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [session?.status, sessionId]);

  const onPick = async (originalIdx: number) => {
    if (!question || submittedFor === question.id || !session || session.status !== "active" || paused) return;
    setSelected(originalIdx);
    sfx.tap();
    try {
      const r: any = await submitFn({ data: { session_id: sessionId, question_id: question.id, selected_index: originalIdx } });
      setSubmittedFor(question.id);
      setResult({ points: r.points, isCorrect: r.isCorrect });
      setStreak((s) => r.isCorrect ? s + 1 : 0);
      track("question_answered", { is_correct: !!r.isCorrect, points: r.points });
    } catch (e: any) { toast.error(e.message); }
  };

  const onPowerUp = async (kind: "fifty_fifty" | "double" | "freeze") => {
    if (!question || !session || session.status !== "active" || submittedFor === question.id) return;
    if (usedThisQ.includes(kind)) return;
    try {
      const r: any = await usePowerUpFn({ data: { session_id: sessionId, question_id: question.id, kind } });
      setUsedThisQ((u) => [...u, kind]);
      if (kind === "fifty_fifty") { setFiftyHidden(r?.hide ?? []); toast("50/50 — two wrong answers removed"); }
      else if (kind === "double") toast("2× points armed for this question");
      else toast(`Time frozen — ${FREEZE_BONUS_S} extra seconds`);
      sfx.tap();
      track("powerup_used", { kind });
    } catch (e: any) { toast.error(e.message); }
  };

  const pickAvatar = async (a: string) => {
    setAvatar(a);
    localStorage.setItem("qp.avatar", a);
    if (userId) await supabase.from("session_players").update({ avatar: a } as any).eq("session_id", sessionId).eq("user_id", userId);
  };

  if (!session) return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;

  // Lobby
  if (!question && session.status !== "reveal" && session.status !== "ended") {
    return (
      <div className="min-h-screen grid place-items-center px-6">
        <div className="kahoot-radius kahoot-shadow bg-gradient-to-br from-kahoot-purple to-kahoot-blue text-kahoot-purple-foreground p-10 text-center max-w-sm border-4 border-kahoot-purple-foreground/20">
          <div className="text-xs font-display font-black tracking-widest opacity-80">JOINED · {session.join_code}</div>
          <h1 className="font-display text-4xl font-black mt-3">You're in!</h1>
          <div className="mt-3 text-6xl" aria-hidden>{avatar ?? "🙂"}</div>
          {displayName && <div className="mt-2 inline-block px-4 py-1 rounded-full bg-white/20 font-display font-bold">{displayName}</div>}
          {(session.team_count ?? 0) > 0 && myTeam != null && <div className="mt-3"><TeamBadge index={myTeam} className="text-base" /></div>}
          <div className="mt-4 grid grid-cols-8 gap-1 rounded-xl bg-black/20 p-2" role="radiogroup" aria-label="Change avatar">
            {AVATARS.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={avatar === a} aria-label={`Avatar ${a}`} onClick={() => pickAvatar(a)}
                className={cn("text-xl rounded-md p-0.5", avatar === a ? "bg-white/30 ring-2 ring-kahoot-purple-foreground" : "hover:bg-white/15")}>{a}</button>
            ))}
          </div>
          <p className="mt-4 text-kahoot-purple-foreground">Waiting for the host to start. Stay on this tab — leaving flags your answer.</p>
          <div className="live-dot mx-auto mt-6" />
        </div>
        <div className="mt-6"><ReactionBar sessionId={sessionId} /></div>
        <ReactionLayer sessionId={sessionId} />
      </div>
    );
  }

  // Leaderboard between questions
  if (session.status === "reveal" || !question) {
    return (
      <div className="min-h-[100dvh] px-3 sm:px-4 py-4 sm:py-6 max-w-2xl mx-auto w-full">
        <ReactionLayer sessionId={sessionId} />
        <h1 className="font-display text-2xl sm:text-3xl font-black text-center mb-4">Leaderboard</h1>
        {(session.team_count ?? 0) > 0 && (
          <div className="mb-6"><TeamBoard teamCount={session.team_count!} members={members} highlightTeam={myTeam} /></div>
        )}
        <PodiumLeaderboard rows={lbRows} highlightUserId={userId} />
        <p className="text-center text-sm text-muted-foreground mt-6">Get ready for the next question…</p>
        <div className="mt-6"><ReactionBar sessionId={sessionId} /></div>
      </div>
    );
  }

  const isReveal = false;
  const locked = submittedFor === question.id;

  return (
    <div className="min-h-[100dvh] flex flex-col px-3 sm:px-4 py-3 sm:py-4 max-w-3xl mx-auto w-full">
      {showCountdown && <CountdownGo onDone={() => setShowCountdown(false)} />}
      {result && <FeedbackOverlay isCorrect={result.isCorrect} points={result.points} streak={streak} />}

      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
          <span className="font-mono-tab truncate">{session.join_code}</span>
          {(session.team_count ?? 0) > 0 && <TeamBadge index={myTeam} />}
          {streak >= 2 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-kahoot-yellow text-kahoot-yellow-foreground font-display font-bold shrink-0">
              <Flame className="size-3 fill-current" /> {streak}
            </span>
          )}
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {doubled && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-kahoot-yellow text-kahoot-yellow-foreground font-display font-bold text-xs shrink-0">
              <Zap className="size-3 fill-current" /> 2×
            </span>
          )}
          <MuteToggle />
          <CircularTimer remaining={remaining} limit={effectiveLimit} size={64} />
        </div>
      </div>

      <div className="kahoot-radius bg-card border-4 border-black/10 kahoot-shadow-sm p-4 sm:p-6 mt-3 sm:mt-4 shrink-0">
        <h1 className="font-display text-lg sm:text-3xl font-black leading-tight text-center">{question.prompt}</h1>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3 shrink-0">
        {([["fifty_fifty", Scissors, "50/50"], ["double", Zap, "2× points"], ["freeze", Snowflake, `+${FREEZE_BONUS_S}s`]] as const).map(([kind, Icon, label]) => {
          const notForThis = kind === "fifty_fifty" && (question.kind ?? "mc") !== "mc";
          const left = (wallet[kind] ?? 1) - (usedThisQ.includes(kind) ? 1 : 0);
          const active = usedThisQ.includes(kind);
          return (
            <button key={kind} type="button" onClick={() => onPowerUp(kind)}
              disabled={locked || active || left <= 0 || session.status !== "active" || paused || notForThis}
              aria-label={`Power-up ${label}`}
              className={cn(
                "flex items-center justify-center gap-2 kahoot-radius border-2 border-black/10 px-2 py-2 font-display font-bold text-xs sm:text-sm kahoot-shadow-sm transition-transform",
                active || left <= 0 || notForThis ? "opacity-40 cursor-not-allowed" : "bg-card hover:-translate-y-0.5 hover:scale-[1.02] cursor-pointer",
                kind === "freeze" && frozen && "ring-2 ring-kahoot-blue text-kahoot-blue",
                kind === "double" && doubled && "ring-2 ring-kahoot-yellow text-kahoot-yellow",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{active && kind === "freeze" ? "Frozen" : active && kind === "double" ? "2× armed" : label}</span>
              <span className="opacity-60 shrink-0">· {Math.max(0, left)}</span>
            </button>
          );
        })}
      </div>

      <div className={cn("grid grid-cols-2 gap-2", question.options.length > 2 ? "grid-rows-2" : "grid-rows-1", "sm:gap-3 mt-4 sm:mt-6 flex-1 min-h-0")}>
        {permutation.map((origIdx, displayIdx) => {
          const isPicked = selected === origIdx;
          const hidden = fiftyHidden.includes(origIdx);
          const state = isReveal
            ? (origIdx === question.correct_index ? "correct" : (isPicked ? "wrong" : "idle"))
            : (isPicked ? "picked" : "idle");
          return (
            <AnswerBlock
              key={origIdx}
              displayIndex={displayIdx as 0 | 1 | 2 | 3}
              label={question.options[origIdx]}
              showLabel={!hidden}
              disabled={locked || hidden}
              state={state as any}
              className={hidden ? "opacity-30 saturate-50" : undefined}
              onClick={() => onPick(origIdx)}
            />
          );
        })}
      </div>

      {paused && <p className="text-center font-display font-black text-lg mt-4 text-kahoot-yellow">Paused by the host — hang tight</p>}
      {question.kind === "poll" && <p className="text-center text-sm text-muted-foreground mt-2">Poll — no wrong answers, every vote earns points</p>}
      {locked && !result && <p className="text-center text-sm text-muted-foreground mt-6 animate-pulse">Locked in. Waiting for others…</p>}
      <div className="mt-4"><ReactionBar sessionId={sessionId} /></div>
      <ReactionLayer sessionId={sessionId} />

      <Link to="/app" className="mt-auto pt-6 text-xs text-muted-foreground text-center hover:text-foreground">Leave session</Link>
    </div>
  );
}
