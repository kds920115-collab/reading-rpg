// 한글 조사를 앞 낱말의 끝소리에 맞게 고릅니다.
// 문구 틀에서 "{name}{이/가} 나타났다!" 처럼 쓰면 {name}에 들어간 낱말을 보고 조사를 정합니다.
// 한글은 받침으로, 숫자는 읽는 소리로, 영문은 철자로 짐작한 소리로 판단합니다.

// 숫자로 끝나는 낱말은 읽는 소리로 판단합니다. (0 영·십, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구)
const DIGIT_SOUND = ["other", "rieul", "none", "other", "none", "none", "other", "rieul", "rieul", "none"];

// 알파벳을 한 글자씩 읽을 때(DNA, TV)의 끝소리. L 엘, R 알 은 ㄹ 받침, M 엠, N 엔 은 그 밖의 받침, 나머지는 받침이 없습니다.
const LETTER_SOUND = { l: "rieul", r: "rieul", m: "other", n: "other" };

// 아래의 철자 규칙만으로는 어긋나는 영문 낱말. 우리말로 흔히 옮겨 적는 소리를 따릅니다.
const WORD_SOUND = {
  // 받침으로 적는 말: 굿, 갓, 백, 빅, 풋, 그룹, 줄리엣, 타입, 유럽
  good: "other", god: "other", bag: "other", big: "other", foot: "other", group: "other", juliet: "other", type: "other", europe: "other",
  // '으'를 붙여 적는 말: 히트, 세트, 네트, 매트, 배트, 키트, 비트, 제트, 너트, 도트, 니트, 체크, 허브, 서브
  hit: "none", set: "none", net: "none", mat: "none", bat: "none", kit: "none", bit: "none", jet: "none", nut: "none", dot: "none", knit: "none",
  visit: "none", orbit: "none", exit: "none", check: "none", hub: "none", sub: "none",
  // 모음으로 끝나는 말: 미, 애니메, 오케이
  me: "none", anime: "none", ok: "none",
};

// [받침이 있을 때, 받침이 없을 때, 판단할 수 없을 때]
const PARTICLES = {
  "이/가": ["이", "가", "이(가)"],
  "을/를": ["을", "를", "을(를)"],
  "은/는": ["은", "는", "은(는)"],
  "과/와": ["과", "와", "와(과)"],
  "으로/로": ["으로", "로", "(으)로"],
};

/** 악센트 부호를 뗀 글자(é → e) */
const plain = (ch) => ch.normalize("NFD").charAt(0);
const isLatin = (ch) => /^[A-Za-z]$/.test(plain(ch));

/** 소문자 영문 낱말을 우리말로 옮겨 적었을 때의 끝소리를 철자로 짐작합니다. */
function wordSound(word) {
  if (Object.hasOwn(WORD_SOUND, word)) return WORD_SOUND[word];
  if (word.length === 1) return LETTER_SOUND[word] || "none";
  if (/ng$/.test(word)) return "other"; // king 킹
  if (/le?$/.test(word)) return "rieul"; // novel 노블, apple 애플, smile 스마일
  if (/(m|me|mb|mn)$/.test(word)) return "other"; // farm 팜, time 타임, bomb 밤, autumn 오텀
  if (/ne?$/.test(word)) return "other"; // garden 가든, dune 듄
  if (/(ck|ook|eep|out)$/.test(word)) return "other"; // black 블랙, book 북, sleep 슬립, layout 레이아웃
  if (/[ptkcb]$/.test(word)) {
    // 짧은 모음 하나 뒤의 p, t, k, c, b 는 받침으로 적고(top 톱, cat 캣, music 뮤직, web 웹),
    // 자음이나 긴 모음 뒤에서는 '으'를 붙여 적습니다(art 아트, desk 데스크, week 위크).
    return /(^|[^aeiou])[aeiou]$/.test(word.slice(0, -1)) ? "other" : "none";
  }
  // 그 밖에는 모음으로 끝나거나(story 스토리, show 쇼, star 스타) '으·이'가 붙습니다(bus 버스, food 푸드, life 라이프, fish 피시).
  return "none";
}

/** 영문 낱말 하나의 끝소리 */
function latinSound(run) {
  const letters = Array.from(run, plain).join("");
  // 대문자로 끝나는 말은 알파벳을 한 글자씩 읽는 말(DNA, TV, ChatGPT)인지 봅니다.
  // 전부 대문자인 낱말은 세 글자까지이거나 모음 글자가 없을 때만 그렇게 읽고, 그 밖에는(DUNE, COSMOS) 낱말로 읽습니다.
  const caps = /[A-Z]+$/.exec(letters)?.[0] || "";
  const spelled = caps.length === letters.length ? caps.length <= 3 || !/[AEIOU]/.test(caps) : caps.length >= 2;
  if (caps && spelled) return LETTER_SOUND[caps.at(-1).toLowerCase()] || "none";
  return wordSound(letters.toLowerCase());
}

/**
 * 낱말의 끝소리.
 * "none" 받침 없음 · "rieul" ㄹ 받침 · "other" 그 밖의 받침 · "unknown" 판단할 수 없음(한자 등)
 */
export function finalSound(word) {
  const chars = Array.from(String(word ?? "").normalize("NFC"));
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    const code = ch.codePointAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      if (jong === 0) return "none";
      return jong === 8 ? "rieul" : "other";
    }
    if (ch >= "0" && ch <= "9") return DIGIT_SOUND[Number(ch)];
    if (isLatin(ch)) {
      // 끝에 이어진 영문 낱말을 통째로 꺼내 판단합니다.
      let start = i;
      while (start > 0 && isLatin(chars[start - 1])) start -= 1;
      return latinSound(chars.slice(start, i + 1).join(""));
    }
    if (/[\s\p{P}\p{S}]/u.test(ch)) continue; // 공백, 괄호(『 』 포함), 문장부호는 건너뛰고 그 앞 글자를 봅니다.
    if ((code >= 0x3041 && code <= 0x3096) || (code >= 0x30a1 && code <= 0x30fc)) return ch === "ん" || ch === "ン" ? "other" : "none"; // 일본어 가나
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

/**
 * fill("{name}{이/가} 나타났다!", { name: "몬스터 2" }) → "몬스터 2가 나타났다!"
 * @param sounds 화면에 넣는 글자와 소리를 따질 글자가 다를 때 씁니다.
 *               { title: "긴 제목 전체" } 를 주면, 줄여서 보여 준 {title} 뒤의 조사를 제목 전체의 끝소리로 정합니다.
 */
export function fill(template, values = {}, sounds = {}) {
  let last = "";
  return String(template).replace(/\{([^{}]+)\}/g, (whole, key) => {
    if (Object.hasOwn(PARTICLES, key)) return pickParticle(last, key);
    if (Object.hasOwn(values, key)) {
      last = String(Object.hasOwn(sounds, key) ? sounds[key] : values[key]);
      return String(values[key]);
    }
    return whole;
  });
}
