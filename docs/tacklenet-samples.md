# TackleNet playback samples

Source: [TackleNet Sample Videos](https://www.kaggle.com/datasets/ahsanzaidi786/tacklenet-sample), published by Ahsan Zaidi (`ahsanzaidi786`).

Full dataset: https://www.kaggle.com/datasets/ahsanzaidi786/tacklenet

License listed by Kaggle: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

The app includes `videos/044.mp4`, `videos/060.mp4` and the showcase clip `videos/634.mp4` (1080p, 30 fps, opened by default), downloaded on December 5, 2026. All videos are original, unmodified H.264 MP4 clips. Thumbnails were extracted at 0.5 seconds (clip 634: frame 104). The source describes de-identified footage with blurred faces and no audio. These public samples are available without signing in, separate from private coach uploads.

This 30-clip release is intended for pipeline verification and exploration, not benchmark reporting. No first-contact or risky/safe model prediction is supplied for these clips. GRAZE remains unconnected. Only the `fpoc_frame` value (hand-labelled first point of contact) from `annotations_sample.csv` is imported: 634 → 107, 044 → 113, 060 → 81. It is shown as a dataset label, separate from any model result. The six per-component ratings `satt1`–`satt6` (0–3, trained observer) are also imported and shown as hand-rated dataset labels: 634 → 3,2,3,2,3,1; 044 → 3,2,2,1,0,1; 060 → 1,0,1,0,0,0. `satt_sum` and `satt3_risk_binary` are not shown.