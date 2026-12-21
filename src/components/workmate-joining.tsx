import { publicUrl } from "@/lib/public-url";

/** Shared guidance for hosts and guests; never promises to bypass workplace controls. */
export function WorkmateJoining({ host = false }: { host?: boolean }) {
  return (
    <section className="mt-6 rounded-xl border border-border bg-surface p-4 text-left" aria-label="Joining from Teams">
      <h2 className="font-display text-lg font-semibold text-foreground">Teams chat → browser → play</h2>
      <p className="mt-2 text-sm text-muted-foreground">Play in your browser. No Teams app installation or QuizPulse account is needed for guests.</p>
      <ol className="mt-3 list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
        {host ? <>
          <li>Select <strong className="text-foreground">Copy message for Teams chat</strong> in the lobby.</li>
          <li>Open your Teams chat, meeting chat or channel conversation, paste the message and send it.</li>
          <li>Ask workmates to open the join link in their browser, enter a display name and select <strong className="text-foreground">Join as guest</strong>. The code is already filled in.</li>
        </> : <>
          <li>Open the public join link your host posted in Teams. If it opens inside Teams, use Open in browser when available.</li>
          <li>Enter a display name, choose an avatar and select <strong className="text-foreground">Join as guest</strong>. No registration is required.</li>
          <li>Without a link, open <span className="break-all text-foreground">{publicUrl("/play")}</span> in an approved browser and enter your host's full join code.</li>
        </>}
      </ol>
      <p className="mt-3 text-sm text-muted-foreground"><strong className="text-foreground">Company restrictions still apply.</strong> Teams link checks, company browsers and company policies can block links or tabs, even without an app installation. Browser joining is the recommended option; a Teams tab is optional and may be unavailable. QuizPulse cannot override these controls. If blocked, ask IT to review the public site address and use only a device or browser your company permits. A join code or QR code does not bypass a blocked site.</p>
    </section>
  );
}