# NEFRAL implementation roadmap

## Included — frontend MVP
Responsive streaming-style interface, demo catalogue, local library, search/filter UI, creator studio shell.

## Phase 2 — Supabase
Auth, profiles, studios, media, genres, ratings, follows, watch_progress, watchlists; enable Row Level Security for ownership and public content.

## Phase 3 — video delivery
Use a dedicated video pipeline/provider for upload, transcoding, HLS/DASH manifests, thumbnails, captions and CDN delivery. Supabase Storage alone is not a complete large-scale streaming pipeline.

## Phase 4 — discovery
Precompute content metadata and embeddings. Search by title, tags, plot, visual style and mood. Recommendations use watch events, likes, saves, skips and explicit taste preferences. Do not call generative AI synchronously on every homepage request.

## Phase 5 — creator tools
Project wizard, series/episode structure, character/world bible, generation jobs, asset management, draft/publish workflow, moderation, analytics and monetization.

## Performance gates
Measure LCP, INP and CLS on real Android devices; lazy-load below-fold posters; use responsive AVIF/WebP; paginate/virtualize large lists; cache catalog responses; keep video delivery separate from app server. Define budgets before adding heavy libraries.
