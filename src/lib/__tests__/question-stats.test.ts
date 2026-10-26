import { describe, it, expect } from "vitest";
import { buildQuestionStats } from "../question-stats";

const q = { id: "q1", prompt: "P", options: ["A", "B", "C", "D"], correct_index: 0, kind: "mc" };
const a = (sel: number | null, ok: boolean, ms: number) => ({ question_id: "q1", selected_index: sel, is_correct: ok, time_taken_ms: ms });

describe("question stats", () => {
  it("accuracy counts unanswered as wrong", () => {
    const [s] = buildQuestionStats([q], [a(0, true, 1000), a(2, false, 3000), a(null, false, 20000), a(0, true, 2000)]);
    expect(s.accuracy).toBe(50);
  });
  it("most common wrong pick is reported", () => {
    const [s] = buildQuestionStats([q], [a(2, false, 1), a(2, false, 1), a(1, false, 1)]);
    expect(s.topWrong).toBe("C");
  });
  it("average time ignores no-answers", () => {
    const [s] = buildQuestionStats([q], [a(0, true, 1000), a(1, false, 3000), a(null, false, 20000)]);
    expect(s.avgMs).toBe(2000);
  });
});
