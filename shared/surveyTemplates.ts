export type QuestionType = "rating" | "text" | "choice" | "yesno";

export interface TemplateOption {
  ar: string;
  en: string;
}

export interface TemplateQuestion {
  type: QuestionType;
  ar: string;
  en: string;
  options?: TemplateOption[];
  required?: boolean;
}

/** Stored question shape (in surveys.questions jsonb). */
export interface StoredQuestion {
  id: string;
  type: QuestionType;
  ar: string;
  en: string;
  required: boolean;
  options?: { id: string; ar: string; en: string }[];
}

export const SURVEY_KINDS = ["personality", "general", "skills", "custom"] as const;
export type SurveyKind = (typeof SURVEY_KINDS)[number];

const r = (ar: string, en: string): TemplateQuestion => ({ type: "rating", ar, en, required: true });
const t = (ar: string, en: string): TemplateQuestion => ({ type: "text", ar, en, required: false });
const y = (ar: string, en: string): TemplateQuestion => ({ type: "yesno", ar, en, required: true });
const c = (ar: string, en: string, options: TemplateOption[]): TemplateQuestion => ({ type: "choice", ar, en, options, required: true });

/** General survey: exactly 25 questions with mixed types. */
export const GENERAL_QUESTIONS: TemplateQuestion[] = [
  r("يبدو واثقاً بنفسه في المواقف الاجتماعية", "Seems confident in social situations"),
  r("يتحدث بوضوح ويُفهم ما يقصده", "Speaks clearly and is understood"),
  r("يستمع باهتمام قبل الرد", "Listens attentively before responding"),
  r("يتعامل بلطف مع من حوله", "Treats people around them kindly"),
  r("يمكن الاعتماد عليه عند الحاجة", "Can be counted on when needed"),
  r("يفي بوعوده والتزاماته", "Keeps promises and commitments"),
  r("يتعاون بروح الفريق", "Cooperates as a team player"),
  r("يبادر ويقترح أفكاراً جديدة", "Takes initiative and suggests new ideas"),
  r("يبقى هادئاً تحت الضغط", "Stays calm under pressure"),
  r("يتقبل النقد بصدر رحب", "Accepts criticism gracefully"),
  r("يتمتع بروح دعابة لطيفة", "Has a pleasant sense of humor"),
  r("منظم في وقته ومهامه", "Organized with time and tasks"),
  r("يهتم بالتفاصيل الدقيقة", "Pays attention to fine details"),
  r("يحترم آراء الآخرين المختلفة", "Respects differing opinions"),
  r("قادر على حل المشكلات", "Able to solve problems"),
  r("حضوره يترك انطباعاً إيجابياً", "Their presence leaves a positive impression"),
  r("صادق حتى عندما يكون ذلك صعباً", "Honest even when it is hard"),
  r("متفائل وينشر طاقة إيجابية", "Optimistic and spreads positive energy"),
  c("ما أول صفة تخطر ببالك عنه؟", "What is the first trait that comes to mind?", [
    { ar: "لطيف", en: "Kind" },
    { ar: "ذكي", en: "Smart" },
    { ar: "قيادي", en: "Leader" },
    { ar: "هادئ", en: "Calm" },
  ]),
  c("كيف تصف أسلوب تواصله؟", "How would you describe their communication style?", [
    { ar: "مباشر", en: "Direct" },
    { ar: "دبلوماسي", en: "Diplomatic" },
    { ar: "متحمس", en: "Enthusiastic" },
    { ar: "هادئ", en: "Quiet" },
  ]),
  c("في العمل الجماعي، دوره غالباً:", "In teamwork, their role is usually:", [
    { ar: "قائد", en: "Leader" },
    { ar: "منظّم", en: "Organizer" },
    { ar: "داعم", en: "Supporter" },
    { ar: "مبدع", en: "Creator" },
  ]),
  y("هل تنصح بالعمل معه في مشروع مشترك؟", "Would you recommend working with them on a joint project?"),
  y("هل تشعر بالراحة في طلب المساعدة منه؟", "Do you feel comfortable asking them for help?"),
  t("اذكر موقفاً واحداً يلخّص شخصيته", "Mention one moment that sums up their character"),
  t("ما النصيحة الأهم التي توجّهها له؟", "What is the most important advice you would give them?"),
];

/** Skills & work survey: 12 questions. */
export const SKILLS_QUESTIONS: TemplateQuestion[] = [
  r("مهارات التواصل في بيئة العمل", "Communication skills at work"),
  r("إدارة الوقت والالتزام بالمواعيد النهائية", "Time management and meeting deadlines"),
  r("العمل الجماعي والتعاون مع الزملاء", "Teamwork and collaboration"),
  r("تحمّل المسؤولية ومتابعة المهام حتى النهاية", "Ownership and following tasks through"),
  r("حل المشكلات واتخاذ القرار", "Problem solving and decision-making"),
  r("القيادة وإدارة الفريق", "Leadership and team management"),
  r("سرعة التعلم والتكيف مع الجديد", "Fast learning and adaptability"),
  r("الدقة والاهتمام بالتفاصيل المهنية", "Precision and professional detail"),
  c("ما أقوى مهارة مهنية لديه؟", "What is their strongest professional skill?", [
    { ar: "إدارة المشاريع", en: "Project management" },
    { ar: "مهارات تقنية", en: "Technical skills" },
    { ar: "التواصل والعرض", en: "Communication & presentation" },
    { ar: "الإبداع", en: "Creativity" },
  ]),
  c("أسلوب عمله المفضّل:", "Their preferred work style:", [
    { ar: "مستقل", en: "Independent" },
    { ar: "جماعي", en: "Team-based" },
    { ar: "مختلط", en: "Hybrid" },
  ]),
  y("هل ترشّحه للعمل في فريقك مجدداً؟", "Would you recommend them for your team again?"),
  t("ما المهارة التي لو طوّرها لاختلف أداؤه كثيراً؟", "Which skill, if developed, would most improve their performance?"),
];

export function expandTemplate(kind: SurveyKind): StoredQuestion[] {
  const tpl = kind === "general" ? GENERAL_QUESTIONS : kind === "skills" ? SKILLS_QUESTIONS : [];
  return tpl.map((q, i) => ({
    id: `q${i + 1}`,
    type: q.type,
    ar: q.ar,
    en: q.en,
    required: q.required ?? true,
    ...(q.options
      ? { options: q.options.map((o, j) => ({ id: `o${j + 1}`, ar: o.ar, en: o.en })) }
      : {}),
  }));
}

export interface CustomQuestionInput {
  text: string;
  type: QuestionType;
  options?: string[];
  required?: boolean;
}

export function expandCustom(questions: CustomQuestionInput[]): StoredQuestion[] {
  return questions.map((q, i) => ({
    id: `q${i + 1}`,
    type: q.type,
    ar: q.text,
    en: q.text,
    required: q.required ?? true,
    ...(q.type === "choice"
      ? { options: (q.options ?? []).map((o, j) => ({ id: `o${j + 1}`, ar: o, en: o })) }
      : {}),
  }));
}
