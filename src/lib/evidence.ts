/**
 * The sources behind every tolerance and suggestion in Datum.
 * Claims are paraphrased conservatively; follow the link for the full paper or guideline.
 */
export interface Evidence {
  short: string;
  title: string;
  source: string;
  url: string;
  claim: string;
}


export const EVIDENCE = {
  aasm2015: {
    short: "AASM/SRS 2015",
    title: "Recommended amount of sleep for a healthy adult: a joint consensus statement",
    source: "Watson NF et al. Sleep 2015;38(6):843–844",
    url: "https://doi.org/10.5665/sleep.4716",
    claim: "Adults should sleep 7 or more hours a night on a regular basis.",
  },
  windred2024: {
    short: "Windred 2024",
    title: "Sleep regularity is a stronger predictor of mortality risk than sleep duration",
    source: "Windred DP et al. Sleep 2024;47(1):zsad253 (UK Biobank)",
    url: "https://doi.org/10.1093/sleep/zsad253",
    claim: "People with the most regular sleep had 20–48% lower mortality risk; regularity predicted risk better than duration.",
  },
  tasali2022: {
    short: "Tasali 2022",
    title: "Effect of sleep extension on objectively assessed energy intake among adults with overweight",
    source: "Tasali E et al. JAMA Intern Med 2022;182(4):365–374",
    url: "https://pubmed.ncbi.nlm.nih.gov/35129580/",
    claim: "Sleeping about 1.2 h more per night cut energy intake by roughly 270 kcal a day over two weeks.",
  },
  pilcher1996: {
    short: "Pilcher & Huffcutt 1996",
    title: "Effects of sleep deprivation on performance: a meta-analysis",
    source: "Pilcher JJ, Huffcutt AI. Sleep 1996;19(4):318–326",
    url: "https://doi.org/10.1093/sleep/19.4.318",
    claim: "Sleep loss hits mood harder than it hits thinking or motor performance.",
  },
  rasch2013: {
    short: "Rasch & Born 2013",
    title: "About sleep's role in memory",
    source: "Rasch B, Born J. Physiol Rev 2013;93(2):681–766",
    url: "https://doi.org/10.1152/physrev.00032.2012",
    claim: "Sleep after learning actively consolidates new memories.",
  },
  akerstedt2006: {
    short: "Åkerstedt 2006",
    title: "Psychosocial stress and impaired sleep",
    source: "Åkerstedt T. Scand J Work Environ Health 2006;32(6):493–501",
    url: "https://doi.org/10.5271/sjweh.1054",
    claim: "Stress and worry at bedtime are among the main causes of poor sleep.",
  },
  who2020: {
    short: "WHO 2020",
    title: "WHO guidelines on physical activity and sedentary behaviour",
    source: "Bull FC et al. Br J Sports Med 2020;54:1451–1462",
    url: "https://doi.org/10.1136/bjsports-2020-102955",
    claim: "Adults: 150–300 min of moderate (or 75–150 min vigorous) activity a week, plus muscle strengthening on 2 or more days.",
  },
  paluch2022: {
    short: "Paluch 2022",
    title: "Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts",
    source: "Paluch AE et al. Lancet Public Health 2022;7(3):e219–e228",
    url: "https://pubmed.ncbi.nlm.nih.gov/35247352/",
    claim: "Risk kept falling with more steps up to about 8,000–10,000 a day under 60, and 6,000–8,000 from 60.",
  },
  noetel2024: {
    short: "Noetel 2024",
    title: "Effect of exercise for depression: systematic review and network meta-analysis",
    source: "Noetel M et al. BMJ 2024;384:e075847",
    url: "https://doi.org/10.1136/bmj-2023-075847",
    claim: "Walking or jogging, yoga and strength training reduced depression, more so when done vigorously.",
  },
  kredlow2015: {
    short: "Kredlow 2015",
    title: "The effects of physical activity on sleep: a meta-analytic review",
    source: "Kredlow MA et al. J Behav Med 2015;38(3):427–449",
    url: "https://doi.org/10.1007/s10865-015-9617-6",
    claim: "Regular exercise improves sleep quality and length, with small to moderate effects.",
  },
  chang2012: {
    short: "Chang 2012",
    title: "The effects of acute exercise on cognitive performance: a meta-analysis",
    source: "Chang YK et al. Brain Res 2012;1453:87–101",
    url: "https://doi.org/10.1016/j.brainres.2012.02.068",
    claim: "A single bout of exercise gives a small boost to thinking performance afterwards.",
  },
  goyal2014: {
    short: "Goyal 2014",
    title: "Meditation programs for psychological stress and well-being",
    source: "Goyal M et al. JAMA Intern Med 2014;174(3):357–368",
    url: "https://doi.org/10.1001/jamainternmed.2013.13018",
    claim: "Mindfulness meditation programmes showed moderate evidence of easing anxiety, depression and pain.",
  },
  shields2016: {
    short: "Shields 2016",
    title: "The effects of acute stress on core executive functions: a meta-analysis and comparison with cortisol",
    source: "Shields GS, Sazma MA, Yonelinas AP. Neurosci Biobehav Rev 2016;68:651–668",
    url: "https://doi.org/10.1016/j.neubiorev.2016.06.038",
    claim: "Acute stress impairs working memory and cognitive flexibility.",
  },
  dunlosky2013: {
    short: "Dunlosky 2013",
    title: "Improving students' learning with effective learning techniques",
    source: "Dunlosky J et al. Psychol Sci Public Interest 2013;14(1):4–58",
    url: "https://doi.org/10.1177/1529100612453266",
    claim: "Practice testing and spaced practice are high-utility techniques; rereading and highlighting are low.",
  },
  biwer2023: {
    short: "Biwer 2023",
    title: "Understanding effort regulation: comparing 'Pomodoro' breaks and self-regulated breaks",
    source: "Biwer F et al. Br J Educ Psychol 2023;93(S2):353–367",
    url: "https://pubmed.ncbi.nlm.nih.gov/36859717/",
    claim: "Planned breaks left students less tired and distracted than self-timed breaks, with similar output in less time.",
  },
  aoa2023: {
    short: "AOA 2023",
    title: "Comprehensive adult eye and vision examination, 2nd edition",
    source: "American Optometric Association evidence-based guideline, 2023",
    url: "https://www.aoa.org/about-the-aoa/press-room/press-releases/updated-clinical-guideline-reinforces-importance-of-annual-eye-exams-comprehensive-eye-care-with-doctors-of-optometry",
    claim: "Adults aged 18–64 should have a comprehensive eye exam every year.",
  },
  aao2020: {
    short: "AAO",
    title: "Tips for easing eye strain from screen time",
    source: "American Academy of Ophthalmology",
    url: "https://www.aao.org/newsroom/news-releases/detail/protect-your-eyes-in-home-office",
    claim: "Every 20 minutes, look at something 20 feet away for 20 seconds; keep screens about an arm's length away.",
  },
  talens2023: {
    short: "Talens-Estarelles 2023",
    title: "The effects of breaks on digital eye strain, dry eye and binocular vision: testing the 20-20-20 rule",
    source: "Talens-Estarelles C et al. Cont Lens Anterior Eye 2023;46(2):101744",
    url: "https://pubmed.ncbi.nlm.nih.gov/35963776/",
    claim: "20-20-20 reminders reduced eye strain and dry-eye symptoms, but the benefit faded a week after the reminders stopped.",
  },
  aha2025: {
    short: "AHA/ACC 2025",
    title: "2025 guideline for the management of high blood pressure in adults",
    source: "American Heart Association / American College of Cardiology, 2025",
    url: "https://www.acc.org/About-ACC/Press-Releases/2025/08/13/20/03/New-high-blood-pressure-guideline-emphasizes-prevention-early-treatment-to-reduce-cvd-risk",
    claim: "Normal < 120/80; elevated 120–129/< 80; stage 1 130–139 or 80–89; stage 2 ≥ 140 or ≥ 90 mm Hg.",
  },
  ahaHeartRate: {
    short: "AHA",
    title: "All about heart rate (pulse)",
    source: "American Heart Association",
    url: "https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse",
    claim: "A normal resting heart rate for adults is 60–100 beats a minute; fitter hearts tend to beat slower.",
  },
  ncep2002: {
    short: "NCEP ATP III",
    title: "Third report of the National Cholesterol Education Program (ATP III)",
    source: "NCEP Expert Panel. Circulation 2002;106(25):3143–3421",
    url: "https://doi.org/10.1161/circ.106.25.3143",
    claim: "LDL < 100 mg/dL optimal, 130–159 borderline high; HDL < 40 low; triglycerides < 150 normal.",
  },
  whoBmi: {
    short: "WHO",
    title: "Body mass index classification",
    source: "World Health Organization",
    url: "https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index",
    claim: "BMI 18.5–24.9 is the normal range, 25–29.9 overweight and 30 or more obesity.",
  },
  who2004: {
    short: "WHO 2004",
    title: "Appropriate body-mass index for Asian populations",
    source: "WHO Expert Consultation. Lancet 2004;363:157–163",
    url: "https://doi.org/10.1016/S0140-6736(03)15268-3",
    claim: "For Asian populations, public-health action points sit at BMI 23 and 27.5.",
  },
  nice2025: {
    short: "NICE NG246",
    title: "Overweight and obesity management: waist-to-height ratio",
    source: "NICE guideline NG246",
    url: "https://www.nice.org.uk/guidance/ng246",
    claim: "Keep your waist to less than half your height: 0.4–0.49 healthy, 0.5–0.59 increased risk, 0.6 or more high risk.",
  },
  ashwell2012: {
    short: "Ashwell 2012",
    title: "Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk",
    source: "Ashwell M, Gunn P, Gibson S. Obes Rev 2012;13(3):275–286",
    url: "https://doi.org/10.1111/j.1467-789X.2011.00952.x",
    claim: "Waist-to-height ratio predicts cardiometabolic risk better than BMI.",
  },
  ada: {
    short: "ADA",
    title: "Diagnosis and classification of diabetes: Standards of Care",
    source: "American Diabetes Association, Diabetes Care (updated yearly)",
    url: "https://diabetesjournals.org/care",
    claim: "Fasting glucose 100–125 mg/dL or HbA1c 5.7–6.4% is the prediabetes range.",
  },
  cdcWeight: {
    short: "CDC",
    title: "Losing weight",
    source: "US Centers for Disease Control and Prevention",
    url: "https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html",
    claim: "Even a modest loss of 5–10% of body weight is likely to improve blood pressure, cholesterol and blood sugar.",
  },
  efsa2010: {
    short: "EFSA 2010",
    title: "Scientific opinion on dietary reference values for water",
    source: "EFSA NDA Panel. EFSA Journal 2010;8(3):1459",
    url: "https://doi.org/10.2903/j.efsa.2010.1459",
    claim: "Adequate total water: 2.0 L a day for women and 2.5 L for men, about 80% of it from drinks.",
  },
  whoDiet: {
    short: "WHO",
    title: "Healthy diet fact sheet",
    source: "World Health Organization",
    url: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet",
    claim: "Eat at least 400 g (five portions) of fruit and vegetables a day.",
  },
  iom2011: {
    short: "IOM 2011",
    title: "Dietary reference intakes for calcium and vitamin D",
    source: "Institute of Medicine (National Academies), 2011",
    url: "https://doi.org/10.17226/13050",
    claim: "A vitamin D level of 20 ng/mL (50 nmol/L) meets the bone-health needs of most people.",
  },
  endo2024: {
    short: "Endocrine Society 2024",
    title: "Vitamin D for the prevention of disease",
    source: "Demay MB et al. J Clin Endocrinol Metab 2024;109(8):1907–1947",
    url: "https://doi.org/10.1210/clinem/dgae290",
    claim: "Advises against routine vitamin D testing in healthy adults under 75 and sets no target level.",
  },
} satisfies Record<string, Evidence>;

export type EvidenceId = keyof typeof EVIDENCE;

export function evidence(id: string): Evidence | undefined {
  return (EVIDENCE as Record<string, Evidence>)[id];
}
