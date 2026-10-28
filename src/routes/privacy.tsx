import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — QuizPulse" },
      { name: "description", content: "How QuizPulse handles player names, scores and account data." },
      { property: "og:title", content: "Privacy policy — QuizPulse" },
      { property: "og:description", content: "How QuizPulse handles your data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <main className="container mx-auto max-w-2xl px-6 py-12 space-y-4 text-foreground">
      <h1 className="font-display text-3xl font-bold">Privacy policy</h1>
      <p className="text-muted-foreground">We collect only what is needed to run quizzes: your display name, chosen avatar, answers and scores. Signed-in users also have an email address stored for sign-in.</p>
      <p className="text-muted-foreground">Data is used solely to run games, show leaderboards and results to your organisation. We do not sell or share your data with advertisers.</p>
      <p className="text-muted-foreground">Guests can play without an account. To delete your data, ask your quiz host or organisation admin.</p>
      <Link to="/" className="text-primary underline">Back to home</Link>
    </main>
  ),
});
