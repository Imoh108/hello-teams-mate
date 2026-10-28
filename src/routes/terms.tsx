import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of use — QuizPulse" },
      { name: "description", content: "Terms for using QuizPulse team quizzes." },
      { property: "og:title", content: "Terms of use — QuizPulse" },
      { property: "og:description", content: "Terms for using QuizPulse." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <main className="container mx-auto max-w-2xl px-6 py-12 space-y-4 text-foreground">
      <h1 className="font-display text-3xl font-bold">Terms of use</h1>
      <p className="text-muted-foreground">QuizPulse is provided for team engagement and learning. Play fairly, keep display names respectful, and don't upload content you don't have rights to.</p>
      <p className="text-muted-foreground">Hosts are responsible for the questions they create. We may remove abusive content or accounts. The service is provided as is, without warranty.</p>
      <Link to="/" className="text-primary underline">Back to home</Link>
    </main>
  ),
});
