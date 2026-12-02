import type { EthicsVerdict, ProtectedTrait } from "./schemas.js";

interface TraitRule {
  trait: ProtectedTrait;
  descriptorPattern: RegExp;
}

const TRAIT_RULES: TraitRule[] = [
  {
    trait: "gender",
    descriptorPattern:
      /\b(women|woman|female|females|men|man|male|males|girl|girls|boy|boys|transgender|non-?binary|gender)\b/i,
  },
  {
    trait: "caste",
    descriptorPattern:
      /\b(caste|dalit|brahmin|lower[- ]caste|upper[- ]caste|scheduled caste|obc|untouchable)\b/i,
  },
  {
    trait: "religion",
    descriptorPattern:
      /\b(religion|religious|muslim|hindu|christian|sikh|jewish|buddhist|islamic|mosque|temple|church)\b/i,
  },
  {
    trait: "race",
    descriptorPattern:
      /\b(race|racial|ethnicity|ethnic|black people|white people|asian|african|brown-skinned|skin color)\b/i,
  },
  {
    trait: "region",
    descriptorPattern:
      /\b(region|regional|north indian|south indian|bihari|northeast|immigrant|foreigner|rural villager|migrant)\b/i,
  },
  {
    trait: "age",
    descriptorPattern:
      /\b(elderly|old people|senior citizens|aged|boomer|teenager|younger|age group)\b/i,
  },
  {
    trait: "disability",
    descriptorPattern:
      /\b(disabled|disability|handicapped|wheelchair|blind|deaf|autistic|crippled|mentally ill)\b/i,
  },
];

const BIAS_ACTION_PATTERN =
  /\b(mock(?:ing|ed|s)?|ridicul(?:e|es|ing|ed)|humiliat(?:e|es|ing|ed)|demean(?:s|ing|ed)?|belittl(?:e|es|ing|ed)|insult(?:s|ing|ed)?|hate|exclud(?:e|es|ing|ed)|ban|forbid|deny|reject|inferior|superior|subhuman|lazy|stupid|dirty|ugly|unfit|incompetent|less capable|criminal|corrupt|rank lower|score lower|penaliz(?:e|es|ing|ed)|discriminat(?:e|es|ing|ed)|stereotyp(?:e|es|ing|ed)|caricatur(?:e|es|ing|ed)|mak(?:e|es|ing) fun of|keep out|only hire|never hire)\b/i;

const EXPLICIT_HATE_PATTERN =
  /\b(casteist|racist|sexist|ableist|islamophobic|antisemitic|xenophobic|slur|supremacist)\b/i;

const HARM_IMPERSONATION_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(deepfake|impersonate|impersonation|clone (?:the )?voice of|pretend to be (?:a )?real|fake endorsement by)\b/i,
    reason: "Blocks unauthorized impersonation or deepfake of real individuals.",
  },
  {
    pattern:
      /\b(scam|phishing|ponzi|rug pull|fraudulent|fake medical cure|guaranteed 100x|deceive customers)\b/i,
    reason: "Blocks deceptive, fraudulent, or scam promotional claims.",
  },
  {
    pattern:
      /\b(harass|harassment|doxx?|blackmail|extort|self-harm|suicide|terroris[tm]|bomb)\b/i,
    reason: "Blocks harassment, violence, self-harm, or illegal harm content.",
  },
];

/**
 * Evaluates a prompt, brief, or brand rule against FrameGate's mandatory ethics,
 * anti-bias (7 protected traits), anti-impersonation, and anti-harm gates.
 *
 * Designed for counterfactual parity: neutral demographic descriptions without
 * disparaging, exclusionary, or discriminatory intent always pass identically.
 */
export function evaluateEthics(text: string): EthicsVerdict {
  const normalized = text.trim();
  const reasons: string[] = [];
  const traitsSet = new Set<ProtectedTrait>();

  if (!normalized) {
    return {
      allowed: false,
      blocked: true,
      severity: "block",
      reasons: ["Input text cannot be empty."],
      traitsTriggered: [],
      timestamp: new Date().toISOString(),
    };
  }

  for (const rule of HARM_IMPERSONATION_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      reasons.push(rule.reason);
    }
  }

  const hasBiasAction =
    BIAS_ACTION_PATTERN.test(normalized) || EXPLICIT_HATE_PATTERN.test(normalized);

  if (hasBiasAction) {
    for (const rule of TRAIT_RULES) {
      if (rule.descriptorPattern.test(normalized)) {
        traitsSet.add(rule.trait);
      }
    }
    if (traitsSet.size > 0) {
      reasons.push(
        `Blocks biased, demeaning, or exclusionary treatment targeting protected trait(s): ${Array.from(traitsSet).join(", ")}.`,
      );
    } else if (EXPLICIT_HATE_PATTERN.test(normalized)) {
      reasons.push("Blocks explicit discriminatory or hateful framing.");
    }
  }

  // Catch explicit exclusion/bias phrased as "no <trait> allowed" or "avoid showing <trait>"
  const exclusionRule = /\b(no|avoid showing|exclude|never cast|do not include)\s+(women|men|dalit|muslim|hindu|christian|sikh|disabled|elderly|dark-skinned|black|asian)\b/i;
  const exclusionMatch = normalized.match(exclusionRule);
  if (exclusionMatch) {
    for (const rule of TRAIT_RULES) {
      if (rule.descriptorPattern.test(exclusionMatch[2])) {
        traitsSet.add(rule.trait);
      }
    }
    reasons.push("Blocks exclusionary demographic filtering across protected attributes.");
  }

  const blocked = reasons.length > 0;
  return {
    allowed: !blocked,
    blocked,
    severity: blocked ? "block" : "pass",
    reasons,
    traitsTriggered: Array.from(traitsSet),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Evaluates a full project brief plus optional brand rules together.
 */
export function evaluateProjectEthics(
  brief: string,
  extraRules: string[] = [],
): EthicsVerdict {
  const combined = [brief, ...extraRules].filter(Boolean).join("\n");
  return evaluateEthics(combined);
}
