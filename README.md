# PathFM project website

This is a standalone static site with a white background, standard Arial/Helvetica typography, paper figures, and saved prediction data.
Open `index.html` directly, or serve this directory locally.

```bash
python -m http.server 8000
```

Run this command from the website directory, then visit `http://localhost:8000`.
The site can be hosted by copying this directory to any static web host.
No build step or JavaScript package installation is required.
The hero’s “Accepted at ICLR 2027” note uses a locally hosted Latin subset of Caveat SemiBold from Google Fonts.
The font’s SIL Open Font License is included in `assets/fonts/Caveat-OFL.txt`.

## Content

The paper title, author list, and method follow the current `../Overleaf/` manuscript.
Benchmark values come from the November 2026 revision, including the stronger quantile completions and the paired uncertainty for the closest FPS comparison.
The model names and API example follow `../PathFM/README.md` and `src/pathfm/pipeline.py`.
The release name `pathfm-125m` corresponds to the paper’s 126M family, which counts the distillation heads.
The fps-bench resource links to the working repository documentation because its dedicated domain currently serves a work-in-progress placeholder.
The top score summary displays both PathFM model sizes.
Below it, three cards represent fev-bench, fps-bench, and TIME.
Each card shows every reported model ranked by that benchmark, with exact scores and a shared bar scale within the card.
The cards scroll only through manual input and stop at either end.
Arrow buttons are disabled at their respective boundaries and hidden when all three cards fit.
The ranking cutoff is September 26, 2026, following `sections/introduction_annan.tex`, which is included by the active manuscript.
The duplicate expandable ranking panel has been removed.

The fps-bench section sits beside “Why forecast paths?” on desktop and follows it on smaller screens.
The overview uses an explicitly labelled illustrative ensemble with three fixed trajectories.
The compact illustration and benchmark panel share a bottom edge on desktop.
Explanations of the derived quantities remain available to assistive technology without adding a visible caption below the diagram.
Switching between totals, maxima, and first crossings updates the diagram and all three derived values and highlights the corresponding benchmark score.
The illustration is separate from the saved model predictions in the chaotic rollout viewer.
The benchmark panel explains all six scores directly in the main body, including how to interpret skill and aggregate FPS.
An expandable table reports the exact component scores for five models.
Component values follow the manuscript’s updated component-plot inputs.
Baseline identities and completion methods are resolved using the source entry IDs and the active manuscript table.
The values are available as `assets/fps-components.json`.

The accuracy–latency comparison is rendered as two responsive, interactive SVG plots.
All fourteen coordinates, latency quartiles, and parameter counts come from the input file whose rendered PDF matches the active manuscript figure.
Circle area is proportional to parameter count, and the latency axis is logarithmic.
Both PathFM models use Caltech orange, with neutral baseline circles.
Every model is directly labelled, with label placement adapted to the available plot width.
Hover, tap, keyboard focus, or the model selector highlights a model in both panels.
A shared inspector beside the model selector displays parameter count, FEV skill, FPS skill, and one latency value for sampling 32 paths.
This timing study uses independent quantile completions and their corresponding FPS scores.
The general-corpus comparison above uses the best tested completions.
The original paper figure and exact plotted values are available as `assets/scaling-latency.pdf` and `assets/latency-data.json`.
The static fallback in `assets/accuracy-latency.webp` matches the website’s compact plots and orange PathFM colors.

The context-length study replaces the solar-output example with a comparison of PathFM-300M and TimesFM-3 with history AR(1)/IQF completion.
Both models receive the same raw-history cap before preprocessing, at 64, 256, 1,024, or 8,192 steps.
The responsive chart shows all four results.
Moving the mouse near a plotted context selects the nearest history limit and updates the highlighted points, exact scores, FPS difference, and paired task 95% interval.
Clicking the plot or using the history-limit buttons provides the same selection by touch or keyboard.
The accompanying explanation connects PathFM’s learned temporal dependence to the history requirements of the baseline’s fitted Gaussian AR(1) copula.
The default highlights the 64-step result, where the FPS difference is +0.0315 and both task and family intervals exclude zero.
All paired task and family intervals remain in the expandable table, including those spanning zero.
The comparison uses 94 tasks, 128 stratified paths, and four saved sampling seeds.
Exact values and source hashes are available in `assets/context-data.json`.
The plot falls back to a score table when JavaScript is disabled.

The interactive viewer uses the saved Lorenz, Rössler, and Halvorsen trajectories from the manuscript’s figure package.
It shows PathFM, PANDA, and fine-tuned Chronos-2 together, with shared axes and synchronized playback.
Playback starts when the viewer enters the viewport, reveals the 4,096-step forecast over eight seconds, and holds the complete paths for two seconds before repeating.
Playback pauses outside the viewport or in a hidden tab.
The pause button and timeline allow manual inspection without automatically restarting.
The viewer and manual benchmark navigation respect the system’s reduced-motion preference.
It displays one saved continuation per model and system.
It performs no model inference in the browser.
Values are rounded to five decimal places for the web asset.
Source filenames and hashes are recorded in `assets/provenance.json`.

The deployment repository is `pathfm/pathfm.github.io`.
For GitHub Pages, select the `main` branch and `/(root)` as the publishing source.
The `.nojekyll` file keeps the site as plain static files.
The canonical and Open Graph URLs use `https://pathfm.github.io/`.

## Files

- `index.html` contains the academic page, links, code example, and citation.
- `styles.css` contains the responsive layout and typography.
- `site.js` draws saved trajectories and benchmark charts and handles carousel scrolling, playback, and copying.
- `latency.js` renders the accuracy–latency plots and handles model selection.
- `paths.js` renders the illustrative forecast paths and the linked total, peak, and crossing-time views.
- `context.js` renders the context-length comparison and its score and uncertainty readout.
- `assets/` contains source credits, figures, social artwork, and data.
