// 중·고등 필수 화학 원소 26종, 상성, 필수 화합물 및 화학 반응 데이터

const CATEGORY_META = {
  alkali: {
    groupLabel: '알칼리 금속 (1족)',
    skillName: '알칼리 돌진',
    skillDesc: '반응성이 커서 전방으로 돌진하며 접촉한 적에게 화염 폭발',
    skillCooldown: 3.8,
    strongAgainst: '할로젠(이온결합), H₂O 오브(폭발)',
    weakAgainst: '할로젠(전자 탈취), 전이금속(장갑)'
  },
  alkaline_earth: {
    groupLabel: '알칼리 토금속 (2족)',
    skillName: '섬광 산화 파동',
    skillDesc: '밝은 섬광과 함께 주변을 밀쳐내며 화염탄 발사',
    skillCooldown: 4.2,
    strongAgainst: '비금속, 경량 원소',
    weakAgainst: '산소/할로젠 (산화·부식)'
  },
  transition: {
    groupLabel: '전이금속',
    skillName: '금속 자기장 실드',
    skillDesc: '2.4초간 피해 60% 감소 + 근접 적 밀쳐내기 (넉백 50% 저항)',
    skillCooldown: 4.8,
    strongAgainst: '알칼리 금속, 수소 (금속 장갑)',
    weakAgainst: '산소(녹/산화), 할로젠(부식)'
  },
  post_transition: {
    groupLabel: '전이후 금속',
    skillName: '금속 자기장 실드',
    skillDesc: '2.4초간 피해 60% 감소 + 근접 적 밀쳐내기 (넉백 50% 저항)',
    skillCooldown: 4.8,
    strongAgainst: '알칼리 금속, 수소 (금속 장갑)',
    weakAgainst: '산소(산화), 할로젠(부식)'
  },
  metalloid: {
    groupLabel: '준금속 / 반도체',
    skillName: '결정 배리어 파동',
    skillDesc: '반도체 결정 탄환 3발을 정밀 발사하고 1.5초간 쉴드 획득',
    skillCooldown: 4.2,
    strongAgainst: '전이금속, 비금속',
    weakAgainst: '플루오린/염소 (강부식)'
  },
  nonmetal: {
    groupLabel: '비금속',
    skillName: '반응성 연소 파동',
    skillDesc: '부채꼴 원소 파동을 발사해 화상/지속 피해 부여',
    skillCooldown: 4.0,
    strongAgainst: '전이금속(산화), 알칼리 토금속',
    weakAgainst: '비활성 기체(옥텟 저항)'
  },
  halogen: {
    groupLabel: '할로젠 (17족)',
    skillName: '할로젠 독성 장판',
    skillDesc: '지속 부식 피해를 주는 독성 할로젠 구름을 생성',
    skillCooldown: 4.4,
    strongAgainst: '알칼리 금속(전자 탈취), 전이금속',
    weakAgainst: '비활성 기체(옥텟 저항)'
  },
  noble: {
    groupLabel: '비활성 기체 (18족)',
    skillName: '플라즈마 방전 빔',
    skillDesc: '고전압 방전 관통 레이저 2연사 (상태이상 지속시간 50% 감소)',
    skillCooldown: 3.8,
    strongAgainst: '반응성 원소 (옥텟 안정성 · 20% 저항)',
    weakAgainst: '순수 물리/화합물 폭딜'
  }
};

function makeEl(data) {
  const meta = CATEGORY_META[data.category];
  return {
    role: meta.groupLabel,
    group: meta.groupLabel,
    skillName: data.skillName || meta.skillName,
    skillDesc: data.skillDesc || meta.skillDesc,
    skillCooldown: data.skillCooldown || meta.skillCooldown,
    strongAgainst: data.strongAgainst || meta.strongAgainst,
    weakAgainst: data.weakAgainst || meta.weakAgainst,
    ...data
  };
}

