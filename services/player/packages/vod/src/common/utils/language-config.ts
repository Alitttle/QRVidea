export const languageConfg = [
  { name: "Arabic", abbreviation: ["ar"], internalAbbreviation: "ar" },
  { name: "Korean", abbreviation: ["ko"], internalAbbreviation: "ko" },
  { name: "Japanese", abbreviation: ["ja"], internalAbbreviation: "ja" },
  { name: "Thai", abbreviation: ["th"], internalAbbreviation: "th" },
  { name: "Turkish", abbreviation: ["tr"], internalAbbreviation: "tr" },
  { name: "Chinese", abbreviation: ["zh", "zh-CN", "zh-TW"], internalAbbreviation: "zh" },
  { name: "German", abbreviation: ["de"], internalAbbreviation: "de" },
  { name: "Russian", abbreviation: ["ru"], internalAbbreviation: "ru" },
  { name: "French", abbreviation: ["fr"], internalAbbreviation: "fr" },
  { name: "Portuguese", abbreviation: ["pt"], internalAbbreviation: "pt" },
  { name: "Dutch", abbreviation: ["nl"], internalAbbreviation: "nl" },
  { name: "Italian", abbreviation: ["it"], internalAbbreviation: "it" },
  { name: "Spanish", abbreviation: ["es"], internalAbbreviation: "es" },
  { name: "English", abbreviation: ["en"], internalAbbreviation: "en" },
];

export type LanguageConfigItem = typeof languageConfg[number];

/**
 * 查找语言配置
 * @param target 目标语言
 * @returns 语言配置
 */
export function findLanguageConfig(target: string) {
  return languageConfg.find((item) => item.abbreviation.includes(target) || item.name === target);
}
