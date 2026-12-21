# Architecture Rules

- Keep all visual colors mapped through semantic tokens in `src/styles.css` so text contrast remains consistent across game and admin screens.
- Keep player and host instructions on a public `/how-to-play` route, linked from home, dashboard and join pages, so guests can read them without signing in.
- Question type lives in `questions.kind` (mc/tf/poll); scoring rules stay in `src/lib/scoring.ts` and per-question host stats in `src/lib/question-stats.ts`, both covered by vitest in `src/lib/__tests__`.
- Host pause stores `sessions.paused_at`; resume shifts `question_started_at` forward so server-side timing stays authoritative.
- The iPhone and Android app lives in `expo/` and shares the web app's Lovable Cloud accounts and data; phone data goes through operations under `src/routes/api/public/`, never direct table reads, so installed builds survive schema changes.
