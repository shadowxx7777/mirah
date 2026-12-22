import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { siteSettings } from "../db/schema";

export interface AppSettings {
  freeSurveyLimit: number;
  freeWindowDays: number;
  minRespondents: number;
  premiumPriceSyp: number;
  premiumGrantSurveys: number;
  shamcashInstructions: string;
  shamcashAccountCode: string;
  supportEmail: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  freeSurveyLimit: 10,
  freeWindowDays: 15,
  minRespondents: 5,
  premiumPriceSyp: 100,
  premiumGrantSurveys: 10,
  shamcashInstructions:
    "حوّل المبلغ عبر شام كاش إلى الكود الموضّح، ثم الصق مرجع عملية الدفع في الأسفل وأرسل الطلب.\nTransfer the amount via Sham Cash to the code shown, then paste the payment reference below and submit your request.",
  shamcashAccountCode: "d2334d6267fd074643f49e5660ad5f6a",
  supportEmail: "",
};

const KEYS: (keyof AppSettings)[] = [
  "freeSurveyLimit",
  "freeWindowDays",
  "minRespondents",
  "premiumPriceSyp",
  "premiumGrantSurveys",
  "shamcashInstructions",
  "shamcashAccountCode",
  "supportEmail",
];

export async function getSettings(db: Db): Promise<AppSettings> {
  const rows = await db.select().from(siteSettings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const key of KEYS) {
    const raw = map.get(key);
    if (raw === undefined) continue;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed === typeof DEFAULT_SETTINGS[key]) {
        (out as unknown as Record<string, unknown>)[key] = parsed;
      }
    } catch {
      /* keep default */
    }
  }
  return out;
}

export async function setSettings(db: Db, patch: Partial<AppSettings>): Promise<AppSettings> {
  for (const key of KEYS) {
    if (patch[key] === undefined) continue;
    const value = JSON.stringify(patch[key]);
    await db
      .insert(siteSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
  }
  return getSettings(db);
}

export async function getPublicSettings(db: Db) {
  const s = await getSettings(db);
  return {
    freeSurveyLimit: s.freeSurveyLimit,
    freeWindowDays: s.freeWindowDays,
    premiumPriceSyp: s.premiumPriceSyp,
    premiumGrantSurveys: s.premiumGrantSurveys,
    shamcashInstructions: s.shamcashInstructions,
    shamcashAccountCode: s.shamcashAccountCode,
    supportEmail: s.supportEmail,
  };
}
