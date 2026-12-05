import video044 from '@/assets/tacklenet/044.mp4.asset.json';
import video060 from '@/assets/tacklenet/060.mp4.asset.json';
import video634 from '@/assets/tacklenet/634.mp4.asset.json';
import thumb044 from '@/assets/tacklenet/044.jpg.asset.json';
import thumb060 from '@/assets/tacklenet/060.jpg.asset.json';
import thumb634 from '@/assets/tacklenet/634.jpg.asset.json';

export type DatasetSample = {
  id: string;
  title: string;
  detail: string;
  url: string;
  thumbnail: string;
  duration: number;
  fps: number;
  /** Zero-based `fpoc_frame` hand-labelled by the TackleNet researchers. A dataset label, never a model prediction. */
  annotatedContactFrame: number;
  /** `satt1`–`satt6` from the dataset, in rubric order, each 0–3 from a trained observer. Dataset labels, never model output or a certification. */
  annotatedSatt: readonly [number, number, number, number, number, number];
  showcase: boolean;
};

export const datasetSamples: DatasetSample[] = [
  { id: 'showcase', title: 'TackleNet · Clip 634', detail: 'Kaggle · Showcase clip', url: video634.url, thumbnail: thumb634.url, duration: 6.266667, fps: 30, annotatedContactFrame: 107, annotatedSatt: [3, 2, 3, 2, 3, 1], showcase: true },
  { id: 'sample-1', title: 'TackleNet · Clip 044', detail: 'Kaggle · Real practice footage', url: video044.url, thumbnail: thumb044.url, duration: 5.005005, fps: 29.97, annotatedContactFrame: 113, annotatedSatt: [3, 2, 2, 1, 0, 1], showcase: false },
  { id: 'sample-2', title: 'TackleNet · Clip 060', detail: 'Kaggle · Real practice footage', url: video060.url, thumbnail: thumb060.url, duration: 3.937267, fps: 30000 / 1001, annotatedContactFrame: 81, annotatedSatt: [1, 0, 1, 0, 0, 0], showcase: false },
];

export const SATT_RATING_MAX = 3;
export const DEFAULT_SAMPLE_ID = 'showcase';
export const DATASET_SOURCE = 'https://www.kaggle.com/datasets/ahsanzaidi786/tacklenet-sample';

/** Seconds at which the hand-labelled contact frame starts. */
export function annotatedContactTime(sample: Pick<DatasetSample, 'annotatedContactFrame' | 'fps'>): number {
  return sample.annotatedContactFrame / sample.fps;
}
