<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture

- The separate Render tutoring service supports direct Gemini Developer API calls with server-only `GEMINI_API_KEY` and `AI_MODEL`. Lovable gateway integration remains available for existing deployments.

- Keep the single learning workspace at `/` and reusable tutoring UI in `src/features/tutor`; this preserves a focused experience.
- Use the centralized browser API client with `VITE_API_BASE_URL` for the separate tutoring service; no local evaluation or model calls may substitute for it.
- Treat validated backend run snapshots as the only authority for counters, permitted actions, assessments, and authorized solutions; this avoids leaking answers or inventing progress.
- Send stable request IDs for failed-operation retries, with backend idempotency support required; this prevents ambiguous failures from counting a learner action twice.
- Keep synthetic visual fixtures behind a DEV-only dynamic import at `/?preview=states`; this makes all states inspectable without shipping a simulated tutor.
