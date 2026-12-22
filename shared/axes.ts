export const AXIS_KEYS = [
  "confidence",
  "thinking",
  "kindness",
  "communication",
  "credibility",
  "responsibility",
  "cooperation",
  "leadership",
  "listening",
  "presence",
] as const;

export type AxisKey = (typeof AXIS_KEYS)[number];

export interface AxisDef {
  key: AxisKey;
  ar: string;
  en: string;
  hintAr: string;
  hintEn: string;
}

export const AXES: AxisDef[] = [
  { key: "confidence", ar: "الثقة بالنفس", en: "Self-confidence", hintAr: "مدى ثقة الشخص بنفسه وبقدراته", hintEn: "How sure the person seems in themselves" },
  { key: "thinking", ar: "الذكاء وطريقة التفكير", en: "Intelligence & thinking", hintAr: "عمق التفكير ووضوح التحليل", hintEn: "Depth and clarity of thought" },
  { key: "kindness", ar: "اللطف والتعامل", en: "Kindness", hintAr: "اللطف في التعامل مع الآخرين", hintEn: "Warmth in dealing with others" },
  { key: "communication", ar: "مهارات التواصل", en: "Communication", hintAr: "القدرة على التعبير وإيصال الفكرة", hintEn: "Ability to express and connect" },
  { key: "credibility", ar: "المصداقية", en: "Credibility", hintAr: "الالتزام بالصدق والوفاء بالوعد", hintEn: "Honesty and keeping promises" },
  { key: "responsibility", ar: "تحمّل المسؤولية", en: "Responsibility", hintAr: "الاعتماد عليه عند الشدة", hintEn: "Dependability when it matters" },
  { key: "cooperation", ar: "التعاون", en: "Cooperation", hintAr: "العمل بروح الفريق ومساعدة الآخرين", hintEn: "Team spirit and helping others" },
  { key: "leadership", ar: "القيادة", en: "Leadership", hintAr: "الحضور القيادي والمبادرة", hintEn: "Taking initiative and guiding" },
  { key: "listening", ar: "الاستماع للآخرين", en: "Listening", hintAr: "الاهتمام الحقيقي بما يقوله الآخرون", hintEn: "Genuine attention to others" },
  { key: "presence", ar: "الحضور الشخصي", en: "Personal presence", hintAr: "الأثر الذي يتركه حضوره في المكان", hintEn: "The impression their presence leaves" },
];

export function isAxisKey(v: string): v is AxisKey {
  return (AXIS_KEYS as readonly string[]).includes(v);
}

export type ScoreMap = Partial<Record<AxisKey, number>>;

export function validateScoreMap(input: unknown): input is Record<AxisKey, number> {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return AXIS_KEYS.every((k) => {
    const v = obj[k];
    return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
  });
}
