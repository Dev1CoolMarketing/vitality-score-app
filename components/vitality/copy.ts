import type { VitalityTrackingToggleKey } from '@/lib/api/customers';
import type { EnergyScoreKey } from '@/lib/vitality';
import { TRADEMARK_NAME, VITALITY_WORD, VITALITY_WORD_LC } from '@/lib/branding';

export type EditableMetricCopy = {
  label: string;
  definition: string;
  low: { anchor: string; detail: string };
  high: { anchor: string; detail: string };
  // Ordered by score. For vitality metrics the first entry maps to 0.
  selectedDescriptors: string[];
  supplementalSections?: SupplementalSection[];
};

export type SupplementalSection = {
  title: string;
  // Supports inline bold via `**bold text**`.
  paragraphs?: string[];
  bullets?: string[];
  citations?: string[];
  keyTakeaway?: string;
};

export type EditableSliderCopy = {
  // Ordered by score. `scoreOffset` defines the first score represented.
  selectedDescriptors: string[];
  scoreOffset?: number;
};

const expandVitalityBands = (
  [zero, oneToThree, fourToSix, sevenToNine, ten]: [
    string,
    string,
    string,
    string,
    string,
  ],
): string[] => [
  zero,
  oneToThree,
  oneToThree,
  oneToThree,
  fourToSix,
  fourToSix,
  fourToSix,
  sevenToNine,
  sevenToNine,
  sevenToNine,
  ten,
];