export const ELEMENTS = {
  H: makeEl({
    id: 'H', number: 1, symbol: 'H', name: '수소', enName: 'Hydrogen', mass: '1.008',
    category: 'nonmetal', config: '1s¹', valence: 1,
    color: '#38bdf8', bgGradient: ['#0284c7', '#38bdf8'],
    hp: 210, speed: 335, radius: 20, attackDamage: 10, attackCooldown: 0.28, projectileSpeed: 650,
    skillName: '양성자 대시', skillDesc: '가벼운 질량으로 초고속 돌진하며 수소가스 장판을 남김', skillCooldown: 3.4,
    chemistryFact: '가장 가벼운 원소. 산소와 2:1로 만나면 격렬히 폭발하며 물(H₂O)이 됩니다.',
    strongAgainst: 'O (폭명기 연소)', weakAgainst: 'Fe (금속 장갑), Cl (염산)'
  }),
  He: makeEl({
    id: 'He', number: 2, symbol: 'He', name: '헬륨', enName: 'Helium', mass: '4.003',
    category: 'noble', config: '1s²', valence: 2,
    color: '#f472b6', bgGradient: ['#be185d', '#f9a8d4'],
    hp: 205, speed: 325, radius: 20, attackDamage: 10, attackCooldown: 0.31, projectileSpeed: 640,
    chemistryFact: '가장 가벼운 비활성 기체로, 1번째 껍질(2개)을 꽉 채워 반응하지 않습니다.'
  }),
  Li: makeEl({
    id: 'Li', number: 3, symbol: 'Li', name: '리튬', enName: 'Lithium', mass: '6.94',
    category: 'alkali', config: '[He] 2s¹', valence: 1,
    color: '#fb7185', bgGradient: ['#be123c', '#fda4af'],
    hp: 220, speed: 300, radius: 22, attackDamage: 11, attackCooldown: 0.36, projectileSpeed: 530,
    chemistryFact: '가장 가벼운 금속이자 리튬 이온 배터리의 핵심 원소. 불꽃색은 붉은색입니다.'
  }),
  Be: makeEl({
    id: 'Be', number: 4, symbol: 'Be', name: '베릴륨', enName: 'Beryllium', mass: '9.012',
    category: 'alkaline_earth', config: '[He] 2s²', valence: 2,
    color: '#34d399', bgGradient: ['#047857', '#6ee7b7'],
    hp: 245, speed: 270, radius: 23, attackDamage: 12, attackCooldown: 0.38, projectileSpeed: 540,
    chemistryFact: '가볍고 단단한 알칼리 토금속으로 X선 투과 창 등에 쓰입니다.'
  }),
  B: makeEl({
    id: 'B', number: 5, symbol: 'B', name: '붕소', enName: 'Boron', mass: '10.81',
    category: 'metalloid', config: '[He] 2s² 2p¹', valence: 3,
    color: '#fbbf24', bgGradient: ['#b45309', '#fde68a'],
    hp: 230, speed: 280, radius: 22, attackDamage: 11, attackCooldown: 0.35, projectileSpeed: 560,
    chemistryFact: '내열 유리와 반도체 도핑에 쓰이는 가벼운 준금속 원소입니다.'
  }),
  C: makeEl({
    id: 'C', number: 6, symbol: 'C', name: '탄소', enName: 'Carbon', mass: '12.01',
    category: 'nonmetal', config: '[He] 2s² 2p²', valence: 4,
    color: '#cbd5e1', bgGradient: ['#334155', '#94a3b8'],
    hp: 240, speed: 280, radius: 23, attackDamage: 12, attackCooldown: 0.36, projectileSpeed: 560,
    chemistryFact: '원자가 전자 4개로 다양한 공유 결합을 만들어 생명체와 다이아몬드의 뼈대가 됩니다.'
  }),
  N: makeEl({
    id: 'N', number: 7, symbol: 'N', name: '질소', enName: 'Nitrogen', mass: '14.01',
    category: 'nonmetal', config: '[He] 2s² 2p³', valence: 5,
    color: '#60a5fa', bgGradient: ['#1d4ed8', '#93c5fd'],
    hp: 220, speed: 290, radius: 22, attackDamage: 11, attackCooldown: 0.33, projectileSpeed: 590,
    chemistryFact: '공기의 78%를 차지하며, 수소와 결합해 비료의 원료인 암모니아(NH₃)를 만듭니다.'
  }),
  O: makeEl({
    id: 'O', number: 8, symbol: 'O', name: '산소', enName: 'Oxygen', mass: '16.00',
    category: 'nonmetal', config: '[He] 2s² 2p⁴', valence: 6,
    color: '#f43f5e', bgGradient: ['#e11d48', '#fb7185'],
    hp: 220, speed: 278, radius: 22, attackDamage: 11, attackCooldown: 0.34, projectileSpeed: 570,
    chemistryFact: '다른 물질을 산화(연소)시키는 핵심 원소. 동소체인 오존(O₃)은 강력한 산화제입니다.',
    strongAgainst: 'Fe (산화철 녹), H (폭명기)', weakAgainst: 'Ne/He/Ar (비활성 저항)'
  }),
  F: makeEl({
    id: 'F', number: 9, symbol: 'F', name: '플루오린', enName: 'Fluorine', mass: '19.00',
    category: 'halogen', config: '[He] 2s² 2p⁵', valence: 7,
    color: '#fde047', bgGradient: ['#ca8a04', '#fef08a'],
    hp: 210, speed: 295, radius: 21, attackDamage: 11, attackCooldown: 0.32, projectileSpeed: 600,
    chemistryFact: '전기음성도가 모든 원소 중 가장 커서 반응성이 극도로 강한 할로젠 원소입니다.'
  }),
  Ne: makeEl({
    id: 'Ne', number: 10, symbol: 'Ne', name: '네온', enName: 'Neon', mass: '20.18',
    category: 'noble', config: '[He] 2s² 2p⁶', valence: 8,
    color: '#e879f9', bgGradient: ['#a21caf', '#f0abfc'],
    hp: 215, speed: 300, radius: 22, attackDamage: 11, attackCooldown: 0.33, projectileSpeed: 620,
    chemistryFact: '바깥 껍질 전자 8개(옥텟 규칙)를 채워 반응하지 않으며, 네온사인에서 붉은 빛을 냅니다.'
  }),
  Na: makeEl({
    id: 'Na', number: 11, symbol: 'Na', name: '나트륨', enName: 'Sodium', mass: '22.99',
    category: 'alkali', config: '[Ne] 3s¹', valence: 1,
    color: '#fb923c', bgGradient: ['#ea580c', '#fbbf24'],
    hp: 240, speed: 280, radius: 24, attackDamage: 13, attackCooldown: 0.4, projectileSpeed: 500,
    chemistryFact: '원자가 전자가 1개라 물(H₂O)과 만나면 수소 기체를 내며 폭발합니다. 불꽃색은 노란색!'
  }),
  Mg: makeEl({
    id: 'Mg', number: 12, symbol: 'Mg', name: '마그네슘', enName: 'Magnesium', mass: '24.31',
    category: 'alkaline_earth', config: '[Ne] 3s²', valence: 2,
    color: '#e2e8f0', bgGradient: ['#64748b', '#f8fafc'],
    hp: 255, speed: 268, radius: 24, attackDamage: 12, attackCooldown: 0.39, projectileSpeed: 520,
    chemistryFact: '연소 시 눈부신 백색광을 내며 산화마그네슘(MgO)이 되는 가벼운 금속입니다.'
  }),
  Al: makeEl({
    id: 'Al', number: 13, symbol: 'Al', name: '알루미늄', enName: 'Aluminum', mass: '26.98',
    category: 'post_transition', config: '[Ne] 3s² 3p¹', valence: 3,
    color: '#93c5fd', bgGradient: ['#3b82f6', '#dbeafe'],
    hp: 265, speed: 265, radius: 25, attackDamage: 12, attackCooldown: 0.4, projectileSpeed: 520,
    chemistryFact: '가볍고 표면에 치밀한 산화 피막(Al₂O₃)을 만들어 녹슬지 않는 실생활 필수 금속입니다.'
  }),
  Si: makeEl({
    id: 'Si', number: 14, symbol: 'Si', name: '규소', enName: 'Silicon', mass: '28.09',
    category: 'metalloid', config: '[Ne] 3s² 3p²', valence: 4,
    color: '#818cf8', bgGradient: ['#4338ca', '#a5b4fc'],
    hp: 245, speed: 265, radius: 23, attackDamage: 12, attackCooldown: 0.37, projectileSpeed: 550,
    chemistryFact: '지각에서 두 번째로 많은 원소이며, 모래(SiO₂)와 반도체 칩의 주원료입니다.'
  }),
  P: makeEl({
    id: 'P', number: 15, symbol: 'P', name: '인', enName: 'Phosphorus', mass: '30.97',
    category: 'nonmetal', config: '[Ne] 3s² 3p³', valence: 5,
    color: '#f97316', bgGradient: ['#9a3412', '#fdba74'],
    hp: 225, speed: 280, radius: 22, attackDamage: 11, attackCooldown: 0.35, projectileSpeed: 560,
    chemistryFact: '성냥과 DNA·ATP의 핵심 성분으로, 공기 중에서 쉽게 발화하는 특성을 가집니다.'
  }),
  S: makeEl({
    id: 'S', number: 16, symbol: 'S', name: '황', enName: 'Sulfur', mass: '32.06',
    category: 'nonmetal', config: '[Ne] 3s² 3p⁴', valence: 6,
    color: '#eab308', bgGradient: ['#a16207', '#fde047'],
    hp: 230, speed: 275, radius: 23, attackDamage: 12, attackCooldown: 0.36, projectileSpeed: 540,
    chemistryFact: '노란색 고체 비금속으로, 연소하면 자극적인 냄새의 이산화황(SO₂) 기체가 됩니다.'
  }),
  Cl: makeEl({
    id: 'Cl', number: 17, symbol: 'Cl', name: '염소', enName: 'Chlorine', mass: '35.45',
    category: 'halogen', config: '[Ne] 3s² 3p⁵', valence: 7,
    color: '#a3e635', bgGradient: ['#65a30d', '#bef264'],
    hp: 220, speed: 275, radius: 23, attackDamage: 11, attackCooldown: 0.35, projectileSpeed: 540,
    chemistryFact: '소독약에 쓰이는 황록색 기체. 나트륨과 결합하면 소금(NaCl)이 됩니다.'
  }),
  Ar: makeEl({
    id: 'Ar', number: 18, symbol: 'Ar', name: '아르곤', enName: 'Argon', mass: '39.95',
    category: 'noble', config: '[Ne] 3s² 3p⁶', valence: 8,
    color: '#a78bfa', bgGradient: ['#6d28d9', '#ddd6fe'],
    hp: 225, speed: 290, radius: 23, attackDamage: 11, attackCooldown: 0.34, projectileSpeed: 610,
    chemistryFact: '공기 중 0.93%를 차지하는 비활성 기체로, 용접이나 전구 내부 보호 기체로 쓰입니다.'
  }),
  K: makeEl({
    id: 'K', number: 19, symbol: 'K', name: '칼륨', enName: 'Potassium', mass: '39.10',
    category: 'alkali', config: '[Ar] 4s¹', valence: 1,
    color: '#c084fc', bgGradient: ['#7e22ce', '#e9d5ff'],
    hp: 235, speed: 290, radius: 24, attackDamage: 14, attackCooldown: 0.42, projectileSpeed: 510,
    chemistryFact: '나트륨보다 반응성이 더 큰 알칼리 금속! 물에 닿으면 보라색 불꽃을 내며 폭발합니다.'
  }),
  Ca: makeEl({
    id: 'Ca', number: 20, symbol: 'Ca', name: '칼슘', enName: 'Calcium', mass: '40.08',
    category: 'alkaline_earth', config: '[Ar] 4s²', valence: 2,
    color: '#f1f5f9', bgGradient: ['#475569', '#f8fafc'],
    hp: 270, speed: 255, radius: 26, attackDamage: 13, attackCooldown: 0.42, projectileSpeed: 500,
    chemistryFact: '뼈와 석회석(CaCO₃)의 주성분. 불꽃 반응 시 주황-붉은색을 띱니다.'
  }),
  Fe: makeEl({
    id: 'Fe', number: 26, symbol: 'Fe', name: '철', enName: 'Iron', mass: '55.85',
    category: 'transition', config: '[Ar] 3d⁶ 4s²', valence: 2,
    color: '#94a3b8', bgGradient: ['#475569', '#cbd5e1'],
    hp: 300, speed: 240, radius: 27, attackDamage: 14, attackCooldown: 0.44, projectileSpeed: 500,
    chemistryFact: '자석에 끌리는 강자성 금속. 산소와 수분을 만나면 붉은 녹(Fe₂O₃)이 습니다.'
  }),
  Cu: makeEl({
    id: 'Cu', number: 29, symbol: 'Cu', name: '구리', enName: 'Copper', mass: '63.55',
    category: 'transition', config: '[Ar] 3d¹⁰ 4s¹', valence: 1,
    color: '#d97706', bgGradient: ['#92400e', '#fbbf24'],
    hp: 280, speed: 255, radius: 26, attackDamage: 13, attackCooldown: 0.41, projectileSpeed: 520,
    chemistryFact: '전기 전도도가 뛰어나 전선에 쓰이는 붉은 금속. 불꽃색은 청록색입니다.'
  }),
  Zn: makeEl({
    id: 'Zn', number: 30, symbol: 'Zn', name: '아연', enName: 'Zinc', mass: '65.38',
    category: 'transition', config: '[Ar] 3d¹⁰ 4s²', valence: 2,
    color: '#64748b', bgGradient: ['#334155', '#94a3b8'],
    hp: 285, speed: 250, radius: 26, attackDamage: 13, attackCooldown: 0.42, projectileSpeed: 510,
    chemistryFact: '철의 녹을 막는 도금과 건전지(-)극에 널리 쓰이는 금속입니다.'
  }),
  Ag: makeEl({
    id: 'Ag', number: 47, symbol: 'Ag', name: '은', enName: 'Silver', mass: '107.87',
    category: 'transition', config: '[Kr] 4d¹⁰ 5s¹', valence: 1,
    color: '#e2e8f0', bgGradient: ['#64748b', '#ffffff'],
    hp: 270, speed: 265, radius: 25, attackDamage: 14, attackCooldown: 0.39, projectileSpeed: 550,
    chemistryFact: '전기·열 전도율이 가장 높고, 염소 이온(Cl⁻)과 만나면 흰색 앙금(AgCl)을 만듭니다.'
  }),
  I: makeEl({
    id: 'I', number: 53, symbol: 'I', name: '아이오딘', enName: 'Iodine', mass: '126.90',
    category: 'halogen', config: '[Kr] 4d¹⁰ 5s² 5p⁵', valence: 7,
    color: '#a855f7', bgGradient: ['#581c87', '#d8b4fe'],
    hp: 230, speed: 265, radius: 24, attackDamage: 12, attackCooldown: 0.38, projectileSpeed: 520,
    chemistryFact: '보라색 기체로 승화하며, 녹말과 만나면 청람색으로 변하는 지시약 원소입니다.'
  }),
  Au: makeEl({
    id: 'Au', number: 79, symbol: 'Au', name: '금', enName: 'Gold', mass: '196.97',
    category: 'transition', config: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹', valence: 1,
    color: '#facc15', bgGradient: ['#a16207', '#fef08a'],
    hp: 310, speed: 245, radius: 27, attackDamage: 15, attackCooldown: 0.43, projectileSpeed: 530,
    chemistryFact: '반응성이 극도로 낮아 산소나 일반 산에도 녹슬지 않는 귀금속입니다.'
  })
};

