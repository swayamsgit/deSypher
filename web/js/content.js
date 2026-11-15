// Copy carried over from the original app (toolkit descriptions and the data detective's field guide).
export const CONTENT = {
 "guide": [
  [
   "What counts as a trend?",
   "A change that keeps moving in one direction over time: rising, falling, thickening, thinning. A single warm year is not a trend. Forty years that mostly go one way is."
  ],
  [
   "What does 'significant' mean?",
   "If nothing were really changing, how often would random wobbles produce a trend this strong? Under 5% (p < 0.05) is the usual bar. It is a statement about evidence, not about importance: a tiny trend can be significant, and a big one may not be."
  ],
  [
   "Why remove the seasons?",
   "Summer is hotter than winter by far more than any climate trend. Subtracting each month's own average (an anomaly) lets a slow drift show through the seasonal swing."
  ],
  [
   "Why can a trend be real but not significant?",
   "Natural variability can be large compared with a slow change. A longer record often settles it, which the Time windows tab shows directly."
  ],
  [
   "Why can the same variable rise in one place and fall in another?",
   "One process, such as a shifting rain belt or a change in air pollution, can help some regions and hurt others. Use the Map tab and Compare to see it."
  ],
  [
   "What is an autocorrelation correction?",
   "Neighbouring months resemble each other, so 540 months of data hold less independent information than 540 coin flips. Ignoring this makes tests over-confident. We measured it: a plain seasonal test gave false alarms on 18% of trendless series, and 5% after correction."
  ],
  [
   "How far can I trust model-based data?",
   "MERRA-2 blends a weather model with satellite and surface observations. It is excellent for exploring, but trends can pick up artefacts when the observing system changes. Confirm important findings against direct satellite products."
  ]
 ],
 "tools": [
  [
   "Three complementary tests",
   "Mann-Kendall, seasonal Mann-Kendall and autocorrelation-corrected regression. The agreement label summarizes tests on the same data, not independent evidence."
  ],
  [
   "Warming stripes",
   "One colour stripe per year, drawn from your data, so a trend is visible before you read a number."
  ],
  [
   "Variable screening",
   "Every one of 13 variables at your place, ranked by how strong and how certain its trend is."
  ],
  [
   "Time-window explorer",
   "Does the answer change with the years you pick? A heatmap of every window, plus how certainty grew as the record lengthened."
  ],
  [
   "Change-point finder",
   "Detects an abrupt shift that a straight line would miss, and compares the seasonal cycle then and now."
  ],
  [
   "Regional trend map",
   "A grid of trends that shows where a variable rises and where it falls inside the same region."
  ],
  [
   "Compare two places",
   "Put any two places side by side and test whether one is trending faster than the other."
  ],
  [
   "Variable relationships",
   "A map of which measurements move together, a first step toward the process behind a trend."
  ]
 ]
};
