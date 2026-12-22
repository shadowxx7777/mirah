// Basic AR/EN profanity screen. Hits are HELD for admin review — never shown to the owner automatically.
// This is a first line of defence, not a complete moderation system.
const WORDS = [
  // English
  "fuck", "shit", "bitch", "asshole", "bastard", "idiot", "stupid", "hate you", "kill yourself",
  "nigger", "faggot", "porn", "sex",
  // Arabic (common insults / threats)
  "غبي", "أحمق", "احمق", "حقير", "تافه", "لعنة", "كلب", "حيوان", "خنزير", "قذر", "مقرف",
  "أكرهك", "اكرهك", "اقتلك", "سأقتلك", "انتحر", "زبالة", "وسخ", "سافل", "منحط", "تفو",
];

export function containsProfanity(text: string): boolean {
  const lower = ` ${text.toLowerCase()} `;
  return WORDS.some((w) => lower.includes(w.toLowerCase()));
}