export const ELEMENT_ORDER = Object.keys(ELEMENTS);

// 두 원소 간 상호 화학 반응 정의
export const REACTIONS = {
  'Na+Cl': {
    equation: '2Na + Cl₂ → 2NaCl',
    title: '염화나트륨 결정화!',
    effectDesc: '소금 결정에 갇혀 1.4초간 이동 불가 + 추가 피해',
    color: '#fef08a', bonusDamage: 14, status: 'crystallized', duration: 1.4
  },
  'K+Cl': {
    equation: '2K + Cl₂ → 2KCl',
    title: '염화칼륨 결정화!',
    effectDesc: '결정 스턴 1.4초 + 추가 피해',
    color: '#e9d5ff', bonusDamage: 15, status: 'crystallized', duration: 1.4
  },
  'H+O': {
    equation: '2H₂ + O₂ → 2H₂O',
    title: '폭명기 수증기 폭발!',
    effectDesc: '강력한 발열 반응! 광역 충격파 및 강한 넉백',
    color: '#38bdf8', bonusDamage: 18, status: 'knockback', duration: 0.4
  },
  'Fe+O': {
    equation: '4Fe + 3O₂ → 2Fe₂O₃',
    title: '산화철 부식(녹)!',
    effectDesc: '표면이 녹슬어 2.8초간 이동속도 35% 감소',
    color: '#fb923c', bonusDamage: 12, status: 'rust', duration: 2.8
  },
  'H+Cl': {
    equation: 'H₂ + Cl₂ → 2HCl',
    title: '염화수소 생성!',
    effectDesc: '물에 녹으면 산성을 띠는 성질을 게임 효과로 표현해 3초간 지속 피해',
    color: '#a3e635', bonusDamage: 10, status: 'corrode', duration: 3.0
  },
  'Ag+Cl': {
    equation: 'Ag⁺ + Cl⁻ → AgCl↓',
    title: '염화은 흰색 앙금!',
    effectDesc: '앙금 생성 반응으로 1.3초간 이동 불가!',
    color: '#f8fafc', bonusDamage: 14, status: 'crystallized', duration: 1.3
  },
  'Na+H2O': {
    equation: '2Na + 2H₂O → 2NaOH + H₂↑',
    title: '알칼리 금속 수화 대폭발!',
    effectDesc: '물과 격렬히 반응해 주변 적에게 26 광역 폭발 피해!',
    color: '#f97316', bonusDamage: 26, status: 'knockback', duration: 0.5
  }
};

