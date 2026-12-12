// 대화창에 나오는 문구입니다. 자유롭게 고치거나 늘려도 됩니다.
//
// {name} 같은 칸에는 값이 들어갑니다.
// 바로 뒤에 {이/가} {을/를} {은/는} {과/와} {으로/로} 를 쓰면
// 앞 낱말의 받침에 맞는 조사로 바뀝니다. 예) "{name}{이/가} 나타났다!"

export const MESSAGES = {
  // 상태 문구
  idle: "책을 펴고 [시작]을 눌러 보자.",
  start: "독서를 시작했다!",
  paused: "잠시 책을 덮어 두었다.",
  resumed: "다시 책을 펼쳤다!",
  stopped: "{time} 동안 읽었다. 수고했다!",
  stoppedShort: "책을 덮었다.",

  // 독서 중 번갈아 나오는 문구
  reading: [
    "책을 넘기는 소리가 들린다...",
    "지식이 쌓이는 기분이다!",
    "집중력이 높아지고 있다!",
    "주변이 조용해졌다...",
    "문장 하나가 마음에 남았다.",
    "다음 장이 궁금해진다!",
    "시간 가는 줄 모르고 읽고 있다...",
    "어디선가 종이 냄새가 난다.",
    "머릿속에 장면이 그려진다.",
    "한 줄 한 줄 따라가고 있다...",
    "책갈피가 조금씩 뒤로 밀려난다.",
    "창밖은 잊은 지 오래다.",
    "모르는 낱말을 하나 건졌다!",
    "이야기 속으로 한 걸음 더 들어갔다.",
  ],

  // 레벨업
  levelUp: "띠리링! Lv.{level}{으로/로} 올랐다!",
  levelUpMany: "띠리링! Lv.{from}에서 Lv.{to}{으로/로} 올랐다!",

  // 문학 서고: 작품을 발견했을 때. {title} 에 『작품명』이 들어갑니다.
  found: "서재 구석에서 {title}{을/를} 발견했다!",
  shelved: "서고에 꽂아 두었다. (서고 {owned}/{total})",
  again: "{title}{을/를} 한 권 더 소장했다! (총 {count}권)",
  // 등급이 높은 작품을 처음 발견했을 때 덧붙는 한 줄. 비워 두면 나오지 않습니다.
  foundRare: "",
  foundLegend: "전설 등급의 작품이다!",

  // 화면을 꺼 둔 사이 여러 번 발견했을 때
  foundMany: "그동안 책을 {count}번 발견했다!",
  foundShort: "{title}{을/를} 발견했다!",
  againShort: "{title}{을/를} 한 권 더! (총 {count}권)",
  summary: "새로 발견한 작품 {fresh}편, 한 권 더 소장한 작품 {grown}편. 서고를 확인해 보자!",

  // 오래 자리를 비웠을 때
  awayAsk: "{time} 동안 화면이 꺼져 있었다. 그동안 책을 읽고 있었나?",
  awayYes: "읽고 있었다",
  awayNo: "아니다",
  awayKept: "그 시간도 독서로 기록했다.",
  awayDropped: "그 시간은 빼고 독서를 마쳤다.",

  // 안내
  loadFailed: "books.json을 읽지 못했다. ({reason}) 서고 없이 진행한다.",
  noStorage: "이 브라우저에서는 기록을 저장할 수 없다. 창을 닫으면 기록이 사라진다.",
  testOn: "테스트 배속 ×{speed}. 테스트 기록은 따로 저장된다.",
  testOff: "테스트를 끝내고 실제 기록으로 돌아왔다.",
  reset: "기록을 처음으로 되돌렸다.",

  // 기록 백업 ([설정]의 안내 줄에 나옵니다)
  exportShared: "기록을 파일로 건넸다.",
  exportDownloaded: "기록을 파일로 내려받았다. 파일이 보이지 않으면 [텍스트 복사]를 쓰자.",
  exportUnavailable: "여기서는 파일로 저장할 수 없다. [텍스트 복사]를 쓰자.",
  exportCopied: "기록을 복사했다. 메모 앱 같은 곳에 붙여 넣어 두자.",
  exportCopyFailed: "복사하지 못했다. 아래 칸의 텍스트를 직접 복사하자.",
  exportedOn: "마지막으로 내보낸 날 {date}",
  importFound: "Lv.{level}, 누적 {time}, 서고 {count}편의 기록이다. 지금 기록을 이것으로 바꿀까?",
  importCancelled: "불러오기를 그만두었다.",
  imported: "기록을 불러왔다!",
  backupNeedsReal: "테스트 배속을 끄면 기록을 내보내고 불러올 수 있다.",

  // 오프라인 준비 ([설정]의 맨 아래 안내)
  offlineReady: "인터넷 없이도 열 수 있게 앱 파일을 기기에 저장해 두었다.",

  // 창밖 날씨([설정]의 날씨 칸). {time} 은 불러온 시각, {min} 은 다시 불러오는 간격, {fallback} 은 기본 날씨(맑음)
  weatherLive: "{time}에 불러온 지금 날씨다. {min}분마다 새로 불러온다.",
  weatherSaved: "{time}에 불러온 날씨다. {min}분마다 새로 불러온다.",
  weatherLoading: "날씨를 불러오는 중이다.",
  weatherDenied: "위치 권한이 없어 {fallback}{으로/로} 보여 준다. 아이폰 설정에서 위치를 허용한 뒤 [다시 확인]을 누르면 된다.",
  weatherNoLocation: "위치를 찾지 못해 {fallback}{으로/로} 보여 준다.",
  weatherOffline: "인터넷에 이어져 있지 않아 {fallback}{으로/로} 보여 준다.",
  weatherFailed: "날씨를 불러오지 못해 {fallback}{으로/로} 보여 준다.",
  weatherManual: "고른 날씨를 보여 준다. 위치와 날씨는 묻지 않는다.",
  offlinePreparing: "인터넷 없이도 열 수 있게 준비하는 중이다.",
  offlineUnsupported: "이 화면에서는 오프라인 저장을 쓸 수 없다. 호스팅한 주소로 열면 동작한다.",
};
