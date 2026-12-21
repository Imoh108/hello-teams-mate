// QuizPulse on the phone: every character you type switches on a stage lamp.
// Colours, avatars and the join-code shape mirror the website (src/styles.css, src/lib/scoring.ts).

/** The live website. Replace with a link returned by the backend once the phone's backend client is installed. */
export const SITE = "https://hello-teams-mate.lovable.app";

export const display = { bold: "SpaceGrotesk_700Bold", medium: "SpaceGrotesk_500Medium" } as const;

/** The four answer lamps, in the order answers appear in a game. */
export const lamps = [
  { fill: "#ee3533", ink: "#080d16" },
  { fill: "#006de2", ink: "#fcfcfc" },
  { fill: "#f9bd01", ink: "#161107" },
  { fill: "#1cb657", ink: "#080d16" },
] as const;

export const AVATARS = ["🦊", "🐼", "🐯", "🐸", "🐙", "🦄", "🐵", "🐧", "🦁", "🐨", "🐲", "🦉", "🐝", "🐳", "🤖", "👽"] as const;

export const CODE_LENGTH = 6;

/** Takes a typed or pasted code, or a whole join link, and returns the clean code. */
export function cleanCode(raw: string): string {
  const fromLink = /[?&]code=([^&#\s]+)/i.exec(raw)?.[1];
  return (fromLink ?? raw).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
}

export function joinUrl(code: string, name: string, avatar: string): string {
  return `${SITE}/play?code=${encodeURIComponent(code)}&name=${encodeURIComponent(name)}&avatar=${encodeURIComponent(avatar)}&auto=1`;
}
