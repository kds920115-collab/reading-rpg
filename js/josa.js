// 한글 조사를 앞 낱말의 받침에 맞게 고릅니다.
// 문구 틀에서 "{name}{이/가} 나타났다!" 처럼 쓰면 {name}에 들어간 낱말을 보고 조사를 정합니다.

// 숫자로 끝나는 낱말은 읽는 소리로 판단합니다. (0 영·십, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구)
const DIGIT_SOUND = ["other", "rieul", "none", "other", "none", "none", "other", "rieul", "rieul", "none"];

// [받침이 있을 때, 받침이 없을 때, 판단할 수 없을 때]
const PARTICLES = {
  "이/가": ["이", "가", "이(가)"],
  "을/를": ["을", "를", "을(를)"],
  "은/는": ["은", "는", "은(는)"],
  "과/와": ["과", "와", "와(과)"],
  "으로/로": ["으로", "로", "(으)로"],
};

/**
 * 낱말의 끝소리.
 * "none" 받침 없음 · "rieul" ㄹ 받침 · "other" 그 밖의 받침 · "unknown" 판단할 수 없음(영문 등)
 */
export function finalSound(word) {
  const chars = Array.from(String(word ?? ""));
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    const code = ch.codePointAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      if (jong === 0) return "none";
      return jong === 8 ? "rieul" : "other";
    }
    if (ch >= "0" && ch <= "9") return DIGIT_SOUND[Number(ch)];
    if (/[\s\p{P}\p{S}]/u.test(ch)) continue; // 공백, 괄호, 문장부호는 건너뛰고 그 앞 글자를 봅니다.
    return "unknown";
  }
  return "unknown";
}

/** pickParticle("몬스터 2", "이/가") → "가" */
export function pickParticle(word, pair) {
  const forms = PARTICLES[pair];
  if (!forms) return pair;
  const sound = finalSound(word);
  if (sound === "unknown") return forms[2];
  if (pair === "으로/로") return sound === "other" ? forms[0] : forms[1]; // ㄹ 받침 뒤에는 "로"
  return sound === "none" ? forms[1] : forms[0];
}

/** fill("{name}{이/가} 나타났다!", { name: "몬스터 2" }) → "몬스터 2가 나타났다!" */
export function fill(template, values = {}) {
  let last = "";
  return String(template).replace(/\{([^{}]+)\}/g, (whole, key) => {
    if (Object.hasOwn(PARTICLES, key)) return pickParticle(last, key);
    if (Object.hasOwn(values, key)) {
      last = String(values[key]);
      return last;
    }
    return whole;
  });
}
