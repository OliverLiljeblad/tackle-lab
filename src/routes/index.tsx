import { createFileRoute } from "@tanstack/react-router";
import { VideoWorkspace } from '@/components/video-workspace';
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: 'TackleLab — First-contact video review' },
    { name: 'description', content: 'Privately upload American football practice clips and review first-contact events with a GRAZE-ready coach workspace.' },
    { property: 'og:title', content: 'TackleLab — First-contact video review' },
    { property: 'og:description', content: 'A clearer picture of every tackle. Private video review for coaches.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: VideoWorkspace,
});
