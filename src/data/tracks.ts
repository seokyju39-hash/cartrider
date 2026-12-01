import { TrackConfig, TrackSample, TrackWaypoint } from '../game/types';

export const KART_THUMBNAILS = {
  hero: '/src/assets/images/kart_hero_banner_1795511102912.jpg',
  valley: '/src/assets/images/track_fact_circuit_1795511104041.jpg',
  city: '/src/assets/images/track_privacy_city_1795511104164.jpg',
  castle: '/src/assets/images/track_ai_castle_1795511105057.jpg',
};

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function buildTrackSamples(waypoints: TrackWaypoint[], sampleCount = 280): {
  samples: TrackSample[];
  totalLength: number;
} {
  const n = waypoints.length;
  const raw: { x: number; y: number }[] = [];
  const rawSteps = sampleCount * 3;

  for (let i = 0; i < rawSteps; i++) {
    const u = (i / rawSteps) * n;
    const seg = Math.floor(u);
    const localT = u - seg;
    const p0 = waypoints[(seg - 1 + n) % n];
    const p1 = waypoints[seg % n];
    const p2 = waypoints[(seg + 1) % n];
    const p3 = waypoints[(seg + 2) % n];
    raw.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
    });
  }

  // Compute cumulative arc length and resample uniformly
  const cumDist: number[] = [0];
  let total = 0;
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cumDist.push(total);
  }

  const samples: TrackSample[] = [];
  let rawIdx = 0;
  for (let s = 0; s < sampleCount; s++) {
    const targetDist = (s / sampleCount) * total;
    while (rawIdx < raw.length - 1 && cumDist[rawIdx + 1] < targetDist) {
      rawIdx++;
    }
    const d0 = cumDist[rawIdx];
    const d1 = cumDist[rawIdx + 1];
    const frac = d1 > d0 ? (targetDist - d0) / (d1 - d0) : 0;
    const a = raw[rawIdx];
    const b = raw[(rawIdx + 1) % raw.length];
    samples.push({
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
      dist: targetDist,
      t: s / sampleCount,
    });
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const next = samples[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    samples[i].tx = tx;
    samples[i].ty = ty;
    samples[i].nx = -ty;
    samples[i].ny = tx;
  }

  return { samples, totalLength: total };
}

export function getSamplePointAtT(
  samples: TrackSample[],
  t: number,
  lateralOffset = 0
): { x: number; y: number; tx: number; ty: number; nx: number; ny: number } {
  const normT = ((t % 1) + 1) % 1;
  const idx = Math.floor(normT * samples.length) % samples.length;
  const s = samples[idx];
  return {
    x: s.x + s.nx * lateralOffset,
    y: s.y + s.ny * lateralOffset,
    tx: s.tx,
    ty: s.ty,
    nx: s.nx,
    ny: s.ny,
  };
}