export const vitalityMetricCopy: Record<EnergyScoreKey, EditableMetricCopy> = {
  erectionStrength: {
    label: 'Erection Strength',
    definition: 'Rate the firmness and staying power of your erections',
    low: {
      anchor: 'No Erections At All\nComplete ED',
      detail: '',
    },
    high: {
      anchor: 'Rock Hard Erections\nPeak rigidity typical of sexual prime',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'No Erections At All\nComplete ED',
      'Larger but Not Firm\nToo soft to penetrate',
      "Firm but Doesn’t Last\nPenetrates but fades during sex",
      'Hard and Lasting\nStays rigid until climax',
      'Rock Hard Erections\nPeak rigidity typical of sexual prime',
    ]),
    supplementalSections: [
      {
        title: `Erection Strength and Male ${VITALITY_WORD}`,
        paragraphs: [
          'A firm erection is one of the body’s most visible signs of healthy circulation. An erection is, first and foremost, a vascular event: arousal triggers a release of nitric oxide that relaxes the smooth muscle of the penile arteries, blood flows in, and the resulting pressure produces rigidity. Strong, reliable erections are a direct sign that the arteries, the endothelium (the lining of the blood vessels), and the nerves serving them are all in good working order.',
          '**Why erection strength is a window onto whole-body health.** The arteries of the penis are small — narrower than the coronary arteries of the heart — so when circulation begins to falter anywhere in the body, it often shows up here first. This is useful news, not bad news: a change in erection strength is an early, actionable warning sign that can prompt a man to address his cardiovascular and metabolic health years before more serious problems develop. Many men who act on it — improving fitness, weight, blood pressure, and blood sugar — find their erections strengthen as their overall vascular health improves.',
          '**The hormonal contribution — and why it’s encouraging.** Testosterone supports the entire erectile system: it sustains penile tissue health, helps drive the nitric-oxide pathway, and powers the desire and arousal that set an erection in motion. When firmness has declined because testosterone is genuinely low, restoring it can meaningfully improve erectile function. A meta-analysis of randomized trials found that testosterone therapy improves erectile and overall sexual function in men with low serum testosterone. And in men who do not respond to standard erection medications (PDE5 inhibitors such as sildenafil), normalizing a low testosterone level can restore the medication’s effectiveness — the two work together.',
          `**The bottom line is hopeful.** Erection strength is one of the most treatable dimensions of male ${VITALITY_WORD_LC}. Between lifestyle improvement, proven medications, and correction of a genuine testosterone deficiency, the great majority of men can meaningfully improve — and often fully restore — their erectile function. The most reliable path is to work with a qualified healthcare team that can identify what is driving the change and tailor treatment accordingly.`,
          `When scoring this ${TRADEMARK_NAME} component, treat a decline in firmness not as a verdict but as a prompt — erection strength is among the most responsive dimensions of male ${VITALITY_WORD_LC}, and the right action and the right care can rebuild it.`,
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Thompson IM, Tangen CM, Goodman PJ, et al.** Erectile Dysfunction and Subsequent Cardiovascular Disease. JAMA 2005;294(23):2996–3002. (Large prospective analysis — erectile dysfunction was an independent predictor of later cardiovascular events, establishing erection quality as an early indicator of vascular health.)',
          '**Corona G, Isidori AM, Buvat J, et al.** Testosterone Supplementation and Sexual Function: A Meta-analysis Study. Journal of Sexual Medicine 2014;11(6):1577–1592. (Meta-analysis of randomized controlled trials — testosterone therapy improved erectile function and overall sexual satisfaction in men with low serum testosterone.)',
          '**Buvat J, Montorsi F, Maggi M, et al.** Hypogonadal Men Nonresponders to the PDE5 Inhibitor Tadalafil Benefit from Normalization of Testosterone Levels. Journal of Sexual Medicine 2011;8(1):284–293. (Randomized controlled trial — normalizing testosterone restored responsiveness to erection medication in non-responders, showing testosterone and PDE5 inhibitors work synergistically.)',
        ],
      },
    ],
  },
  morningErections: {
    label: 'Morning Erections',
    definition: 'Rate the frequency and firmness of erections upon waking',
    low: {
      anchor: 'No Morning Wood\nNone for months',
      detail: '',
    },
    high: {
      anchor: 'Robust Morning Wood\nTypical of sexual prime',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'No Morning Wood\nNone for months',
      'Rare and Weak\n1–3 per month, mostly soft',
      'Occasional and Half-Firm\n1–2 per week, never fully firm',
      'Frequent and Firm\nHard 3–5 times a week',
      'Robust Morning Wood\nTypical of sexual prime',
    ]),
    supplementalSections: [
      {
        title: `Morning Erections and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Morning erections — clinically known as **nocturnal penile tumescence (NPT)** — occur involuntarily during REM sleep, typically multiple times per night with one final episode at waking. Unlike sex-related erections, they require no psychological or sexual stimulus.',
          '**Why they matter clinically.** Morning erections are the most direct non-invasive biomarker of two systems at once:',
          'Because morning erections occur during sleep — with no psychological input, no partner, no medication — they reveal baseline biological function uncontaminated by other variables.',
          '**Dissociation from sex-related erections.** In men with low serum testosterone levels, NPT can be markedly reduced even when sex-related erections (response to visual erotic stimuli) remain intact. This is because nocturnal erections are androgen-dependent, while erotic-stimulus-driven erections are partly androgen-independent.',
          `**The encouraging part.** Precisely because morning erections are so tightly bound to testosterone, they are also one of the functions that responds most dependably when a genuine deficiency is corrected — in men with confirmed low testosterone, replacement therapy restores nocturnal erections alongside other signs of returning ${VITALITY_WORD_LC}. A decline is not a dead end but one of the clearest, most treatable indicators of where a man’s hormonal health stands. The most reliable path is to have it evaluated by a qualified healthcare team that can confirm whether low testosterone is the driver and tailor treatment accordingly.`,
          `When scoring this ${TRADEMARK_NAME} component, rate your morning erections honestly and on their own terms — their frequency and firmness are one of the most clinically meaningful indicators of male ${VITALITY_WORD_LC}, precisely because they are independent of relationship, mood, or psychological factors.`,
        ],
        bullets: [
          '**Hormonal (testosterone-dependent).** Men with testosterone deficiency show significantly reduced NPT frequency, rigidity, and duration, and testosterone replacement therapy (TRT) restores morning erections in deficient men.',
          '**Vascular.** Healthy NPT requires intact penile arterial and endothelial function.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Granata AR, Rochira V, Lerchl A, Marrama P, Carani C.** Relationship between sleep-related erections and testosterone levels in men. Journal of Andrology 1997;18(5):522–527. (Classic study establishing the direct testosterone–NPT relationship — supports the hormonal-dependence claim.)',
          '**Carani C, Granata AR, Bancroft J, Marrama P.** The effects of testosterone replacement on nocturnal penile tumescence and rigidity and erectile response to visual erotic stimuli in hypogonadal men. Psychoneuroendocrinology 1995;20(7):743–753. (Pivotal study proving the androgen-dependent NPT vs. androgen-independent visual-stimulus dissociation.)',
          '**Wu FC, Tajar A, Beynon JM, et al.** Identification of Late-Onset Hypogonadism in Middle-Aged and Elderly Men. New England Journal of Medicine 2010;363(2):123–135. (EMAS landmark study — establishes poor morning erections as one of the three core symptoms of late-onset hypogonadism in a 3,300-man European cohort.)',
        ],
      },
    ],
  },
  libido: {
    label: 'Libido / Sex Drive',
    definition: 'Rate the frequency and intensity of your sexual desire',
    low: {
      anchor: 'No Sex Drive\nDepleted libido, no sexual desire',
      detail: '',
    },
    high: {
      anchor: 'Robust Sex Drive\nPeak libido typical of sexual prime',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'No Sex Drive\nDepleted libido, no sexual desire',
      'Rare and Weak\nMinimal desire, easily ignored',
      'Occasional and Moderate\nSporadic and mild desire',
      'Frequent and Strong\nConsistent intense urges, easily aroused',
      'Robust Sex Drive\nPeak libido typical of sexual prime',
    ]),
    supplementalSections: [
      {
        title: `Libido and Male ${VITALITY_WORD}`,
        paragraphs: [
          `Libido is the engine of sexual desire — the strength of your interest in sex once the possibility is present, whatever sets it off. Of all the changes that accompany low testosterone, a fading sex drive is among the most direct and recognizable, because testosterone is the principal hormone driving male sexual desire. A robust, readily kindled libido is a strong indicator that the hormonal systems behind male ${VITALITY_WORD_LC} are intact.`,
          '**The testosterone connection.** At the population level, libido and testosterone move together — lower testosterone is associated with lower desire. For any individual man, a single low-libido report is not by itself proof of low testosterone, since desire has many inputs — but a clear, sustained decline in sex drive is a sound reason to have testosterone evaluated.',
          '**How this differs from spontaneous sexual thoughts.** Libido is responsive — the intensity of desire once something or someone has prompted it. Spontaneous sexual thoughts (scored separately) are originating — whether desire arises in the mind unbidden. The two often move together, but not always, which is why each is rated on its own.',
          '**The encouraging part.** Sexual desire is one of the most testosterone-responsive dimensions of male health. When libido has declined because testosterone is genuinely low, restoring it reliably rekindles desire: meta-analyses of randomized trials show testosterone therapy improving sexual desire in men with low serum testosterone, and large gel-based and trial-based studies report the same. The honest caveat is an encouraging one too — when desire is low despite normal testosterone, the cause usually lies elsewhere (stress, mood, relationship strain, medications, poor sleep), and those causes are addressable in their own right. Either way, a fading sex drive is a problem with answers.',
          'The most reliable path is to work with a qualified healthcare team that can confirm whether low testosterone is the driver and match the treatment to the cause — rather than guessing.',
          `When scoring this ${TRADEMARK_NAME} component, rate how strong your desire is when the opportunity is there, regardless of what triggered it — and treat a genuine decline not as something to accept, but as an improvable indicator of your underlying ${VITALITY_WORD_LC}.`,
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Travison TG, Morley JE, Araujo AB, O’Donnell AB, McKinlay JB.** The Relationship Between Libido and Testosterone Levels in Aging Men. Journal of Clinical Endocrinology & Metabolism 2006;91(7):2509–2513. (Population study of community-dwelling men — libido and testosterone are correlated at the population level, while an individual’s low-libido report is a weaker indicator of low testosterone; supports the desire–testosterone link without overstating individual prediction.)',
          '**Isidori AM, Giannetta E, Gianfrilli D, et al.** Effects of Testosterone on Sexual Function in Men: Results of a Meta-analysis. Clinical Endocrinology 2005;63(4):381–394. (Meta-analysis of randomized trials — testosterone treatment improved sexual desire and function in men with reduced testosterone.)',
          '**Wang C, Swerdloff RS, Iranmanesh A, et al.** Transdermal Testosterone Gel Improves Sexual Function, Mood, Muscle Strength, and Body Composition Parameters in Hypogonadal Men. Journal of Clinical Endocrinology & Metabolism 2000;85(8):2839–2853. (Randomized study — testosterone replacement restored sexual desire and function in men with low testosterone, supporting the treatment-response claim.)',
        ],
      },
    ],
  },
  sexualThoughts: {
    label: 'Spontaneous Sexual Thoughts / Fantasies',
    definition:
      'Rate the frequency and vividness of unprompted sexual thoughts\nSpontaneous = unprompted, unaided, and unstimulated — your mind goes there on its own.',
    low: {
      anchor: 'No Sexual Thoughts or Fantasies\nSex never crosses your mind',
      detail: '',
    },
    high: {
      anchor: 'Vivid Fantasies Throughout the Day\nTypical of sexual prime',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'No Sexual Thoughts or Fantasies\nSex never crosses your mind',
      'Rare and Faint\nA few per week, dim and fleeting',
      'Occasional and Mild\nA few per day, brief and unfocused',
      'Frequent and Vivid\nMany per day, clear and engaging',
      'Vivid Fantasies Throughout the Day\nTypical of sexual prime',
    ]),
    supplementalSections: [
      {
        title: `Spontaneous Sexual Thoughts and Male ${VITALITY_WORD}`,
        paragraphs: [
          `Spontaneous sexual thoughts — sexual interest that arises unprompted, with no partner, no cue, and no external trigger — are one of the most revealing indicators of male ${VITALITY_WORD_LC}, because they reflect the baseline hormonal “tone” of the sexual brain. When the mind generates sexual interest on its own, it is a sign that the central nervous system is well supplied with testosterone.`,
          '**Why this is such a clean reading.** Most measures of sexual function can be colored by circumstance — a partner, a mood, a stressful week. Spontaneous thoughts are different: because they require no outside stimulus, they offer an unusually clear window onto the underlying biology, much as morning erections do. This makes them one of the most specific indicators of testosterone status. In the European Male Aging Study of over 3,300 men, a reduced frequency of sexual thoughts was identified as one of the three core sexual symptoms of low testosterone, alongside poor morning erections and erectile difficulty.',
          '**How this differs from libido — and why both matter.** Libido measures the strength of desire once it has been prompted; spontaneous sexual thoughts measure whether desire originates in the mind on its own. A man can have intact responsive libido — engaging readily when the opportunity arises — yet rarely have a sexual thought unbidden. That pattern, good responsiveness paired with few spontaneous thoughts, is a classic early reading of a low-testosterone state, which is why the two are scored separately.',
          '**The encouraging part.** When spontaneous sexual thoughts have faded because testosterone is genuinely low, they are among the most reliably restored functions once that deficiency is corrected. In the NIH-funded Testosterone Trials, treatment improved sexual desire and activity in older men with low testosterone, and broader evidence shows testosterone replacement restoring sexual interest in deficient men. For a man whose mind no longer “goes there” on its own, this is genuinely good news: with the right evaluation and treatment from a qualified healthcare team, that spark can return.',
          `When scoring this ${TRADEMARK_NAME} component, count only thoughts that arise on their own — unprompted, unaided, unstimulated — and treat a decline not as a personal failing but as a meaningful, improvable indicator of your underlying ${VITALITY_WORD_LC}.`,
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Wu FC, Tajar A, Beynon JM, et al.** Identification of Late-Onset Hypogonadism in Middle-Aged and Elderly Men. New England Journal of Medicine 2010;363(2):123–135. (EMAS landmark study of 3,300+ men — established reduced frequency of spontaneous sexual thoughts as one of the three core sexual symptoms of low testosterone, distinct from libido.)',
          '**O’Connor DB, Corona G, Forti G, et al.** Assessment of Sexual Health in Aging Men in Europe: Development and Validation of the European Male Ageing Study Sexual Function Questionnaire. Journal of Sexual Medicine 2008;5(6):1374–1385. (The validated EMAS-SFQ instrument — treats spontaneous sexual thoughts as a distinct, measurable dimension separate from libido, supporting independent scoring.)',
          '**Cunningham GR, Stephens-Shields AJ, Rosen RC, et al.** Testosterone Treatment and Sexual Function in Older Men With Low Testosterone Levels. Journal of Clinical Endocrinology & Metabolism 2016;101(8):3096–3104. (Testosterone Trials Sexual Function analysis — testosterone treatment improved sexual desire and activity in older men with low testosterone, supporting the restoration claim.)',
        ],
      },
    ],
  },
  energyLevels: {
    label: 'Mental Energy & Motivation',
    definition: 'Rate how mentally charged and engaged you feel daily',
    low: {
      anchor: 'Depleted Mental Energy\nNo fuel or motivation — even for basic tasks',
      detail: '',
    },
    high: {
      anchor: 'Peak Mental Energy\nVibrant and motivated all day',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Depleted Mental Energy\nNo fuel or motivation — even for basic tasks',
      'Low and Unmotivated\nDrained and disengaged',
      'Moderate and Inconsistent\nDecent energy and motivation that fluctuate',
      'Energized and Driven\nReliable energy and motivation',
      'Peak Mental Energy\nVibrant and motivated all day',
    ]),
    supplementalSections: [
      {
        title: `Mental Energy and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Reduced vigor, drive, and motivation — the “nothing matters anymore” feeling — are recognized symptoms of testosterone deficiency. The European Male Aging Study of over 3,300 men identified low energy and vigor as a primary symptom cluster of testosterone deficiency, and the Endocrine Society Clinical Practice Guidelines list decreased energy, motivation, and self-confidence among the major presenting symptoms of androgen deficiency.',
          '**Treatment helps when testosterone is genuinely low.** In TRAVERSE — the largest testosterone trial ever conducted, with over 5,000 men with confirmed low testosterone — treatment produced significant improvements in both **energy and mood** compared to placebo. At six months, 41% of treated men reported improved energy versus 27.5% on placebo. The benefit is modest but real, and it is clearest in men whose symptoms are driven by a genuine, blood-test-confirmed deficiency — not in men who are simply older and tired with normal testosterone. In short: if low testosterone is the cause, restoring it meaningfully improves energy and mood.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Wu FC, Tajar A, Beynon JM, et al.** Identification of Late-Onset Hypogonadism in Middle-Aged and Elderly Men. New England Journal of Medicine 2010;363(2):123–135. (EMAS landmark study of 3,300+ men — establishes reduced vigor and energy as core symptoms of testosterone deficiency.)',
          '**Bhasin S, Seidman S, Travison TG, et al.** Depressive Syndromes in Men With Hypogonadism in the TRAVERSE Trial: Response to Testosterone-Replacement Therapy. Journal of Clinical Endocrinology & Metabolism 2024;109(7):1814–1826. (The largest TRT trial to date, 5,204 men — testosterone produced modest but statistically significant improvements in both energy and mood in men with confirmed low testosterone.)',
          '**Bhasin S, Brito JP, Cunningham GR, et al.** Testosterone Therapy in Men With Hypogonadism: An Endocrine Society Clinical Practice Guideline. Journal of Clinical Endocrinology & Metabolism 2018;103(5):1715–1744. (Endocrine Society guidelines — lists decreased energy, motivation, and self-confidence among major presenting symptoms of androgen deficiency, and recommends treatment for symptomatic men with confirmed low testosterone.)',
        ],
      },
    ],
  },
  moodStability: {
    label: 'Mood',
    definition:
      'Rate your daily emotional state — stable and positive vs. irritable, depressed, or anxious',
    low: {
      anchor: 'Severe Distress\nPersistent depression, irritability, or anxiety',
      detail: '',
    },
    high: {
      anchor: 'Peak Emotional Wellbeing\nConsistently positive, calm, and resilient',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Severe Distress\nPersistent depression, irritability, or anxiety',
      'Low and Reactive\nDown, anxious, or easily upset most days',
      'Mixed and Unsteady\nMood swings with daily circumstances',
      'Stable and Positive\nGenerally upbeat, bounce back from stress',
      'Peak Emotional Wellbeing\nConsistently positive, calm, and resilient',
    ]),
    supplementalSections: [
      {
        title: `Mood and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Depression, anxiety, irritability, and emotional flatness are well-documented symptoms of low serum testosterone levels. Depression prevalence in men with low or borderline testosterone runs several-fold higher than in men with normal testosterone levels. The “grumpy man” phenotype — persistent irritability and dysphoria — frequently reflects hormonal status.',
          `**Treatment evidence is the strongest among mental ${VITALITY_WORD_LC} domains.** A 2019 JAMA Psychiatry meta-analysis of 27 randomized controlled trials found testosterone treatment produces statistically significant reductions in depressive symptoms in men with testosterone deficiency. Landmark RCTs by Pope (refractory depression) and Shores (subthreshold depression in older men with low testosterone) demonstrated similar antidepressant effects. Testosterone is not a substitute for antidepressants in major depressive disorder, but addressing the hormonal deficit can produce meaningful improvement when low testosterone is contributing.`,
          '**The diagnostic value of the combined pattern.** Mood symptoms in isolation may reflect primary depression, stress, or life circumstances. But when mood symptoms combine with reduced mental energy and cognitive haziness — and particularly with sexual function decline (low libido, poor morning erections) and physical changes (visceral fat gain, muscle loss) — the constellation is more characteristic of hormonal etiology than purely psychological depression. The combination, not any single symptom, is the diagnostic signal.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Walther A, Breidenstein J, Miller R**. Association of Testosterone Treatment With Alleviation of Depressive Symptoms in Men: A Systematic Review and Meta-analysis. JAMA Psychiatry 2019;76(1):31–40. (27-RCT meta-analysis — the strongest pooled evidence that testosterone reduces depressive symptoms in men with testosterone deficiency.)',
          '**Shores MM, Kivlahan DR, Sadak TI, Li EJ, Matsumoto AM**. A randomized, double-blind, placebo-controlled study of testosterone treatment in hypogonadal older men with subthreshold depression (dysthymia or minor depression). Journal of Clinical Psychiatry 2009;70(7):1009–1016. (Landmark RCT — testosterone treatment improved depressive symptoms in older men with low testosterone and subthreshold depression.)',
          '**Pope HG, Cohane GH, Kanayama G, Siegel AJ, Hudson JI**. Testosterone gel supplementation for men with refractory depression: a randomized, placebo-controlled trial. American Journal of Psychiatry 2003;160(1):105–111. (Landmark RCT — testosterone gel produced significant antidepressant effects in men with refractory depression and low/borderline testosterone levels.)',
        ],
      },
    ],
  },
  strengthEndurance: {
    label: 'Strength & Stamina',
    definition:
      'Rate your muscular strength and capacity for sustained physical effort',
    low: {
      anchor: 'Depleted Strength and Stamina\nEven light activity is unsustainable',
      detail: '',
    },
    high: {
      anchor: 'Peak Strength and Stamina\nPowerful and tireless',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Depleted Strength and Stamina\nEven light activity is unsustainable',
      'Weak and Easily Exhausted\nBrief exertion leaves you drained',
      'Suboptimal with Limited Endurance\nIntense effort cannot last',
      'Strong and Enduring\nVigorous effort is sustainable',
      'Peak Strength and Stamina\nPowerful and tireless',
    ]),
    supplementalSections: [
      {
        title: `Strength, Stamina, and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Testosterone is the body’s primary muscle-building hormone. Declining strength, shrinking muscle, and fading stamina are among the most direct physical signatures of low serum testosterone levels (aka low T) — and among the most responsive to testosterone replacement therapy (TRT) when T levels are genuinely low.',
          '**Treatment works well when testosterone is genuinely low.** The strength and muscle-building benefits of TRT are among the best-established in all of men’s health. Testosterone raises muscle mass and strength in a dose-dependent way — the more T levels are restored toward a healthy range, the greater the gain. A meta-analysis of randomized controlled trials found that TRT increased lean body mass and produced 10–13% gains in overall and lower-body strength in middle-aged and older men. In a three-year randomized trial, older men on testosterone showed sustained improvements in muscle strength, leg power, and physical performance versus placebo. And in the NIH-funded Testosterone Trials, treatment consistently improved self-reported physical function and walking ability in men with low T.',
          '**Best results come from pairing treatment with training.** Testosterone alone builds muscle, but the largest gains in real-world strength and stamina occur when TRT is combined with regular resistance exercise — the hormone and the training amplify each other. For a man whose strength and stamina have declined because of a genuine testosterone deficiency, restoring healthy T levels — alongside consistent training and good nutrition — is one of the most reliable ways to rebuild physical capacity.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Skinner JW, Otzel DM, Bowser A, et al**. Muscular responses to testosterone replacement vary by administration route: a systematic review and meta-analysis. Journal of Cachexia, Sarcopenia and Muscle 2018;9(3):465–481. (Meta-analysis of randomized placebo-controlled trials — intramuscular testosterone replacement increased fat-free mass by ~5.7% and total-body and lower-extremity strength by 10–13% in middle-aged and older men.)',
          '**Storer TW, Basaria S, Traustadottir T, et al**. Effects of Testosterone Supplementation for 3 Years on Muscle Performance and Physical Function in Older Men. Journal of Clinical Endocrinology & Metabolism 2017;102(2):583–593. (Three-year randomized placebo-controlled trial — testosterone improved muscle strength, leg power, and performance-based physical function in older men.)',
          '**Bhasin S, Ellenberg SS, Storer TW, et al**. Effect of testosterone replacement on measures of mobility in older men with mobility limitation and low testosterone concentrations: secondary analyses of the Testosterone Trials. Lancet Diabetes & Endocrinology 2018;6(11):879–890. (NIH-funded Testosterone Trials Physical Function analysis — testosterone consistently improved self-reported physical function and increased walking distance in older men with low testosterone.)',
        ],
      },
    ],
  },
  concentrationSharpness: {
    label: 'Concentration & Mental Sharpness',
    definition: 'Rate your ability to focus and think clearly',
    low: {
      anchor: 'Severe Brain Fog\nWords won’t come, memory is failing',
      detail: '',
    },
    high: {
      anchor: 'Peak Mental Acuity\nInstant recall, ideas flow effortlessly',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Severe Brain Fog\nWords won’t come, memory is failing',
      'Foggy and Scattered\nRe-read sentences, lose your train of thought',
      'Hazy and Inconsistent\nProductive bursts in between mental slumps',
      'Focused and Clear\nCan tackle complex tasks and retain details',
      'Peak Mental Acuity\nInstant recall, ideas flow effortlessly',
    ]),
    supplementalSections: [
      {
        title: `Cognition and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Brain fog, memory lapses, and difficulty concentrating are common cognitive complaints in men with low serum testosterone levels. The effects of androgens on cognition are domain-specific — most consistently affecting verbal memory, spatial memory, and executive function.',
          '**Treatment evidence is mixed.** When cognitive symptoms are driven by a blood-confirmed testosterone deficiency, restoring serum testosterone may sharpen thinking — but the evidence here is less consistent than for energy or mood. Several studies are encouraging: a 2025 systematic review and meta-analysis found improved executive function and memory in men with testosterone deficiency, a randomized trial that added testosterone to a structured lifestyle program produced a large gain in global cognition, and earlier work by Cherrier and colleagues showed improvement in verbal and spatial memory. But the largest and most rigorous trial to date, TRAVERSE, found no cognitive benefit from treatment, and major guideline reviews have reached the same cautious conclusion. The fair reading: a cognitive benefit is most plausible when a genuine, confirmed deficiency is the driver — but it is not assured, and it should not be the main reason to pursue treatment.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Cherrier MM, Asthana S, Plymate S, et al.** Testosterone supplementation improves spatial and verbal memory in healthy older men. Neurology 2001;57(1):80–88. (Landmark randomized placebo-controlled study — first to demonstrate testosterone supplementation improves both verbal and spatial memory in older men.)',
          '**Wang B, Liu X, Chen W, Liu L.** Effects of androgen replacement therapy on cognitive function in patients with hypogonadism: A systematic review and meta-analysis. Biomedical Reports 2025;22(6):105. (Meta-analysis of 14 studies — testosterone therapy significantly improves executive function and memory in men with testosterone deficiency, with domain-specific effects.)',
          '**Gregori G, Celli A, Barnouin Y, Paudyal A, Armamento-Villareal R, Napoli N, Qualls C, Villareal DT.** Cognitive response to testosterone replacement added to intensive lifestyle intervention in older men with obesity and hypogonadism: prespecified secondary analyses of a randomized clinical trial. American Journal of Clinical Nutrition 2021;114(5):1590–1599. (RCT in older men with low serum testosterone — adding testosterone to lifestyle therapy produced a large improvement in global cognition, attention, and memory versus lifestyle alone; Cohen’s d = 0.74.)',
        ],
      },
    ],
  },
  bodyComposition: {
    label: 'Physique Composition',
    definition: 'Rate your muscle mass and accumulation of abdominal fat',
    low: {
      anchor: 'Severe Atrophy and Obesity\nWeak with a distended belly',
      detail: '',
    },
    high: {
      anchor: 'Peak Physique™\nAthletic build with toned abs',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Severe Atrophy and Obesity\nWeak with a distended belly',
      'Soft and Fat\nUntoned with a heavy belly',
      'Suboptimal\nModest musculature, soft midsection',
      'Muscular and Lean\nDefined muscle mass with a flat middle',
      'Peak Physique™\nAthletic build with toned abs',
    ]),
    supplementalSections: [
      {
        title: 'Understanding the Difference: Visceral vs. Subcutaneous Fat',
        paragraphs: [
          `Not all body fat is the same. Two distinct types affect your ${VITALITY_WORD_LC} differently:`,
          `**Visceral fat** — deep abdominal fat stored behind the muscle wall, around the internal organs. It firmly projects the belly outward (the classic “beer belly” or “potbelly”) and is the clinically meaningful indicator of male ${VITALITY_WORD_LC}.`,
          '**Subcutaneous fat** — soft, pinchable fat under the skin, distributed across love handles, hips, and thighs. Less metabolically active and less directly linked to testosterone, though excess amounts still contribute to overall metabolic burden.',
          'When rating, focus most on the belly. A waist circumference greater than 40 inches (102 cm) is a clinical warning sign of significant visceral fat.',
        ],
        bullets: [
          '**Actively suppresses testosterone** by converting it to estrogen through the aromatase enzyme.',
          'Drives insulin resistance, inflammation, and metabolic syndrome.',
          'A man with skinny arms and a firm protruding gut shows the classic low-testosterone body composition signature — even if his overall weight looks normal.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Tchernof A, Després JP**. Pathophysiology of human visceral obesity: an update. Physiological Reviews 2013;93(1):359–404. (The comprehensive clinical review of visceral vs. subcutaneous fat metabolism — supports the dual-type framework and the visceral fat → metabolic dysfunction chain.)',
          '**Cohen PG**. Aromatase, adiposity, aging and disease. The hypogonadal-metabolic-atherogenic-disease and aging connection. Medical Hypotheses 2001;56(6):702–708. (The canonical paper for the visceral fat → aromatase → testosterone-to-estrogen conversion mechanism — directly supports the “Actively suppresses testosterone” bullet.)',
          '**Ross R, Neeland IJ, Yamashita S, et al**. Waist circumference as a vital sign in clinical practice: a Consensus Statement from the IAS and ICCR Working Group on Visceral Obesity. Nature Reviews Endocrinology 2020;16(3):177–189. (The international consensus document supporting the 40-inch / 102 cm waist circumference clinical threshold.)',
        ],
      },
    ],
  },
  sleepQuality: {
    label: 'Restorative Sleep',
    definition: 'Rate your sleep quality and daily restoration',
    low: {
      anchor: 'Severe Insomnia and Exhaustion\n<5 hrs, depleted days',
      detail: '',
    },
    high: {
      anchor: 'Peak Restorative Sleep\n7–9 hrs deep sleep, full restoration',
      detail: '',
    },
    selectedDescriptors: expandVitalityBands([
      'Severe Insomnia and Exhaustion\n<5 hrs, depleted days',
      'Insufficient and Interrupted\n5–6 hrs broken sleep, lingering fatigue',
      'Suboptimal\n6–7 hrs light sleep, groggy mornings',
      'Restful and Refreshing\n7–8 hrs sound sleep, refreshed mornings',
      'Peak Restorative Sleep\n7–9 hrs deep sleep, full restoration',
    ]),
    supplementalSections: [
      {
        title: `Restorative Sleep and Male ${VITALITY_WORD}`,
        paragraphs: [
          'Sleep and testosterone are deeply linked — and the relationship runs in both directions.',
          '**Sleep builds testosterone.** Testosterone is produced during sleep — levels rise after sleep onset and peak during the first REM cycle. Just one week of 5-hour sleep drops daytime testosterone by 10–15% in healthy young men, equivalent to aging 10–15 years (Leproult & Van Cauter, JAMA 2011).',
          'Two components define restorative sleep: **deep sleep** (slow-wave / Stage 3), which drives muscle repair and growth hormone secretion and concentrates in the first half of the night; and **REM sleep**, which drives testosterone production and cognitive recovery and concentrates in the second half. Eight hours of broken sleep ≠ eight hours of restorative sleep.',
          '**And low testosterone (low T) is linked to worse sleep.** The reverse association is also documented: men with low serum testosterone tend to have lighter, more fragmented, less restful sleep. In a large study of older men using objective sleep monitoring, low testosterone was associated with poorer sleep quality and less deep sleep — which can feed a self-reinforcing cycle, since poor sleep further depresses testosterone. For many men with a blood-confirmed T deficiency, restoring testosterone to a healthy range is associated with improved sleep alongside better energy and mood — one reason better sleep is a frequently reported benefit of treatment.',
          '**An important safety warning.** Testosterone is not a sleep aid, and more is not better. In men with untreated **obstructive sleep apnea (OSA)** — a common condition marked by loud snoring and breathing pauses during sleep — testosterone, especially at higher doses, can worsen the apnea. Any man with untreated or suspected OSA who is considering testosterone replacement should first consult a sleep medicine physician or another qualified healthcare provider, so that OSA is evaluated and managed before or alongside treatment. Loud snoring, witnessed pauses in breathing, or sleep that doesn’t improve with treatment all warrant evaluation for sleep apnea.',
          'When rating this component, weight both how long and how restored you feel — and treat persistent sleep problems as a sign worth investigating, not just a number.',
        ],
      },
      {
        title: 'Citations and References',
        citations: [
          '**Leproult R, Van Cauter E**. Effect of 1 week of sleep restriction on testosterone levels in young healthy men. JAMA 2011;305(21):2173–2174. (Experimental study establishing the causal direction — sleep restriction directly lowered daytime testosterone by 10–15%, equivalent to aging 10–15 years.)',
          '**Barrett-Connor E, Dam TT, Stone K, et al**. The association of testosterone levels with overall sleep quality, sleep architecture, and sleep-disordered breathing. Journal of Clinical Endocrinology & Metabolism 2008;93(7):2602–2609. (Study of 1,300+ older men with objective polysomnography — low testosterone was associated with poorer sleep quality and less deep sleep, supporting the low-T/poor-sleep direction; also documents the link between testosterone and sleep-disordered breathing behind the OSA warning.)',
          '**Van Cauter E, Leproult R, Plat L**. Age-related changes in slow wave sleep and REM sleep and relationship with growth hormone and cortisol levels in healthy men. JAMA 2000;284(7):861–868. (The foundational paper on slow-wave and REM sleep architecture — supports the deep-sleep / muscle repair / growth hormone mechanism.)',
        ],
      },
    ],
  },
};

export const doseMoodSliderCopy: EditableSliderCopy = {
  selectedDescriptors: [
    'Very low / irritable',
    'Low / frustrated',
    'Neutral / okay',
    'Good / content',
    'Great / energized',
  ],
  scoreOffset: 1,
};

export const optionalTrackingSliderCopy = {
  sleepHours: {
    selectedDescriptors: [
      'Barely slept at all.',
      'Very short night.',
      'Short on sleep.',
      'Some sleep, still behind.',
      'Average sleep quantity.',
      'Decent sleep duration.',
      'Solid amount of sleep.',
      'Well-rested with a full night.',
      'Very well-rested.',
      'Long, fully restorative night.',
    ],
    scoreOffset: 1,
  },
  stressLevel: {
    selectedDescriptors: [
      'Very calm and steady.',
      'Low stress.',
      'A little pressure, manageable.',
      'Mildly stressed.',
      'Moderate stress.',
      'Noticeably stressed.',
      'High stress.',
      'Very high stress.',
      'Near max stress.',
      'Completely maxed out.',
    ],
    scoreOffset: 1,
  },
} as const;

export const vitalityTrackingPreferenceOptions: {
  key: VitalityTrackingToggleKey;
  label: string;
}[] = [
  { key: 'includeTestosterone', label: 'Testosterone' },
  { key: 'includeExercise', label: 'Exercise' },
  { key: 'includeSleep', label: 'Sleep' },
  { key: 'includeStress', label: 'Stress' },
  { key: 'includeWeight', label: 'Weight' },
];

export const exerciseIntensityOptions = ['Low', 'Moderate', 'High'] as const;
