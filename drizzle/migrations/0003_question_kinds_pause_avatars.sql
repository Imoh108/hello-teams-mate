ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'mc';
ALTER TABLE public.questions ADD CONSTRAINT questions_kind_check CHECK (kind IN ('mc','tf','poll'));
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS paused_at timestamptz;
ALTER TABLE public.session_players ADD COLUMN IF NOT EXISTS avatar text;