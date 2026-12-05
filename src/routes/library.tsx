import { createFileRoute } from '@tanstack/react-router';
import { VideoWorkspace } from '@/components/video-workspace';
export const Route = createFileRoute('/library')({
  head: () => ({ meta: [
    { title: 'Video library — TackleLab' }, { name: 'description', content: 'Find and review your private American football practice videos in TackleLab.' },
    { property: 'og:title', content: 'Video library — TackleLab' }, { property: 'og:description', content: 'Your tackle footage, in one private workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: () => <VideoWorkspace library/>,
});