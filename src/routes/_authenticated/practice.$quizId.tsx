import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AnswerBlock } from "@/components/quiz/AnswerBlock";
import { CircularTimer } from "@/components/quiz/CircularTimer";
import { computePoints, POLL_POINTS } from "@/lib/scoring";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/practice/$quizId")({
  head: () => ({
    meta: [
      { title: "Practice solo — QuizPulse" },
      { name: "description", content: "Play any quiz at your own pace with instant feedback after every question." },
      { property: "og:title", content: "Practice solo — QuizPulse" },
      { property: "og:description", content: "Self-paced quiz practice with instant feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Practice,
});

type Q = { id: string; prompt: string; options: string[]; correct_index: number; time_limit_s: number; kind?: string };
type Res = { picked: number | null; correct: boolean; points: number };

function Practice() {
  const { quizId } = Route.useParams();
  const [title, setTitle] = useState("");
  const [all, setAll] = useState<Q[] | null>(null);
  const [order, setOrder] = useState<Q[]>([]);
  const [idx, setIdx] = useState(0);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [results, setResults] = useState<Res[]>([]);
  const [answered, setAnswered] = useState<Res | null>(null);

  useEffect(() => {
    (async () => {
      const { data: quiz } = await supabase.from("quizzes").select("title").eq("id", quizId).maybeSingle();
      setTitle(quiz?.title ?? "Practice");
      const { data } = await supabase.from("questions").select("*").eq("quiz_id", quizId).order("round").order("position");
      const qs = ((data ?? []) as any[]).map((q) => ({ ...q, options: q.options as string[] }));
      setAll(qs); setOrder(qs); setStartedAt(Date.now());
    })();
  }, [quizId]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);

  const q = order[idx];
  const done = all && idx >= order.length;
  const remaining = q ? Math.max(0, q.time_limit_s - (now - startedAt) / 1000) : 0;

  const answer = (picked: number | null) => {
    if (!q || answered) return;
    const poll = q.kind === "poll";
    const correct = poll ? picked !== null : picked === q.correct_index;
    const points = poll ? (correct ? POLL_POINTS : 0) : computePoints(correct, Date.now() - startedAt, q.time_limit_s);
    const r = { picked, correct, points };
    setAnswered(r); setResults((x) => [...x, r]);
    (correct ? sfx.correct : sfx.wrong)();
  };

  useEffect(() => { if (q && !answered && remaining <= 0) answer(null); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [remaining]);

  const next = () => { setAnswered(null); setIdx((i) => i + 1); setStartedAt(Date.now()); };
  const restart = (onlyMissed: boolean) => {
    const missed = order.filter((_, i) => results[i] && !results[i].correct);
    setOrder(onlyMissed && missed.length ? missed : all ?? []);
    setIdx(0); setResults([]); setAnswered(null); setStartedAt(Date.now());
  };

  const score = useMemo(() => results.reduce((a, r) => a + r.points, 0), [results]);
  const correctCount = results.filter((r) => r.correct).length;

  if (!all) return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  if (all.length === 0) return <div className="min-h-screen grid place-items-center text-muted-foreground">This quiz has no questions yet.</div>;

  return (
    <div className="min-h-[100dvh] max-w-3xl mx-auto px-4 py-4 flex flex-col">
      <div className="flex items-center justify-between">
        <Link to="/app" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Dashboard</Link>
        <span className="font-display font-black text-sm text-muted-foreground truncate">{title} · Practice</span>
        <span className="font-mono-tab text-sm">{score} pts</span>
      </div>

      {done ? (
        <div className="kahoot-radius bg-card border-4 border-black/10 kahoot-shadow-sm p-8 mt-8 text-center">
          <h1 className="font-display text-4xl font-black">Practice complete</h1>
          <p className="mt-2 text-lg">{correctCount} / {results.length} correct · {score} points</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => restart(false)}><RotateCcw className="size-4 mr-1" /> Play again</Button>
            {results.some((r) => !r.correct) && <Button variant="outline" onClick={() => restart(true)}>Retry the ones I missed</Button>}
          </div>
        </div>
      ) : q && (
        <>
          <div className="flex items-center justify-between mt-4">
            <span className="font-display font-black text-sm text-muted-foreground">Q{idx + 1} / {order.length}</span>
            <CircularTimer remaining={answered ? 0 : remaining} limit={q.time_limit_s} size={64} />
          </div>
          <div className="kahoot-radius bg-card border-4 border-black/10 kahoot-shadow-sm p-5 mt-3">
            <h2 className="font-display text-xl sm:text-3xl font-black text-center">{q.prompt}</h2>
          </div>
          <div className={cn("grid grid-cols-2 gap-2 sm:gap-3 mt-4", q.options.length > 2 ? "grid-rows-2" : "grid-rows-1")}>
            {q.options.map((o, i) => {
              const poll = q.kind === "poll";
              const state = !answered ? "idle"
                : poll ? (answered.picked === i ? "picked" : "idle")
                : i === q.correct_index ? "correct" : answered.picked === i ? "wrong" : "idle";
              return <AnswerBlock key={i} displayIndex={i as 0 | 1 | 2 | 3} label={o} disabled={!!answered} state={state} onClick={() => answer(i)} />;
            })}
          </div>
          {answered && (
            <div className="mt-4 text-center">
              <p className={cn("font-display font-black text-2xl", answered.correct ? "text-kahoot-green" : "text-destructive")}>
                {q.kind === "poll" ? "Vote counted" : answered.correct ? "Correct!" : answered.picked === null ? "Time's up" : "Not quite"}
                {answered.points > 0 && ` +${answered.points}`}
              </p>
              {q.kind !== "poll" && !answered.correct && <p className="mt-1 text-muted-foreground">Answer: <span className="text-foreground font-bold">{q.options[q.correct_index]}</span></p>}
              <Button className="mt-4" onClick={next}><ArrowRight className="size-4 mr-1" /> {idx + 1 < order.length ? "Next question" : "See results"}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
