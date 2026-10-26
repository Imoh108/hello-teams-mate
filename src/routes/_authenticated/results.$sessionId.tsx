import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Home, RotateCcw, Share2, Zap, Target, Flame, GraduationCap, Download } from "lucide-react";
import { buildQuestionStats, type QStat } from "@/lib/question-stats";
import { toCsv, downloadCsv } from "@/lib/csv";
import { PodiumLeaderboard, type LbRow } from "@/components/quiz/PodiumLeaderboard";
import { toast } from "sonner";
import { sfx } from "@/lib/sfx";

function HighlightCard({ icon, label, name, value }: { icon: React.ReactNode; label: string; name: string; value: string }) {
  return (
    <div className="kahoot-radius bg-card border-4 border-black/10 kahoot-shadow-sm p-4 text-center">
      <div className="flex items-center justify-center gap-1 text-muted-foreground text-xs font-display font-black uppercase">{icon} {label}</div>
      <div className="mt-2 font-display font-black text-lg truncate">{name}</div>
      <div className="font-mono-tab text-sm text-muted-foreground">{value}</div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/results/$sessionId")({
  head: () => ({ meta: [{ title: "Results — QuizPulse" }] }),
  component: ResultsScreen,
});

function Confetti() {
  const pieces = Array.from({ length: 40 });
  const colors = ["bg-kahoot-red", "bg-kahoot-blue", "bg-kahoot-yellow", "bg-kahoot-green", "bg-kahoot-purple"];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {pieces.map((_, i) => (
        <span
          key={i}
          className={`absolute top-0 size-2 ${colors[i % colors.length]} animate-confetti`}
          style={{ left: `${(i * 97) % 100}%`, animationDelay: `${(i % 10) * 0.15}s`, animationDuration: `${3 + (i % 5)}s` }}
        />
      ))}
    </div>
  );
}

type Highlights = { fastest?: { name: string; ms: number }; accurate?: { name: string; pct: number }; streak?: { name: string; n: number } };