export function getReactionBetween(elA, elB) {
  const catA = ELEMENTS[elA]?.category;
  const catB = ELEMENTS[elB]?.category;
  if (catA === 'noble' || catB === 'noble') return null;
  return REACTIONS[`${elA}+${elB}`] || REACTIONS[`${elB}+${elA}`] || null;
}

// 중·고등 필수 실제 화합물만 엄선 (이상한 조합은 기본 궁극기로 통일)
export const COMPOUNDS = {
  'H+O': { id: 'H2O', formula: 'H₂O', name: '물 (고압 수증기)', ultName: '초고압 스팀 분출', desc: '고압 수증기 8방향 폭발 + 체력 24 회복!', color: '#38bdf8', type: 'steam_heal' },
  'Na+Cl': { id: 'NaCl', formula: 'NaCl', name: '염화나트륨 (소금)', ultName: '소금 결정 감옥', desc: '거대한 소금 결정 폭발로 적을 1.8초간 기절시킵니다.', color: '#fef08a', type: 'crystal_stun' },
  'K+Cl': { id: 'KCl', formula: 'KCl', name: '염화칼륨', ultName: '할로젠 결정 감옥', desc: '이온 결정 폭발로 적을 1.7초간 기절시킵니다.', color: '#e9d5ff', type: 'crystal_stun' },
  'Ag+Cl': { id: 'AgCl', formula: 'AgCl↓', name: '염화은 앙금', ultName: '백색 앙금 속박', desc: '즉시 앙금을 침전시켜 주변 적을 1.7초간 고정합니다.', color: '#f8fafc', type: 'crystal_stun' },
  'H+Cl': { id: 'HCl', formula: 'HCl', name: '염화수소', ultName: '산성 파동', desc: '물에 녹아 산성을 띠는 염화수소를 게임 효과로 표현한 파동입니다.', color: '#a3e635', type: 'acid_wave' },
  'H+F': { id: 'HF', formula: 'HF', name: '플루오린화 수소 (불산)', ultName: '초부식 불산 파동', desc: '유리까지 녹이는 불산 파동으로 고피해 + 부식!', color: '#fde047', type: 'acid_wave' },
  'C+O': { id: 'CO2', formula: 'CO₂', name: '이산화탄소', ultName: '이산화탄소 소용돌이', desc: '이산화탄소를 활용한 게임 연출로 적을 끌어당기며 둔화/피해를 줍니다.', color: '#94a3b8', type: 'magnetic_acid' },
  'N+H': { id: 'NH3', formula: 'NH₃', name: '암모니아', ultName: '자극성 암모니아 구름', desc: '넓은 염기성 가스 장판을 깔아 적을 지속 약화시킵니다.', color: '#60a5fa', type: 'toxic_burn_cloud' },
  'C+H': { id: 'CH4', formula: 'CH₄', name: '메테인 (천연가스)', ultName: '메테인 연소 대폭발', desc: '고열 천연가스 폭발로 주변 적에게 화상 + 강한 넉백!', color: '#fb923c', type: 'peroxide_boom' },
  'S+O': { id: 'SO2', formula: 'SO₂', name: '이산화황', ultName: '산성비 유독 구름', desc: '화상과 부식을 동시에 거는 이산화황 구름을 생성합니다.', color: '#eab308', type: 'toxic_burn_cloud' },
  'H+S': { id: 'H2S', formula: 'H₂S', name: '황화수소', ultName: '유독 황화수소 파동', desc: '강한 독성과 부식을 동반한 황화수소 파동을 발사합니다.', color: '#facc15', type: 'acid_wave' },
  'Fe+O': { id: 'Fe2O3', formula: 'Fe₂O₃', name: '산화철(III)', ultName: '산화철 용융 폭발', desc: '산화철을 활용한 고열 게임 연출로 적을 둔화시킵니다.', color: '#f97316', type: 'thermite_blast' },
  'Mg+O': { id: 'MgO', formula: 'MgO', name: '산화마그네슘', ultName: '백색 섬광 폭발', desc: '눈부신 마그네슘 연소 섬광으로 적을 1.5초간 기절시킵니다.', color: '#f8fafc', type: 'crystal_stun' },
  'Ca+O': { id: 'CaO', formula: 'CaO', name: '산화칼슘 (생석회)', ultName: '생석회 발열 폭발', desc: '물과 반응하는 생석회의 고열 폭발로 큰 피해를 줍니다.', color: '#fdba74', type: 'peroxide_boom' },
  'Al+O': { id: 'Al2O3', formula: 'Al₂O₃', name: '산화알루미늄', ultName: '산화 피막 배리어', desc: '치밀한 산화 피막으로 2.8초간 투사체를 반사·방어합니다.', color: '#93c5fd', type: 'reflect_barrier' },
  'Si+O': { id: 'SiO2', formula: 'SiO₂', name: '이산화규소 (석영)', ultName: '석영 결정 3연사 빔', desc: '단단한 석영 레이저 빔을 3발 연속 관통 발사합니다.', color: '#818cf8', type: 'plasma_beam' },
  'Cu+O': { id: 'CuO', formula: 'CuO', name: '산화구리(II)', ultName: '검은 산화구리 용융타', desc: '전방에 고열 산화구리 폭발을 일으킵니다.', color: '#d97706', type: 'thermite_blast' },
  'Ca+Cl': { id: 'CaCl2', formula: 'CaCl₂', name: '염화칼슘', ultName: '흡습 파동', desc: '흡습성이 큰 염화칼슘을 게임 효과로 표현해 주변 적을 잠시 둔화시킵니다.', color: '#e2e8f0', type: 'crystal_stun' },
  'Fe+Cl': { id: 'FeCl3', formula: 'FeCl₃', name: '염화철(III)', ultName: '부식성 자성 소용돌이', desc: '적을 끌어당기며 지속 부식 피해를 주는 소용돌이 생성!', color: '#84cc16', type: 'magnetic_acid' },
  'Na+O': { id: 'Na2O', formula: 'Na₂O', name: '산화나트륨', ultName: '알칼리 연소 폭발', desc: '강력한 발열 폭발과 화상을 입힙니다.', color: '#fb923c', type: 'peroxide_boom' },
  'Li+O': { id: 'Li2O', formula: 'Li₂O', name: '산화리튬', ultName: '리튬 이온 과방전', desc: '고전압 리튬 에너지 8방향 방사!', color: '#fb7185', type: 'hydride_nova' },
  'Na+H': { id: 'NaH', formula: 'NaH', name: '수소화나트륨', ultName: '수소 환원 돌풍', desc: '360도 충격파와 함께 고속 수소탄 8발을 방사합니다.', color: '#fbbf24', type: 'hydride_nova' },
  'Cl+O': { id: 'ClO2', formula: 'ClO₂', name: '이산화염소', ultName: '산화·표백 독가스', desc: '화상과 부식을 동시에 거는 독가스 구름 생성!', color: '#bef264', type: 'toxic_burn_cloud' }
};

