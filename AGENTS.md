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

## Application rules
- Keep GPU inference behind the authenticated first-contact adapter; the web runtime must not execute Python or CUDA.
- Store uploaded videos in private owner-scoped storage and clip rows; public research samples must be labeled as dataset footage and are never inference results.
- Public dataset samples use attributed CDN video assets and the same real video player as private uploads; keep dataset annotations separate from model predictions. Sample metadata and labelled contact frames live in `src/lib/dataset-samples.ts`; exactly one sample is the default showcase.
- Validate model output using the shared discriminated contract; an unavailable service is not a negative contact prediction.
- Share workspace presentation across overview and library routes; model documentation belongs to the integrations route.
- Keep the sourced SATT educational guide separate from automated results; never treat a rubric summary or benchmark label as a safety certification.
- Route clip deletion through the shared owner-checked deletion helper and existing RLS client; delete storage before the row so cleanup failures remain retryable, while review-only deletion preserves footage.
- Keep AI SATT observations behind the authenticated server function and the strict shared review contract (no score, rating or verdict fields); they are separate from GRAZE and ViViT results. Why: an unvalidated model must not look like an assessment.
- Sample review frames in the browser and send only those to the model; model calls go through `@lovable.dev/ai-gateway` in a `*.server.ts` helper. Why: the model accepts images, and private video files stay in storage.
- Review-only deletion clears every review record on a clip (notes, AI observations, and coach ratings) using the shared clearedClipReview payload. Why: coaches expect one control for all review data.
- Keep coach-entered ratings in a separate clip field with the shared six-criterion 0–3-or-null contract, owner-scoped saves, and separate export attribution. Why: human judgments must never become AI output or dataset annotations.