function ResultsScreen() {
  const { sessionId } = Route.useParams();
  const [rows, setRows] = useState<LbRow[] | null>(null);
  const [joinCode, setJoinCode] = useState<string>("");
  const [me, setMe] = useState<string | null>(null);
  const [hl, setHl] = useState<Highlights>({});
  const [qStats, setQStats] = useState<QStat[] | null>(null);
  const [quizId, setQuizId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      setMe(u.user?.id ?? null);
      const { data: s } = await supabase.from("sessions").select("join_code,host_id,quiz_id").eq("id", sessionId).single();
      setJoinCode((s as any)?.join_code ?? "");
      setQuizId((s as any)?.quiz_id ?? null);
      const { data: players } = await supabase.from("session_players").select("user_id,display_name").eq("session_id", sessionId);
      const { data: ans } = await supabase.from("answers").select("user_id,question_id,selected_index,points,is_correct,time_taken_ms,answered_at").eq("session_id", sessionId).order("answered_at");
      const names: Record<string, string> = {};
      (players ?? []).forEach((p: any) => { names[p.user_id] = p.display_name; });
      const scores: Record<string, number> = {};
      const cur: Record<string, number> = {};
      const best: Record<string, number> = {};
      const total: Record<string, number> = {};
      const correct: Record<string, number> = {};
      let fastest: { id: string; ms: number } | null = null;
      (ans ?? []).forEach((a: any) => {
        scores[a.user_id] = (scores[a.user_id] ?? 0) + (a.points ?? 0);
        total[a.user_id] = (total[a.user_id] ?? 0) + 1;
        if (a.is_correct) {
          correct[a.user_id] = (correct[a.user_id] ?? 0) + 1;
          cur[a.user_id] = (cur[a.user_id] ?? 0) + 1; best[a.user_id] = Math.max(best[a.user_id] ?? 0, cur[a.user_id]);
          if (!fastest || a.time_taken_ms < fastest.ms) fastest = { id: a.user_id, ms: a.time_taken_ms };
        } else { cur[a.user_id] = 0; }
      });
      const out: LbRow[] = (players ?? []).map((p: any) => ({
        user_id: p.user_id, display_name: p.display_name, score: scores[p.user_id] ?? 0, streak: best[p.user_id] ?? 0,
      })).sort((a, b) => b.score - a.score);
      setRows(out);
      const h: Highlights = {};
      const f = fastest as { id: string; ms: number } | null;
      if (f) h.fastest = { name: names[f.id] ?? "Player", ms: f.ms };
      const acc = Object.keys(total).map((id) => ({ id, pct: Math.round(((correct[id] ?? 0) / total[id]) * 100) })).sort((a, b) => b.pct - a.pct)[0];
      if (acc) h.accurate = { name: names[acc.id] ?? "Player", pct: acc.pct };
      const st = Object.entries(best).sort((a, b) => b[1] - a[1])[0];
      if (st && st[1] >= 2) h.streak = { name: names[st[0]] ?? "Player", n: st[1] };
      setHl(h);
      if (s && (s as any).host_id === u.user?.id) {
        const { data: qs } = await supabase.from("questions").select("id,prompt,options,correct_index,kind,round,position").eq("quiz_id", (s as any).quiz_id).order("round").order("position");
        setQStats(buildQuestionStats((qs ?? []) as any, (ans ?? []) as any));
      }
      if (out.length) sfx.fanfare();
    })();
  }, [sessionId]);

  const shareText = () => {
    const medals = ["🥇", "🥈", "🥉"];
    const lines = [`🏆 QuizPulse results — ${joinCode}`];
    (rows ?? []).slice(0, 3).forEach((r, i) => lines.push(`${medals[i]} ${r.display_name} — ${r.score} pts`));
    if (hl.fastest) lines.push(`⚡ Fastest answer: ${hl.fastest.name} (${(hl.fastest.ms / 1000).toFixed(1)}s)`);
    if (hl.accurate) lines.push(`🎯 Most accurate: ${hl.accurate.name} (${hl.accurate.pct}%)`);
    if (hl.streak) lines.push(`🔥 Longest streak: ${hl.streak.name} (${hl.streak.n} in a row)`);
    return lines.join("\n");
  };
  const onShare = async () => {
    const text = shareText();
    try {
      if (navigator.share) { await navigator.share({ title: "QuizPulse results", text }); return; }
    } catch { /* cancelled */ }
    await navigator.clipboard.writeText(text);
    toast.success("Results copied — paste into Teams, Slack or WhatsApp");
  };

  return (
    <div className="min-h-screen container mx-auto px-6 py-10 max-w-2xl relative">
      <Confetti />
      <div className="relative">
        <div className="text-center">
          <h1 className="font-display text-5xl font-black tracking-tight">Final scores</h1>
          <p className="text-muted-foreground mt-1 font-display font-bold">Session {joinCode}</p>
        </div>

        <div className="mt-8">
          {!rows ? <p className="text-center text-muted-foreground">Loading…</p> :
            rows.length === 0 ? <p className="text-center text-muted-foreground">No players.</p> :
            <PodiumLeaderboard rows={rows} highlightUserId={me} max={10} />
          }
        </div>

        {(hl.fastest || hl.accurate || hl.streak) && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {hl.fastest && <HighlightCard icon={<Zap className="size-5" />} label="Fastest answer" name={hl.fastest.name} value={`${(hl.fastest.ms / 1000).toFixed(1)}s`} />}
            {hl.accurate && <HighlightCard icon={<Target className="size-5" />} label="Most accurate" name={hl.accurate.name} value={`${hl.accurate.pct}%`} />}
            {hl.streak && <HighlightCard icon={<Flame className="size-5" />} label="Longest streak" name={hl.streak.name} value={`${hl.streak.n} in a row`} />}
          </div>
        )}

        {qStats && qStats.length > 0 && <QuestionBreakdown stats={qStats} />}

        <div className="text-center mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={onShare} className="kahoot-shadow-sm border-4 border-black/10 kahoot-radius font-display font-black">
            <Share2 className="size-4 mr-1" /> Share results
          </Button>
          <Button asChild variant="outline" className="kahoot-shadow-sm border-4 border-black/10 kahoot-radius font-display font-black">
            <Link to="/play" search={{ code: joinCode }}><RotateCcw className="size-4 mr-1" /> Play again</Link>
          </Button>
          {quizId && (
            <Button asChild variant="outline" className="kahoot-shadow-sm border-4 border-black/10 kahoot-radius font-display font-black">
              <Link to="/practice/$quizId" params={{ quizId }}><GraduationCap className="size-4 mr-1" /> Practice solo</Link>
            </Button>
          )}
          <Button asChild variant="outline" className="kahoot-shadow-sm border-4 border-black/10 kahoot-radius font-display font-black">
            <Link to="/app"><Home className="size-4 mr-1" /> Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function QuestionBreakdown({ stats }: { stats: QStat[] }) {
  const graded = stats.filter((q) => q.kind !== "poll" && q.answered > 0);
  const toughest = [...graded].sort((a, b) => a.accuracy - b.accuracy)[0];
  const slowest = [...stats].filter((q) => q.answered > 0).sort((a, b) => b.avgMs - a.avgMs)[0];
  const exportCsv = () => downloadCsv("question-breakdown.csv", toCsv(stats.map((q, i) => ({
    question: i + 1, prompt: q.prompt, type: q.kind, answered: q.answered,
    accuracy_pct: q.kind === "poll" ? "" : q.accuracy, avg_seconds: (q.avgMs / 1000).toFixed(1),
    most_picked_wrong: q.topWrong ?? "",
  }))));
  return (
    <section className="mt-10 kahoot-radius bg-card border-4 border-black/10 kahoot-shadow-sm p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-black">Question breakdown</h2>
        <Button size="sm" variant="outline" onClick={exportCsv}><Download className="size-4 mr-1" /> Export CSV</Button>
      </div>
      <p className="text-sm text-muted-foreground mt-1">Only you, the host, can see this.</p>
      <div className="mt-3 grid sm:grid-cols-2 gap-2">
        {toughest && <p className="rounded-lg border border-border p-3 text-sm"><span className="font-bold">Toughest:</span> “{toughest.prompt}” — {toughest.accuracy}% got it right</p>}
        {slowest && <p className="rounded-lg border border-border p-3 text-sm"><span className="font-bold">Slowest:</span> “{slowest.prompt}” — {(slowest.avgMs / 1000).toFixed(1)}s on average</p>}
      </div>
      <ol className="mt-4 space-y-3">
        {stats.map((q, i) => (
          <li key={q.id} className="rounded-lg border border-border p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display font-bold">{i + 1}. {q.prompt}{q.kind === "poll" && <span className="text-xs text-muted-foreground"> · Poll</span>}</p>
              <span className="font-mono-tab text-sm shrink-0">{q.kind === "poll" ? `${q.answered} votes` : `${q.accuracy}% correct`}</span>
            </div>
            <div className="mt-2 space-y-1">
              {q.options.map((o, oi) => {
                const pct = q.answered ? Math.round((q.counts[oi] / q.answered) * 100) : 0;
                const right = q.kind !== "poll" && oi === q.correct_index;
                return (
                  <div key={oi} className="flex items-center gap-2 text-sm">
                    <span className={`w-40 truncate ${right ? "font-bold text-kahoot-green" : ""}`}>{right ? "✓ " : ""}{o}</span>
                    <div className="flex-1 h-2 rounded-full bg-surface overflow-hidden"><div className={`h-full ${right ? "bg-kahoot-green" : "bg-muted-foreground"}`} style={{ width: `${pct}%` }} /></div>
                    <span className="font-mono-tab text-xs w-16 text-right text-muted-foreground">{q.counts[oi]} ({pct}%)</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Avg time {(q.avgMs / 1000).toFixed(1)}s · {q.noAnswer} didn't answer{q.topWrong ? ` · Most common wrong pick: “${q.topWrong}”` : ""}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
