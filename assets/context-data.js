window.PATHFM_CONTEXT = {
  "title": "FPS under equal raw-history limits",
  "models": {
    "pathfm": "PathFM-300M",
    "baseline": "TimesFM-3",
    "baseline_completion": "History AR(1) / IQF"
  },
  "protocol": {
    "tasks": 94,
    "dataset_families": 33,
    "paths_per_ensemble": 128,
    "sampling": "stratified",
    "sampling_seeds": [
      42,
      4031883112,
      3625956567,
      2719133634
    ],
    "history": "The same raw-history cap is applied to both models before preprocessing. The AR(1) completion is fitted to the retained history.",
    "aggregation": "Raw task losses are averaged across four sampling seeds before FPS aggregation.",
    "confidence_intervals": "Pointwise paired percentile bootstrap, 10,000 draws with seed 42. Task draws resample tasks; family draws resample whole source families, retaining their task mass."
  },
  "points": [
    {
      "context": 64,
      "pathfm_fps": 0.43429656463749755,
      "baseline_fps": 0.40276035533587873,
      "difference": 0.03153620930161882,
      "task_ci95": [
        0.012710441872652963,
        0.0536682390890125
      ],
      "family_ci95": [
        0.004896651681252704,
        0.0606590056805262
      ]
    },
    {
      "context": 256,
      "pathfm_fps": 0.5014398272100079,
      "baseline_fps": 0.4894896431566089,
      "difference": 0.011950184053398982,
      "task_ci95": [
        -0.0014929937331681976,
        0.026159033181614787
      ],
      "family_ci95": [
        -0.003379488569306672,
        0.029975108906275277
      ]
    },
    {
      "context": 1024,
      "pathfm_fps": 0.5417426337170168,
      "baseline_fps": 0.5287944828650384,
      "difference": 0.012948150851978368,
      "task_ci95": [
        0.0017001064503110801,
        0.024845297860470864
      ],
      "family_ci95": [
        -0.001290750688401382,
        0.028729835056063704
      ]
    },
    {
      "context": 8192,
      "pathfm_fps": 0.5524290722714602,
      "baseline_fps": 0.5450966573702718,
      "difference": 0.0073324149011883555,
      "task_ci95": [
        -0.0031984512185395404,
        0.018569651900605815
      ],
      "family_ci95": [
        -0.0068754467585141615,
        0.023085252596155077
      ]
    }
  ],
  "sources": [
    {
      "path": "reports/assets/1112+context-sensitivity_assets/sources/context/aggregate_scores.csv",
      "sha256": "1983c93fd0e70f4f1383588a003cd6030f84549e706f0ce91773c9430e37f8ef"
    },
    {
      "path": "reports/assets/1112+context-sensitivity_assets/sources/context/paired_comparisons.csv",
      "sha256": "704490fc1cbf0c231285a7775b05a92ae376d384a7783180b93774eef2abcc3f"
    },
    {
      "path": "Overleaf/sections/app_forecast_quality.tex",
      "sha256": "18e6b8a44c6169f3b23f61cc71802d0adc8c336a69e836cf37c0c87c666b9a64"
    }
  ],
  "manuscript_table": "tab:context_sensitivity"
};
