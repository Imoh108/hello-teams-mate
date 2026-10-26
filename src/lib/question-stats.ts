// Per-question post-game stats for hosts. Pure so it can be unit tested.
export type QStat = {
  id: string; prompt: string; options: string[]; correct_index: number; kind: string;
  answered: number; noAnswer: number; correct: number; accuracy: number; avgMs: number;
  counts: number[]; topWrong: string | null;
};

type QIn = { id: string; prompt: string; options: unknown; correct_index: number; kind?: string | null };
type AIn = { question_id: string; selected_index: number | null; is_correct: boolean; time_taken_ms: number };

export function buildQuestionStats(questions: QIn[], answers: AIn[]): QStat[] {
  return questions.map((q) => {
    const options = (q.options as string[]) ?? [];
    const kind = q.kind ?? "mc";
    const mine = answers.filter((a) => a.question_id === q.id);
    const picked = mine.filter((a) => a.selected_index !== null);
    const counts = options.map((_, i) => picked.filter((a) => a.selected_index === i).length);
    const correct = mine.filter((a) => a.is_correct).length;
    let topWrong: string | null = null;
    if (kind !== "poll") {
      let best = 0;
      counts.forEach((c, i) => { if (i !== q.correct_index && c > best) { best = c; topWrong = options[i]; } });
    }
    return {
      id: q.id, prompt: q.prompt, options, correct_index: q.correct_index, kind,
      answered: picked.length, noAnswer: mine.length - picked.length, correct,
      accuracy: mine.length ? Math.round((correct / mine.length) * 100) : 0,
      avgMs: picked.length ? Math.round(picked.reduce((s, a) => s + a.time_taken_ms, 0) / picked.length) : 0,
      counts, topWrong,
    };
  });
}