export const TRACKS: TrackConfig[] = [
  {
    id: 1,
    title: '트랙 1 · 팩트체크 서킷',
    subtitle: '가짜뉴스 판별 & 디지털 리터러시',
    difficulty: '입문 · 부드러운 커브',
    theme: 'valley',
    badgeTitle: '팩트체크 레이서',
    badgeDesc: '가짜뉴스와 클릭베이트 함정을 뚫고 팩트체크 서킷을 완주했습니다.',
    thumbnail: KART_THUMBNAILS.valley,
    trackHalfWidth: 108,
    totalLaps: 3,
    quizGateT: 0.52,
    waypoints: [
      { x: 700, y: 320 },
      { x: 1350, y: 320 },
      { x: 1950, y: 340 },
      { x: 2300, y: 560 },
      { x: 2240, y: 940 },
      { x: 1820, y: 1060 },
      { x: 1520, y: 840 },
      { x: 1180, y: 1120 },
      { x: 820, y: 1340 },
      { x: 400, y: 1200 },
      { x: 270, y: 820 },
      { x: 380, y: 440 },
    ],
    boostPads: [
      { id: 'b1-1', t: 0.12, offset: -25 },
      { id: 'b1-2', t: 0.42, offset: 30 },
      { id: 'b1-3', t: 0.72, offset: 0 },
      { id: 'b1-4', t: 0.91, offset: -20 },
    ],
    itemBoxes: [
      { id: 'i1-1', t: 0.2, offset: -50 },
      { id: 'i1-2', t: 0.2, offset: 0 },
      { id: 'i1-3', t: 0.2, offset: 50 },
      { id: 'i1-4', t: 0.63, offset: -45 },
      { id: 'i1-5', t: 0.63, offset: 45 },
    ],
    traps: [
      { id: 't1-1', t: 0.31, offset: 38, label: '루머 웅덩이' },
      { id: 't1-2', t: 0.58, offset: -36, label: '낚시성 함정' },
      { id: 't1-3', t: 0.83, offset: 32, label: '루머 웅덩이' },
    ],
    quizzes: [
      {
        id: 'q1-1',
        trackId: 1,
        category: '정보 판별 · 출처 확인',
        title: '충격적인 소문의 진실은?',
        scenario:
          '단체 채팅방에 "내일부터 전국 모든 학교가 휴교한다! 지금 바로 링크를 눌러 확인하세요"라는 메시지가 올라왔습니다. 가장 올바른 행동은 무엇일까요?',
        options: [
          '놀라서 친구들에게 바로 전달한다.',
          '링크를 먼저 눌러보고 사실인지 확인한다.',
          '공식 교육청 홈페이지나 공신력 있는 뉴스에서 먼저 확인한다.',
          '조회수가 많으니 사실이라고 믿는다.',
        ],
        correctIndex: 2,
        explanation:
          '자극적인 문구와 출처가 불분명한 링크는 가짜뉴스나 스미싱일 가능성이 높습니다. 반드시 공식 기관 발표나 여러 신뢰할 수 있는 언론을 교차 확인해야 합니다.',
        keyTakeaway: '공식 출처와 교차 검증으로 가짜뉴스를 걸러내세요.',
      },
      {
        id: 'q1-2',
        trackId: 1,
        category: '미디어 리터러시 · 클릭베이트',
        title: '제목 낚시에 속지 않는 법',
        scenario:
          '영상 제목은 "[단독] 이것만 먹으면 시험 100점?!"인데, 막상 클릭해 보니 광고만 가득했습니다. 이런 콘텐츠를 구별하려면 어떤 태도가 필요할까요?',
        options: [
          '과장된 제목이나 썸네일만 보고 판단하지 않고, 근거와 작성자를 살펴본다.',
          '제목이 눈에 띄면 일단 좋아요를 누르고 구독한다.',
          '댓글에 찬성 글이 많으면 과학적 근거가 있다고 생각한다.',
          '썸네일 색깔이 화려할수록 믿을 만한 정보다.',
        ],
        correctIndex: 0,
        explanation:
          '조회수와 광고 수익을 노린 클릭베이트는 과장된 제목으로 시선을 끕니다. 본문의 근거 자료, 통계 출처, 작성자의 목적을 따져보는 비판적 읽기가 핵심입니다.',
        keyTakeaway: '자극적인 제목보다 근거 데이터와 작성 의도를 확인하세요.',
      },
      {
        id: 'q1-3',
        trackId: 1,
        category: '확증 편향 · 균형 잡힌 시각',
        title: '알고리즘의 추천만 따라가도 될까?',
        scenario:
          '내가 평소 좋아하는 주장의 영상만 알고리즘이 계속 추천해 줍니다. 디지털 리터러시를 높이기 위해 필요한 습관은 무엇일까요?',
        options: [
          '추천 영상만 계속 보면서 내 생각이 100% 맞다고 확신한다.',
          '서로 다른 관점의 기사와 자료도 직접 검색해 비교해 본다.',
          '내 생각과 다른 의견에는 무조건 반박 댓글을 단다.',
          '정보 검색 없이 AI 요약 한 줄만 외운다.',
        ],
        correctIndex: 1,
        explanation:
          '알고리즘은 내가 좋아하는 콘텐츠만 보여주어 "필터 버블"을 만들 수 있습니다. 다양한 관점의 정보를 균형 있게 찾아보는 습관이 중요합니다.',
        keyTakeaway: '알고리즘 추천을 넘어 다양한 시각의 정보를 비교하세요.',
      },
    ],
  },
  {
    id: 2,
    title: '트랙 2 · 프라이버시 야간 시티',
    subtitle: '개인정보 보호 & 창작물 저작권',
    difficulty: '중급 · 도심 S자 시케인',
    theme: 'city',
    badgeTitle: '프라이버시 마스터',
    badgeDesc: '개인정보 보안과 저작권 매너를 지키며 도심 야간 트랙을 정복했습니다.',
    thumbnail: KART_THUMBNAILS.city,
    trackHalfWidth: 102,
    totalLaps: 3,
    quizGateT: 0.5,
    waypoints: [
      { x: 650, y: 300 },
      { x: 1450, y: 300 },
      { x: 2150, y: 360 },
      { x: 2400, y: 620 },
      { x: 2220, y: 920 },
      { x: 1950, y: 1340 },
      { x: 1420, y: 1420 },
      { x: 1120, y: 1120 },
      { x: 780, y: 1400 },
      { x: 360, y: 1260 },
      { x: 260, y: 780 },
      { x: 380, y: 400 },
    ],
    boostPads: [
      { id: 'b2-1', t: 0.14, offset: 25 },
      { id: 'b2-2', t: 0.38, offset: -20 },
      { id: 'b2-3', t: 0.67, offset: 0 },
      { id: 'b2-4', t: 0.89, offset: 24 },
    ],
    itemBoxes: [
      { id: 'i2-1', t: 0.22, offset: -48 },
      { id: 'i2-2', t: 0.22, offset: 0 },
      { id: 'i2-3', t: 0.22, offset: 48 },
      { id: 'i2-4', t: 0.6, offset: -42 },
      { id: 'i2-5', t: 0.6, offset: 42 },
    ],
    traps: [
      { id: 't2-1', t: 0.29, offset: -35, label: '피싱 트랩' },
      { id: 't2-2', t: 0.45, offset: 38, label: '스파이웨어' },
      { id: 't2-3', t: 0.77, offset: -34, label: '무단도용 존' },
    ],
    quizzes: [
      {
        id: 'q2-1',
        trackId: 2,
        category: '개인정보 보호 · 비밀번호 보안',
        title: '안전한 디지털 잠금장치 만들기',
        scenario:
          '새 계정을 만들 때 여러 사이트에서 똑같은 비밀번호 "12345678"이나 내 생일을 사용하면 왜 위험할까요?',
        options: [
          '기억하기 너무 쉬워서 재미가 없기 때문이다.',
          '한 곳이 유출되면 다른 모든 계정까지 연쇄 해킹당할 수 있기 때문이다.',
          '사이트 속도가 느려지기 때문이다.',
          '비밀번호는 길수록 해커가 쉽게 맞출 수 있기 때문이다.',
        ],
        correctIndex: 1,
        explanation:
          '동일하거나 단순한 비밀번호는 "크리덴셜 스터핑" 공격에 매우 취약합니다. 사이트마다 다른 긴 비밀번호(영문·숫자·기호 조합)와 2단계 인증을 사용하는 것이 안전합니다.',
        keyTakeaway: '사이트마다 다른 강력한 비밀번호와 2단계 인증을 쓰세요.',
      },
      {
        id: 'q2-2',
        trackId: 2,
        category: '초상권 & 디지털 발자국',
        title: '친구의 웃긴 사진, 올려도 될까?',
        scenario:
          '수업 시간에 찍은 친구의 우스꽝스러운 표정 사진을 내 SNS에 올리고 싶어졌습니다. 가장 먼저 해야 할 일은 무엇일까요?',
        options: [
          '장난이니까 말없이 올리고 나중에 지운다.',
          '이름을 가리지 않고 태그까지 해서 올린다.',
          '당사자인 친구에게 먼저 허락을 구하고, 원치 않으면 올리지 않는다.',
          '친한 친구 목록으로만 설정하면 허락 없이 올려도 된다.',
        ],
        correctIndex: 2,
        explanation:
          '누구나 자신의 얼굴과 모습이 함부로 촬영·유포되지 않을 권리(초상권)가 있습니다. 한 번 인터넷에 올라간 사진은 복제되어 지우기 어렵습니다.',
        keyTakeaway: '타인의 사진·영상 공유 전에는 반드시 당사자 동의를 구하세요.',
      },
      {
        id: 'q2-3',
        trackId: 2,
        category: '저작권 · CCL 올바른 활용',
        title: '발표 자료 이미지, 어떻게 써야 할까?',
        scenario:
          '과제 발표 자료를 만들기 위해 인터넷에서 멋진 일러스트를 찾았습니다. 저작권을 지키며 올바르게 사용하는 방법은?',
        options: [
          '검색 엔진에 뜨는 사진은 모두 무료이므로 그냥 복사해 쓴다.',
          '저작권 표시(CCL)나 이용 허락 범위를 확인하고, 허용된 자료라도 출처를 정확히 밝힌다.',
          '이미지를 조금 자르거나 색을 바꾸면 내 저작물이 된다.',
          '수익을 내는 게 아니니 워터마크를 지우고 사용한다.',
        ],
        correctIndex: 1,
        explanation:
          '인터넷에 공개된 이미지라도 창작자의 저작권이 있습니다. CCL(크리에이티브 커먼즈 라이선스) 조건을 확인하고 출처 표기·상업적 이용 여부 등을 반드시 지켜야 합니다.',
        keyTakeaway: '창작물의 이용 허락 범위(CCL)와 출처 표기를 꼭 지키세요.',
      },
    ],
  },
  {
    id: 3,
    title: '트랙 3 · AI 윤리 스카이 캐슬',
    subtitle: '사이버 공감 & 책임 있는 AI 활용',
    difficulty: '상급 · 헤어핀 드리프트',
    theme: 'castle',
    badgeTitle: '디지털 그랑프리 챔피언',
    badgeDesc: '사이버 폭력 예방과 생성형 AI 윤리까지 모든 트랙을 석권했습니다.',
    thumbnail: KART_THUMBNAILS.castle,
    trackHalfWidth: 98,
    totalLaps: 3,
    quizGateT: 0.51,
    waypoints: [
      { x: 620, y: 300 },
      { x: 1480, y: 300 },
      { x: 2240, y: 320 },
      { x: 2520, y: 580 },
      { x: 2360, y: 920 },
      { x: 1840, y: 860 },
      { x: 1540, y: 1080 },
      { x: 1960, y: 1440 },
      { x: 1340, y: 1580 },
      { x: 820, y: 1360 },
      { x: 440, y: 1460 },
      { x: 240, y: 1100 },
      { x: 520, y: 780 },
      { x: 320, y: 480 },
    ],
    boostPads: [
      { id: 'b3-1', t: 0.13, offset: 0 },
      { id: 'b3-2', t: 0.34, offset: -25 },
      { id: 'b3-3', t: 0.62, offset: 25 },
      { id: 'b3-4', t: 0.88, offset: 0 },
    ],
    itemBoxes: [
      { id: 'i3-1', t: 0.21, offset: -44 },
      { id: 'i3-2', t: 0.21, offset: 0 },
      { id: 'i3-3', t: 0.21, offset: 44 },
      { id: 'i3-4', t: 0.72, offset: -40 },
      { id: 'i3-5', t: 0.72, offset: 40 },
    ],
    traps: [
      { id: 't3-1', t: 0.28, offset: 34, label: '악플 가시' },
      { id: 't3-2', t: 0.44, offset: -34, label: 'AI 환각 늪' },
      { id: 't3-3', t: 0.68, offset: 34, label: '딥페이크 함정' },
      { id: 't3-4', t: 0.82, offset: -30, label: '악플 가시' },
    ],
    quizzes: [
      {
        id: 'q3-1',
        trackId: 3,
        category: '사이버 폭력 예방 · 공감과 선플',
        title: '익명 뒤에 숨지 않는 용기',
        scenario:
          '온라인 게임이나 게시판에서 한 친구가 실수를 하자 다른 사람들이 심한 악플을 달고 있습니다. 방관자가 되지 않기 위한 가장 좋은 행동은?',
        options: [
          '나만 아니면 되니 무시하고 지나간다.',
          '분위기에 휩쓸려 같이 웃는 이모티콘을 단다.',
          '피해 친구에게 따뜻한 위로·응원의 선플을 남기고, 심한 악플은 신고 기능을 활용한다.',
          '악플을 단 사람들의 신상을 파헤쳐 똑같이 비난한다.',
        ],
        correctIndex: 2,
        explanation:
          '익명성 뒤에 숨은 악플은 큰 상처를 남깁니다. 맞대응 비난보다는 피해자에게 지지와 공감을 전하고, 플랫폼의 신고·차단 기능을 이용하는 것이 성숙한 디지털 시민의 태도입니다.',
        keyTakeaway: '따뜻한 선플과 적극적인 신고로 건강한 소통 문화를 만드세요.',
      },
      {
        id: 'q3-2',
        trackId: 3,
        category: '생성형 AI 윤리 · 팩트체크',
        title: 'AI가 지어낸 그럴듯한 거짓말?',
        scenario:
          '생성형 AI에게 역사 보고서 자료를 물어봤더니 아주 유창하게 연도와 사건을 설명해 주었습니다. 그대로 제출해도 괜찮을까요?',
        options: [
          'AI는 컴퓨터이므로 절대 틀리지 않아서 그대로 복사해 낸다.',
          'AI는 그럴듯한 거짓 정보(환각 현상)를 만들 수 있으므로 핵심 사실과 출처를 직접 검증한다.',
          '문장이 매끄러우면 사실일 확률이 99%다.',
          '글자 수만 채우면 되므로 내용을 읽지 않고 제출한다.',
        ],
        correctIndex: 1,
        explanation:
          '생성형 AI는 통계적으로 자연스러운 문장을 만들기 때문에 사실이 아닌 내용을 사실처럼 꾸며내는 "환각(Hallucination)" 현상이 발생할 수 있습니다. 최종 검증과 책임은 사람에게 있습니다.',
        keyTakeaway: 'AI 답변의 사실 여부와 출처는 반드시 사람이 직접 검증하세요.',
      },
      {
        id: 'q3-3',
        trackId: 3,
        category: '딥페이크 예방 · 인격권 보호',
        title: 'AI 합성 기술, 어디까지 허용될까?',
        scenario:
          'AI 이미지 합성 앱을 이용해 유명인이나 친구의 얼굴을 허락 없이 우스꽝스럽거나 불쾌한 영상(딥페이크)에 합성해 공유하려 합니다. 옳은 판단은?',
        options: [
          '재미로 만든 것이고 "AI 합성"이라고 적었으니 문제없다.',
          '친구들끼리만 보는 단체방이면 괜찮다.',
          '타인의 동의 없는 얼굴 합성·유포는 인격권 침해이자 범죄가 될 수 있으므로 절대 하지 않는다.',
          'AI가 자동으로 만든 결과물이므로 내 책임은 없다.',
        ],
        correctIndex: 2,
        explanation:
          '딥페이크 기술을 악용해 타인의 얼굴·목소리를 동의 없이 합성하거나 유포하는 행위는 심각한 인격권 침해 및 법적 처벌 대상입니다. 기술은 타인을 존중하는 방향으로만 사용해야 합니다.',
        keyTakeaway: '동의 없는 딥페이크 제작과 유포는 절대 금지되는 행위입니다.',
      },
    ],
  },
];
