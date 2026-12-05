# TackleLab model integration

## What works now
Coaches can sign in, upload private MP4/MOV/WebM clips up to 50 MB, replay footage, scrub the timeline, preview adjacent frames, save notes, search their library, and export a JSON review. Uploaded clips and notes persist in Lovable Cloud. The first-contact request verifies clip ownership and returns `not_connected` honestly. Two real public TackleNet clips are available for playback without signing in; neither has a model prediction. See [sample provenance](tacklenet-samples.md).

## Research sources
- GRAZE: https://github.com/kddresearch/TackleStudy_CVSports_GRAZE
- ViViT: https://github.com/AhsanZaidi12/tacklestudy_vivit

These projects are credited research dependencies, not services hosted by TackleLab. Review their licenses and the licenses of model weights and data before deployment.

## GRAZE GPU service — proposed API, not upstream functionality
The public GRAZE repository is a Python/HPC pipeline, not an HTTP endpoint. Deploy a small authenticated job wrapper on a CUDA GPU host. Pin a repository commit and verify the actual CLI: the README describes `--video_path`, but the inspected script uses `--video_dir`, `--specific_video`, and checkpoint/config arguments. Do not copy the README command blindly.

Connection seam: `src/lib/analysis.functions.ts`, `requestFirstContact`. It already requires a signed-in user and checks clip ownership. When deployment is available:

1. Configure a fixed HTTPS service URL and server-only service credential. Never accept a caller-supplied inference URL or expose a key in the browser.
2. Generate a short-lived signed URL for the selected owner's `tackle-videos` object, long enough for queue/download time. Keep athlete footage private; agree retention, access, and deletion with the GPU operator.
3. Submit an idempotent job to a proposed `POST /v1/first-contact/jobs`:

```json
{"clip_id":"uuid","video_url":"short-lived signed URL","task":"first_contact"}
```

The wrapper returns `202` with a job ID. Persist queued/running/completed/failed states in an owner-scoped analysis table once this API is agreed. This table and job flow are intentionally not implemented yet.

4. Use bounded polling while a review is open, or an authenticated completion webhook. A webhook must verify a service signature, job-to-clip ownership, and idempotency before writing. Do not expose an unauthenticated write endpoint.
5. Validate completed output with `firstContactResultSchema`:

```json
{"contact_detected":true,"frame_index":72,"fps":30,"model_version":"pinned-graze-version"}
```

For a genuine negative: `contact_detected:false`, `frame_index:null`, and the original FPS. Distinguish uncertain/unsupported/failed inputs from no contact. The upstream research is FPOC localization; a reliable no-contact decision must be evaluated separately rather than inferred from a missing output.

Use original-video zero-based frame indices and original FPS; the example gives 2.4 seconds. Map GRAZE's saved result/key-frame outputs explicitly and verify indexing experimentally. Do not invent confidence percentages: its motion/overlap score is not a calibrated confidence. Variable frame-rate footage needs normalized decoding and a frame-to-original-time mapping.

## Later ViViT stage
The repository describes a **32-frame window**: 15 before FPOC, contact, 16 after. `vivitFrameWindow` defines those indices, but intentionally does not decode or crop footage. The GPU service should prepare the window using the chosen checkpoint's precise processor, normalization, resolution, and boundary policy. If contact is near an edge, do not silently truncate; agree padding or reject insufficient context.

The current ViViT repository includes training/evaluation code but does **not** include historical trained checkpoints or its final FPOC preprocessing script. Obtain or train and validate a tackle-specific checkpoint: the base Kinetics checkpoint is not a ready risky/safe model. Use label mapping safe=0, risky=1. Record checkpoint version and calibrated threshold. Keep this second-stage output separate from contact detection, and don't classify clips without valid contact context. Its reported risky recall is 0.67 and risky F1 is 0.59; results are research aids, not injury-risk guarantees.

## GitHub
The app repository can be created and synchronized from Lovable **Project settings → Git → GitHub**. Agent tools cannot activate Git sync or attach an existing repository. After connecting, Lovable synchronizes saved app commits. This project already links both upstream repositories in the app and documentation.

## Deployment checks
- Confirm signed-in owner upload/playback/notes after reload and denial for another owner.
- Test a known positive, true negative, corrupt clip, absent service, timeout, and unsupported footage.
- Compare predicted frame to a manually reviewed original clip; verify zero/one-based indexing.
- Validate job failure, cancellation, retry, expiry, and duplicate completion before enabling live predictions.

## AI coaching observations (separate from GRAZE and ViViT)
A signed-in coach can request preliminary observations for one of their uploaded videos. The browser samples 16 reduced-size still frames across the clip (`src/lib/video-frames.ts`); the authenticated server function `requestSattReview` (`src/lib/satt-review.functions.ts`) checks clip ownership and sends the frames to `openai/gpt-6-astra` through Lovable AI Gateway. The video file is never sent.

The model must return, for each of the six SATT criteria, an observation, a possible coaching improvement, and a footage limitation. Output is validated by `sattReviewSchema` (`src/lib/satt-review.ts`), which rejects missing or repeated criteria and any extra field such as a score or verdict. A valid review is saved in `tackle_clips.ai_review` and removed by either deletion control.

This is an unvalidated general-purpose model looking at still frames. It is not a SATT score, not a safe/risky classification, and not a safety certification.

