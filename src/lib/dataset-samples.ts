import video044 from '@/assets/tacklenet/044.mp4.asset.json';
import video060 from '@/assets/tacklenet/060.mp4.asset.json';
import thumb044 from '@/assets/tacklenet/044.jpg.asset.json';
import thumb060 from '@/assets/tacklenet/060.jpg.asset.json';

export const datasetSamples = [
  { id: 'sample-1', title: 'TackleNet · Clip 044', detail: 'Kaggle · Real practice footage', url: video044.url, thumbnail: thumb044.url, duration: 5.005005, fps: 29.97, time: 0, contact: null },
  { id: 'sample-2', title: 'TackleNet · Clip 060', detail: 'Kaggle · Real practice footage', url: video060.url, thumbnail: thumb060.url, duration: 3.937267, fps: 30000 / 1001, time: 0, contact: null },
];
export const DATASET_SOURCE = 'https://www.kaggle.com/datasets/ahsanzaidi786/tacklenet-sample';