export function getCompound(el1, el2) {
  const found = COMPOUNDS[`${el1}+${el2}`] || COMPOUNDS[`${el2}+${el1}`];
  if (found) return found;

  // 필수 화합물이 아닌 비반응/기타 조합은 기본 궁극기로 통일
  return {
    id: 'DEFAULT_ULT',
    formula: `${el1}·${el2}`,
    name: '원소 혼합 방출',
    ultName: '원소 과부하 폭발',
    desc: '특정 화합물을 이루지 않고 두 원소의 에너지를 전방위로 폭발 방출합니다.',
    color: '#38bdf8',
    type: 'default_ult'
  };
}

// 원소 간 화학 상성 판정 (공격 원소 -> 방어 원소)
export function getMatchup(attackerElId, defenderElId) {
  const atkCat = ELEMENTS[attackerElId]?.category;
  const defCat = ELEMENTS[defenderElId]?.category;

  if (defCat === 'noble') {
    return { mult: 0.8, label: '▼ 옥텟 저항', color: '#e879f9', advantage: 'bad' };
  }
  if (atkCat === 'halogen' && defCat === 'alkali') {
    return { mult: 1.25, label: '▲ 전자 탈취!', color: '#fef08a', advantage: 'good' };
  }
  if (atkCat === 'alkali' && defCat === 'halogen') {
    return { mult: 1.2, label: '▲ 이온 결합!', color: '#fbbf24', advantage: 'good' };
  }
  if ((attackerElId === 'O' || atkCat === 'halogen') && (['transition', 'post_transition'].includes(defCat) || defCat === 'alkaline_earth')) {
    return { mult: 1.28, label: '▲ 산화·부식!', color: '#fb923c', advantage: 'good' };
  }
  if ((attackerElId === 'H' && (defenderElId === 'O' || defenderElId === 'F')) || (attackerElId === 'O' && defenderElId === 'H')) {
    return { mult: 1.25, label: '▲ 폭명기 반응!', color: '#38bdf8', advantage: 'good' };
  }
  if ((atkCat === 'alkali' || attackerElId === 'H') && ['transition', 'post_transition'].includes(defCat)) {
    return { mult: 0.82, label: '▼ 금속 장갑', color: '#94a3b8', advantage: 'bad' };
  }
  return { mult: 1.0, label: '', color: '#ffffff', advantage: 'neutral' };
}

export const SCIENCE_TIPS = [
  '💡 옥텟 규칙: He, Ne, Ar 같은 비활성 기체는 바깥 전자껍질이 가득 차 있어 반응하지 않고 상성 저항을 가집니다.',
  '⚗️ 이온 결합: 알칼리 금속(1족)과 할로젠(17족)이 만나면 NaCl, KCl 같은 안정한 이온 결정을 이룹니다.',
  '🔥 발열 반응: 수소(H₂)와 산소(O₂)가 2:1로 반응하면 열을 내며 수증기(H₂O)가 됩니다.',
  '💥 알칼리 금속: Li, Na, K는 물(H₂O)과 만나면 수소 기체를 발생시키며 격렬하게 폭발합니다.',
  '🧪 산화와 부식: 철(Fe)은 산소(O)를 만나 녹(Fe₂O₃)이 슬므로, 산소·할로젠 원소가 철의 천적입니다.',
  '⚡ 앙금 생성: 은(Ag⁺)과 염소(Cl⁻)가 만나면 물에 녹지 않는 흰색 앙금(AgCl)이 가라앉습니다.'
];
