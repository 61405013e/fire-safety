import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Flame, ShieldAlert, CheckCircle2, XCircle, ArrowRight, RotateCcw,
  Award, BookOpen, PhoneCall, BarChart3, Download, Lock, Unlock,
  UserCheck, Clock, Compass, AlertTriangle, HelpCircle, Home, Play,
  Sparkles, Eye, Layers, Search
} from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ============================================================================
// FIREBASE INITIALIZATION (PERSISTENT RESEARCH DATABASE)
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined'
  ? JSON.parse(__firebase_config)
  : {
      apiKey: 'demo-api-key',
      authDomain: 'demo-fire-edu.firebaseapp.com',
      projectId: 'demo-fire-edu'
    };

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'junior-high-fire-safety-sim';

// ============================================================================
// VERSION METADATA & SCT SCORING RUBRIC SPECIFICATION
// ============================================================================
const GAME_META = {
  game_version: '2.4.0',
  task_version: '2026.1-SCT-TW',
  scoring_version: '1.0-5DIM-100PT'
};

const DIMENSIONS = [
  { code: 'C1', name: '危機辨識與通報', desc: '火災辨識、警示及通報', max: 20 },
  { code: 'C2', name: '煙霧辨識與防護', desc: '煙霧辨識、避免吸入及防護', max: 20 },
  { code: 'C3', name: '逃生路線判斷', desc: '逃生出口及替代路線判斷', max: 20 },
  { code: 'C4', name: '逃生操作', desc: '安全移動、疏散及逃生行動', max: 20 },
  { code: 'C5', name: '替代避難與求助', desc: '替代避難、等待救援及求助', max: 20 }
];

// Exact 100-point rubric per scenario (School S1-S5 = 100, Home H1-H5 = 100)
const SCORING_RUBRIC = {
  school: [
    { id: 'S1_1', task: 'S1', dim: 'C1', label: '辨識教室內異常火災或煙霧徵兆', max: 10 },
    { id: 'S1_2', task: 'S1', dim: 'C1', label: '立即提醒周圍師生並進行適當通報', max: 10 },
    { id: 'S2_1', task: 'S2', dim: 'C2', label: '觀察教室門與煙霧危險，不因收拾物品或找濕毛巾延誤', max: 10 },
    { id: 'S2_2', task: 'S2', dim: 'C3', label: '判斷離開路線安全並在安全前提下隨手關門', max: 10 },
    { id: 'S3_1', task: 'S3', dim: 'C2', label: '觀察走廊煙霧，避免進入左側濃煙危險區域', max: 10 },
    { id: 'S3_2', task: 'S3', dim: 'C3', label: '選擇右側相對安全的逃生方向', max: 10 },
    { id: 'S3_3', task: 'S3', dim: 'C5', label: '遇上方雜物阻塞能折返改走安全替代通道並採低姿勢', max: 10 },
    { id: 'S4_1', task: 'S4', dim: 'C4', label: '判斷樓梯間煙霧狀況，選擇無煙安全的東側樓梯', max: 5 },
    { id: 'S4_2', task: 'S4', dim: 'C4', label: '遇樓梯壅擠不推擠、不奔跑、不搭電梯有秩序步行下樓', max: 5 },
    { id: 'S5_1', task: 'S5', dim: 'C4', label: '離開建築物並前往戶外操場指定集合地點', max: 10 },
    { id: 'S5_2', task: 'S5', dim: 'C5', label: '不擅自返回火場，向師長或消防員通報受困資訊', max: 10 }
  ],
  home: [
    { id: 'H1_1', task: 'H1', dim: 'C1', label: '辨識住宅內住警器警報聲與異常煙霧徵兆', max: 10 },
    { id: 'H1_2', task: 'H1', dim: 'C1', label: '立即提醒家人並啟動初步應變', max: 5 },
    { id: 'H2_1', task: 'H2', dim: 'C2', label: '於安全遠距觀察點辨識住宅大門附近煙霧與火勢危險', max: 10 },
    { id: 'H2_2', task: 'H2', dim: 'C3', label: '正確判斷住宅主要出口是否可安全通行', max: 10 },
    { id: 'H2_3', task: 'H2', dim: 'C4', label: '依照出口狀況採取安全通行或立即停止前進轉向', max: 10 },
    { id: 'H3_1', task: 'H3', dim: 'C2', label: '尋找替代路線過程中避免闖入濃煙區域', max: 10 },
    { id: 'H3_2', task: 'H3', dim: 'C3', label: '確認無安全逃生出口後判斷退回相對安全空間', max: 10 },
    { id: 'H3_3', task: 'H3', dim: 'C5', label: '避開塑膠門浴室，選擇具實心門與對外窗房間並關門減緩煙霧', max: 5 },
    { id: 'H4_1', task: 'H4', dim: 'C1', label: '找到電話撥打 119 並清楚提供住宅地址與樓層', max: 5 },
    { id: 'H4_2', task: 'H4', dim: 'C5', label: '清楚說明所在房間位置、受困人數與火煙狀況', max: 10 },
    { id: 'H5_1', task: 'H5', dim: 'C4', label: '留在相對安全的關門空間等待救援，不冒險穿越濃煙', max: 10 },
    { id: 'H5_2', task: 'H5', dim: 'C5', label: '於對外窗邊適當揮動衣物或發出聲音示意位置', max: 5 }
  ]
};

// ============================================================================
// SIX-ITEM KNOWLEDGE QUIZ (INDEPENDENT 6-POINT SCALE, IDENTICAL FOR T1 & T2)
// ============================================================================
const KNOWLEDGE_QUIZ = [
  {
    id: 'Q1',
    question: '在教室或家中發現異常燒焦味、煙霧或火光時，第一步最正確的反應是什麼？',
    options: [
      '趕快收拾書包、手機與貴重物品再慢慢離開',
      '立即大聲提醒周圍人員、觸發警示並觀察安全路線逃生',
      '先衝進廁所找毛巾沾水，再回去看起火原因',
      '躲進衣櫃或床底下保持安靜等待火災自己熄滅'
    ],
    correctIndex: 1,
    explanation: '發現火災應立即警示周圍人員並啟動避難逃生，切勿因收拾物品、找濕毛巾或躲進衣櫃床底而延誤黃金逃生時間。'
  },
  {
    id: 'Q2',
    question: '打開房門準備逃生時，發現走廊已經充滿濃煙，下列哪一種做法最安全？',
    options: [
      '用濕毛巾摀住口鼻後，憋氣快速衝過濃煙區',
      '因為出口指示燈在濃煙那一側，所以必須硬闖過去',
      '切勿穿越濃煙，應立即尋找其他無煙安全路線；若無安全路線則退回相對安全空間關門並撥打 119',
      '原地站在濃煙走廊中大聲呼救直到有人來帶路'
    ],
    correctIndex: 2,
    explanation: '濃煙含有高溫與一氧化碳等劇毒氣體，濕毛巾無法過濾毒氣，絕對不可穿越濃煙；若所有逃生路線均受阻，應退入具對外窗與實心門的房間關門求援。'
  },
  {
    id: 'Q3',
    question: '在學校火災疏散時，你依序避開濃煙與倒塌雜物阻塞的走廊、壓低姿勢來到東側無煙樓梯口，卻發現多個班級同時匯集在樓梯轉角造成人多壅擠，後方有同學催促「快用跑的衝下去！」且前排有人差點跌倒。此時最正確的應變為何？',
    options: [
      '為了避免後方濃煙追上，緊貼前一位同學的肩膀快步小跑下樓，盡快清空樓梯轉角',
      '靠右扶穩樓梯扶手維持單排步行節奏、與前方同學保留半步緩衝空間，並提醒後方「不推擠、不奔跑」依序下樓',
      '既然東側樓梯人多壅擠，立刻帶頭轉身改搭旁邊無人排隊的無障礙電梯直達一樓操場',
      '在樓梯轉角原地停下腳步並舉起雙手阻擋整排人流，等樓下所有人都走光後再單獨下樓'
    ],
    correctIndex: 1,
    explanation: '東側樓梯無煙安全，遇到多班級匯集壅擠時，應靠右握好扶手、與前人保持安全步伐距離並有秩序步行下樓；快跑貼近、原地堵住人流或改搭電梯都會大幅增加跌倒踩踏與受困風險。'
  },
  {
    id: 'Q4',
    question: '在家中發現火災後，先從安全位置觀察住宅大門，發現玄關已被火煙阻斷無法通行，此時應該怎麼辦？',
    options: [
      '停止朝大門前進，冷靜轉向尋找其他安全逃生路線或相對安全的避難空間',
      '低頭閉眼直接衝過玄關火煙打開大門',
      '立刻跑進沒有對外窗且裝設塑膠門的浴室反鎖躲避',
      '打開所有房門讓濃煙流通散去'
    ],
    correctIndex: 0,
    explanation: '主要出口受阻時應立即停止前進，尋找替代逃生路徑；若無其他出口，應選擇有實心門及對外窗的房間關門避難，不可躲入易融化變形的塑膠門浴室。'
  },
  {
    id: 'Q5',
    question: '當所有向外逃生路線都遭火煙阻斷，退入相對安全的房間後，關於「關門」的正確觀念為何？',
    options: [
      '只要把門關上就百分之百安全，不需要撥打 119',
      '關門只能減緩濃煙與熱氣進入的速度，爭取救援時間，仍須立即撥打 119 並在窗邊示意位置',
      '所有材質的門（包含塑膠門與玻璃門）防火阻煙效果都完全一樣',
      '關門後應每隔十秒就開門查看走廊濃煙有沒有變少'
    ],
    correctIndex: 1,
    explanation: '關門能有效延緩煙霧與高溫侵入，但並非永久絕對安全；門的材質與門縫會影響阻煙時間，關門後必須立即通報 119 並向窗外示警。'
  },
  {
    id: 'Q6',
    question: '受困於相對安全空間並撥打 119 求助時，必須清楚向執勤員提供哪些關鍵資訊？',
    options: [
      '只需要說「快點來救我」就可以立刻掛斷電話',
      '住宅完整地址、所在樓層、具體受困房間位置、是否有人受困及目前火煙狀況',
      '只需要報出自己的學校班級與座號即可',
      '先打電話給同學聊天確認新聞有沒有報導再打 119'
    ],
    correctIndex: 1,
    explanation: '向 119 清楚說明地址、樓層、所在房間、受困人數與火煙情形，能幫助消防隊在抵達現場第一時間精準定位並展開救援。'
  }
];

// ============================================================================
// EIGHT SUPPLEMENTARY PRACTICE MODULES (UNNUMBERED OPTIONS, DYNAMIC TRACKING)
// ============================================================================
const SUPPLEMENTARY_PRACTICES = [
  {
    id: 'P1',
    title: '練習一：身上衣物著火處置',
    subtitle: '停・躺・滾（Stop, Drop, and Roll）',
    scenario: '實驗課或廚房意外導致衣角不慎起火燃燒，火苗正往上竄升！',
    hint: '切勿驚慌奔跑（風勢會助長火勢），請依正確生理防護順序操作。',
    steps: [
      {
        prompt: '第一步：發現身上衣物著火的瞬間，你應該先做什麼？',
        options: [
          { text: '立刻原地停止移動，絕對不奔跑', correct: true, feedback: '正確！奔跑會帶入大量空氣讓火勢更猛烈，必須第一時間停下來。' },
          { text: '快步跑向走廊盡頭的飲水機找水', correct: false, feedback: '錯誤！奔跑會產生氣流助長火焰燃燒，並讓火勢迅速蔓延到頭臉部。' },
          { text: '一邊揮舞雙手一邊大叫原地跳動', correct: false, feedback: '錯誤！揮手拍打與跳動會加速空氣對流，使火焰燒得更旺。' }
        ]
      },
      {
        prompt: '第二步：停止奔跑後，接下來該如何降低火焰往上燒到頭臉的風險？',
        options: [
          { text: '立即就地躺平在地面上', correct: true, feedback: '正確！躺平能阻止火焰向上竄燒至頭部與呼吸道。' },
          { text: '保持站立並把外套甩向空中', correct: false, feedback: '錯誤！站立時火焰會直接往上燒向臉部與氣管。' }
        ]
      },
      {
        prompt: '第三步：在地面準備翻滾滅火前，雙手與身體應該怎麼做？',
        options: [
          { text: '雙手摀住臉部保護眼睛與口鼻，並左右來回翻滾壓熄火焰', correct: true, feedback: '完全正確！雙手護臉可避免臉部與呼吸道灼傷，來回翻滾能隔絕氧氣熄滅火焰。' },
          { text: '雙手張開貼地支撐，只轉動頭部觀察火苗', correct: false, feedback: '錯誤！未保護臉部且未左右翻滾無法有效壓熄衣物上的火焰。' }
        ]
      }
    ],
    takeaway: '身上衣物著火口訣：「停（停止奔跑）、躺（立即躺平）、滾（雙手護臉左右翻滾）」。'
  },
  {
    id: 'P2',
    title: '練習二：浴室避難迷思與建築條件評估',
    subtitle: '為何不把躲進浴室當作通用避難策略',
    scenario: '住宅走廊已有濃煙，你正在評估眼前這間「浴室」是否適合作為避難空間。',
    hint: '請仔細檢查浴室的門板材質、排風口與對外窗條件。',
    steps: [
      {
        prompt: '觀察眼前浴室的門板與隔間，你發現它是常見的「PVC 塑膠門」，這在火災中有什麼危險？',
        options: [
          { text: '塑膠門遇高溫容易軟化融化變形，無法有效阻擋火焰與有毒濃煙', correct: true, feedback: '正確！住宅浴室多採用塑膠門，高溫下極易融毀失效，濃煙會長驅直入。' },
          { text: '塑膠門防水又氣密，能比實心木門承受更高溫度', correct: false, feedback: '錯誤！防水不等於防火，塑膠材質耐高溫能力極差。' }
        ]
      },
      {
        prompt: '再檢查浴室天花板與牆面，發現設有「塑膠抽風機通風管」且沒有對外救援陽台，這代表什麼？',
        options: [
          { text: '管道間與通風口可能成為濃煙竄入的途徑，且受困其中不易向外界呼救', correct: true, feedback: '正確！管道間與天花板通風口常會將他處濃煙引入浴室，造成嚴重嗆傷風險。' },
          { text: '打開抽風機就能把全棟大樓的濃煙全部抽光', correct: false, feedback: '錯誤！一般浴室抽風機無法排煙，反而會吸入管道間的熱煙。' }
        ]
      },
      {
        prompt: '綜合建築條件判斷，當無法向外逃生時，應該怎麼選擇避難空間？',
        options: [
          { text: '不把躲浴室當作通用策略，優先選擇具實心木門、無通風口直通火場且有對外窗的房間關門求援', correct: true, feedback: '觀念非常正確！應依實際門板材質、通風開口與對外求救條件選擇相對安全空間。' },
          { text: '不管任何建築結構，只要發生火災一律優先躲進浴室開水龍頭', correct: false, feedback: '錯誤！開水龍頭無法阻擋濃煙與一氧化碳，躲在塑膠門浴室極易發生危險。' }
        ]
      }
    ],
    takeaway: '浴室不是通用安全避難場所！塑膠門易融化、通風口易進煙，應優先尋找具實心門與對外窗的房間。'
  },
  {
    id: 'P3',
    title: '練習三：不浪費時間尋找濕毛巾',
    subtitle: '認識濃煙危害與黃金逃生優先順序',
    scenario: '警鈴大作、走廊尚未出現濃煙，你經過洗手台時看見一條毛巾，正在猶豫要不要停下來沾濕它。',
    hint: '思考濕毛巾能否過濾一氧化碳，以及停留沾水對逃生時間的影響。',
    steps: [
      {
        prompt: '關於「濕毛巾摀口鼻」在火災中的實際防護能力，下列哪項敘述符合現代消防安全知識？',
        options: [
          { text: '濕毛巾無法過濾一氧化碳等有毒氣體，也無法阻擋高溫濃煙，更不能當作穿越濃煙的保障', correct: true, feedback: '正確！火場頭號殺手是高溫與一氧化碳、氰化氫等毒氣，濕毛巾完全無法過濾毒氣。' },
          { text: '只要把毛巾沾得夠濕，就能安全無虞地穿越伸手不見五指的濃煙區', correct: false, feedback: '錯誤！這是危險迷思，穿越濃煙極易在幾秒內吸入劇毒熱氣而昏迷。' }
        ]
      },
      {
        prompt: '此刻通道仍清晰安全，你應該如何行動？',
        options: [
          { text: '不浪費時間尋找或沾濕毛巾，把握時間立即沿安全路線向下向外逃生', correct: true, feedback: '完全正確！火災應變以「及早發現、立即逃生」為最高原則，絕不為找濕毛巾延誤逃生。' },
          { text: '先排隊打開水龍頭把毛巾浸濕擰乾，再折疊成八層慢慢走', correct: false, feedback: '錯誤！火勢與煙霧擴散極快，停留找毛巾會白白浪費最寶貴的逃生秒數。' }
        ]
      }
    ],
    takeaway: '火場逃生「不找濕毛巾」！濕毛巾擋不住有毒氣體，趁無煙時立即撤離或關門避難才是關鍵。'
  },
  {
    id: 'P4',
    title: '練習四：關門阻隔煙霧與門材比較',
    subtitle: '不同門板結構的阻煙效果與安全界線',
    scenario: '你已撤離起火房間並退入避難室，現場有五種不同類型的門需要評估其阻煙延緩效果。',
    hint: '理解「關門能減緩煙霧擴散，但不代表絕對安全」。',
    steps: [
      {
        prompt: '離開起火房間時，在「不增加自身危險」的前提下應該怎麼做？',
        options: [
          { text: '隨手將起火房間的門關上，將火勢與濃煙限制在原房間內減緩擴散', correct: true, feedback: '正確！隨手關門能大幅延緩濃煙向走廊與其他樓層蔓延。' },
          { text: '故意把所有房門都敞開卡住，讓濃煙平均分散到整棟建築', correct: false, feedback: '錯誤！敞開房門會讓濃煙迅速灌滿走廊與樓梯間，切斷所有人的逃生路。' }
        ]
      },
      {
        prompt: '比較「甲種防火門」、「一般實心木門」、「塑膠門」、「玻璃門」與「門縫極大的門」，哪一組防護阻煙能力最差？',
        options: [
          { text: '塑膠門（易受熱融化）、玻璃門（易受熱破裂）與門縫過大的門（濃煙易從縫隙滲入）', correct: true, feedback: '正確！門的材質、結構完整度與門縫大小都會顯著影響阻煙時間。' },
          { text: '防火門與實心木門最容易在十秒內融化破裂', correct: false, feedback: '錯誤！防火門與厚實心木門具有較佳的耐火與阻煙延緩時間。' }
        ]
      },
      {
        prompt: '在避難空間關上實心木門後，你應該抱持什麼正確心態？',
        options: [
          { text: '關門只是爭取救援時間、減緩煙霧進入，並不代表百分之百安全，仍要立即打 119 並到窗邊求助', correct: true, feedback: '完全正確！任何門都有耐火極限，必須同步對外通報求援。' },
          { text: '關門後就已經完全安全，可以安心睡覺等明天早上再出來', correct: false, feedback: '錯誤！煙霧仍可能隨時間滲入或建築受損，必須立刻撥打 119 求助。' }
        ]
      }
    ],
    takeaway: '離開起火室隨手關門；避難時關門可減緩煙霧進入，但門的材質與門縫會影響效果，仍須立即求助。'
  },
  {
    id: 'P5',
    title: '練習五：初期火災評估與滅火器操作',
    subtitle: '安全前提確認與「拉・瞄・壓・掃」操作步驟',
    scenario: '教室角落垃圾桶剛起火，火勢比垃圾桶還小、室內幾乎無煙，且你身後就是暢通的教室出口。',
    hint: '先確認三大安全前提（初期小火、無濃煙、身後有退路），再依序操作滅火器。',
    steps: [
      {
        prompt: '拿起滅火器前，最重要的安全評估前提是什麼？',
        options: [
          { text: '確認火勢仍屬初期小火、現場無大量濃煙，且自己背對安全出口隨時可撤離', correct: true, feedback: '正確！若火勢已超過一人高或濃煙密布，絕對不可勉強滅火，應立即逃生。' },
          { text: '即使濃煙已經伸手不見五指，也要憋氣衝進火場中心把火撲滅', correct: false, feedback: '錯誤！濃煙與擴大火勢遠超滅火器能力範圍，應立即撤離並打 119。' }
        ]
      },
      {
        prompt: '確認符合初期滅火條件後，使用乾粉滅火器的正確連續動作順序為何？',
        options: [
          { text: '拉開安全插梢 → 握住皮管前端瞄準火源根部 → 用力壓下握把 → 左右移動掃射火焰根部', correct: true, feedback: '完全正確！「拉、瞄、壓、掃」且必須對準火焰「根部」燃料來源才能有效滅火。' },
          { text: '直接壓下握把 → 對著火焰最上方的煙霧噴射 → 最後再拔安全插梢', correct: false, feedback: '錯誤！未拔安全插梢無法壓下握把，且噴向煙霧頂端無法撲滅燃燒根部。' }
        ]
      },
      {
        prompt: '若噴射數秒後火勢沒有熄滅反而開始擴大、煙霧變濃，你該怎麼辦？',
        options: [
          { text: '立即放棄滅火、放下滅火器，轉身沿身後安全出口撤離並隨手關門、撥打 119', correct: true, feedback: '非常正確！人員生命安全永遠第一，絕不為了滅火而延誤逃生。' },
          { text: '原地死守到滅火器噴完為止，絕不後退', correct: false, feedback: '錯誤！滅火失敗時火勢會迅速擴大，必須立刻撤離。' }
        ]
      }
    ],
    takeaway: '滅火器僅限「初期小火、無濃煙、身後有退路」時使用；操作「拉、瞄、壓、掃」，火勢擴大立即撤離！'
  },
  {
    id: 'P6',
    title: '練習六：認識室內消防栓箱與安全界線',
    subtitle: '設備構造認識與國中生安全應變原則',
    scenario: '你在學校走廊牆面看見紅色的「室內消防栓箱」，上面標示著警鈴、水帶與瞄子。',
    hint: '了解室內消防栓的基本用途與操作風險，不鼓勵青少年在真實火場冒險自行操作。',
    steps: [
      {
        prompt: '室內消防栓箱內部主要包含哪些基本消防設備？',
        options: [
          { text: '消防水帶、瞄子（噴水嘴）以及控制出水的消防栓閥門', correct: true, feedback: '正確！箱內配置水帶與瞄子，連接建築物消防專用給水系統。' },
          { text: '急救藥箱、氧氣瓶與防毒面具', correct: false, feedback: '錯誤！室內消防栓箱是建築物固定式射水滅火設備。' }
        ]
      },
      {
        prompt: '關於國中生在真實火災現場面對「室內消防栓」的正確安全觀念為何？',
        options: [
          { text: '消防栓出水水壓極強、反作用力大，需受過訓練的人員雙人協同操作；學生遇到大火或濃煙應優先逃生並通知大人與消防隊', correct: true, feedback: '非常正確！不鼓勵學生在真實火災中自行操作不熟悉的高壓消防設備，應以自身安全疏散為優先。' },
          { text: '國中生應該單獨拉出消防水帶衝進濃煙教室裡面與大火搏鬥', correct: false, feedback: '錯誤！水帶強大水壓可能導致失控受傷，且濃煙環境極度危險，應交由受訓人員與消防員處理。' }
        ]
      }
    ],
    takeaway: '認識室內消防栓（水帶、瞄子、閥門），但因其水壓與反作用力強大，學生遇火災應優先安全疏散並求助。'
  },
  {
    id: 'P7',
    title: '練習七：電器設備及配電箱火災應變',
    subtitle: '帶電火災危險辨識與正確處置',
    scenario: '走廊牆邊的總電源「配電箱」發出噼啪火花聲，並冒出刺鼻焦煙與火苗！',
    hint: '帶電設備火災有高度感電風險，切勿直接潑水或徒手打開箱門。',
    steps: [
      {
        prompt: '發現配電箱或通電中的電器冒煙起火時，絕對不可做出下列哪項危險行為？',
        options: [
          { text: '直接拿水桶潑水滅火，或徒手觸摸、打開正在冒煙起火的金屬配電箱', correct: true, feedback: '完全正確！水會導電，對通電設備潑水或徒手碰觸配電箱會造成嚴重觸電危險！' },
          { text: '與配電箱保持安全距離並大聲提醒周圍同學遠離', correct: false, feedback: '這其實是正確的安全做法喔！請選出「絕對不可做的危險行為」。' }
        ]
      },
      {
        prompt: '面對正在冒煙起火的配電箱，國中生最安全正確的處理流程是什麼？',
        options: [
          { text: '保持安全距離、立即警示周圍人員遠離並撤離現場，通報師長、大人或撥打 119（帶電火災須由專業人員使用乾粉/二氧化碳等適用方式處置）', correct: true, feedback: '觀念完全正確！保持距離、警示撤離並通報專業人員是最安全的應變。' },
          { text: '找一把金屬螺絲起子撬開配電箱蓋子檢查哪一條電線燒斷', correct: false, feedback: '錯誤！金屬工具導電且配電箱內部有高壓電弧風險，絕對不可自行撬開。' }
        ]
      }
    ],
    takeaway: '電器與配電箱火災「不可直接潑水、不可徒手開啟」，應保持距離、警示周圍人員撤離並通報專業人員！'
  },
  {
    id: 'P8',
    title: '練習八：緩降機設備認識與使用限制',
    subtitle: '高樓層避難器具的基本認知與安全前提',
    scenario: '你在學校二樓靠窗牆邊看見一組「緩降機」避難設備與操作說明牌。',
    hint: '認識緩降機的基本結構，並了解它並非所有火災情境下的通用逃生方法。',
    steps: [
      {
        prompt: '緩降機主要由哪些組件構成，用來協助人員從高處緩慢下降至地面？',
        options: [
          { text: '固定架、調速器、繩索、安全帶（套於腋下胸口）及捲線盤', correct: true, feedback: '正確！調速器會利用離心力控制下降速度，使人員安全降至地面。' },
          { text: '充氣滑梯、降落傘與電動升降馬達', correct: false, feedback: '錯誤！緩降機是利用調速器與繩索安全帶進行重力緩降的設備。' }
        ]
      },
      {
        prompt: '關於緩降機在火災中的使用時機與限制，下列哪一項最正確？',
        options: [
          { text: '優先走無煙安全樓梯疏散；僅在樓梯受阻且緩降機位置無火煙、樓下地面淨空時才依說明使用，若設備周邊已有濃煙火勢不可冒險接近', correct: true, feedback: '非常正確！緩降機並非通用首選逃生方式，若周邊已有濃煙或火勢切勿強行接近操作。' },
          { text: '只要發生火災，就算旁邊安全樓梯完全沒有煙，也應該所有人排隊跳緩降機', correct: false, feedback: '錯誤！無煙安全樓梯能讓大量人員快速穩定疏散，遠比單人輪流操作緩降機安全快速。' }
        ]
      }
    ],
    takeaway: '樓梯無煙時優先走樓梯；緩降機非通用逃生首選，須確認周邊無濃煙火勢、樓下淨空並依「掛、丟、套、束、推」步驟操作。'
  }
];

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // ---------------- Auth & Database State ----------------
  const [user, setUser] = useState(null);
  const [dbRecords, setDbRecords] = useState([]);
  const [localSessionCache, setLocalSessionCache] = useState([]);
  const [syncStatus, setSyncStatus] = useState({ state: 'idle', message: '待同步' });
  const [gasWebhookUrl, setGasWebhookUrl] = useState('');

  // ---------------- 15-Step Research Workflow State ----------------
  const [step, setStep] = useState('home');
  const [practiceReturnStep, setPracticeReturnStep] = useState('home');

  // ---------------- Participant & Session Metadata ----------------
  const [participantId, setParticipantId] = useState('');
  const [measurementTime, setMeasurementTime] = useState('T1');
  const [sessionId, setSessionId] = useState('');
  const [sessionStartTime, setSessionStartTime] = useState('');
  const [sessionEndTime, setSessionEndTime] = useState('');

  // ---------------- Self-Efficacy State (4 Required Assessments) ----------------
  const [selfEfficacy, setSelfEfficacy] = useState({
    school_pre: null,
    school_post: null,
    home_pre: null,
    home_post: null
  });

  // ---------------- Formal Scoring & Behavioral Telemetry ----------------
  const [itemRecords, setItemRecords] = useState({});
  const [behaviorLogs, setBehaviorLogs] = useState([]);
  const [dangerZoneAttempts, setDangerZoneAttempts] = useState(0);
  const [homeBranch, setHomeBranch] = useState('B');
  const [schoolTimeSec, setSchoolTimeSec] = useState(0);
  const [homeTimeSec, setHomeTimeSec] = useState(0);

  // ---------------- Knowledge Quiz (6 items, 1 pt each) ----------------
  const [quizAnswers, setQuizAnswers] = useState({});

  // ---------------- Supplementary Practice Records (Separate from 100-pt score) ----------------
  const [practiceRecords, setPracticeRecords] = useState({});

  // ---------------- Researcher Admin State ----------------
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminErrorMsg, setAdminErrorMsg] = useState('');
  const [adminSearchId, setAdminSearchId] = useState('');
  const [selectedAdminSession, setSelectedAdminSession] = useState(null);

  // ---------------- Initialize Anonymous Auth & Firestore Listener ----------------
  useEffect(() => {
    let unsubscribeSnapshot = null;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Firebase Auth Error:', err);
      }
    };
    initAuth();

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const sessionsCol = collection(db, 'artifacts', appId, 'public', 'data', 'research_sessions');
        unsubscribeSnapshot = onSnapshot(
          sessionsCol,
          (snapshot) => {
            const list = [];
            snapshot.forEach((docSnap) => {
              list.push({ id: docSnap.id, ...docSnap.data() });
            });
            list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
            setDbRecords(list);
          },
          (error) => {
            console.error('Firestore Snapshot Error:', error);
          }
        );
      }
    });

    return () => {
      unsubAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, []);

  // ---------------- Start New Session (Isolated session_id) ----------------
  const startNewMeasurementSession = () => {
    const uniqueSess = `${participantId.trim()}_${measurementTime}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setSessionId(uniqueSess);
    setSessionStartTime(new Date().toISOString());
    setSessionEndTime('');
    setSelfEfficacy({ school_pre: null, school_post: null, home_pre: null, home_post: null });
    setItemRecords({});
    setBehaviorLogs([]);
    setDangerZoneAttempts(0);
    setSchoolTimeSec(0);
    setHomeTimeSec(0);
    setQuizAnswers({});
    setPracticeRecords({});
    setHomeBranch(Math.random() < 0.35 ? 'A' : 'B');
    setStep('tutorial');
  };

  // ---------------- Strict SCT First-Attempt Scoring Engine ----------------
  const recordAssessment = useCallback((itemId, isCorrect, choiceLabel, area = '') => {
    setItemRecords((prev) => {
      const existing = prev[itemId];
      const rubricItem = [...SCORING_RUBRIC.school, ...SCORING_RUBRIC.home].find((r) => r.id === itemId);
      const maxPts = rubricItem ? rubricItem.max : 0;

      if (!existing) {
        return {
          ...prev,
          [itemId]: {
            firstCorrect: isCorrect,
            lastCorrect: isCorrect,
            errors: isCorrect ? 0 : 1,
            retries: 0,
            firstChoice: choiceLabel,
            lastChoice: choiceLabel,
            score: isCorrect ? maxPts : 0
          }
        };
      } else {
        return {
          ...prev,
          [itemId]: {
            ...existing,
            lastCorrect: isCorrect,
            errors: isCorrect ? existing.errors : existing.errors + 1,
            retries: existing.retries + 1,
            lastChoice: choiceLabel
          }
        };
      }
    });

    setBehaviorLogs((prev) => [
      ...prev,
      {
        ts: new Date().toISOString(),
        area,
        action: `assess_${itemId}`,
        detail: choiceLabel,
        correct: isCorrect
      }
    ]);
  }, []);

  const logBehaviorEvent = useCallback((area, action, detail) => {
    setBehaviorLogs((prev) => [
      ...prev,
      { ts: new Date().toISOString(), area, action, detail }
    ]);
  }, []);

  // ---------------- Computed Formal Scores (School 100, Home 100, Overall Avg) ----------------
  const computedScores = useMemo(() => {
    const calcScenario = (rubricList) => {
      const dims = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
      const tasks = {};
      let total = 0;
      rubricList.forEach((item) => {
        const rec = itemRecords[item.id];
        const pts = rec ? rec.score : 0;
        dims[item.dim] = (dims[item.dim] || 0) + pts;
        tasks[item.task] = (tasks[item.task] || 0) + pts;
        total += pts;
      });
      return { dims, tasks, total };
    };

    const school = calcScenario(SCORING_RUBRIC.school);
    const home = calcScenario(SCORING_RUBRIC.home);
    const overall = Math.round(((school.total + home.total) / 2) * 10) / 10;

    const avgDims = {
      C1: Math.round(((school.dims.C1 + home.dims.C1) / 2) * 10) / 10,
      C2: Math.round(((school.dims.C2 + home.dims.C2) / 2) * 10) / 10,
      C3: Math.round(((school.dims.C3 + home.dims.C3) / 2) * 10) / 10,
      C4: Math.round(((school.dims.C4 + home.dims.C4) / 2) * 10) / 10,
      C5: Math.round(((school.dims.C5 + home.dims.C5) / 2) * 10) / 10
    };

    let quizScore = 0;
    KNOWLEDGE_QUIZ.forEach((q) => {
      if (quizAnswers[q.id] === q.correctIndex) quizScore += 1;
    });

    return { school, home, overall, avgDims, quizScore };
  }, [itemRecords, quizAnswers]);

  // ---------------- Save Complete Research Record to Firestore ----------------
  const saveResearchSessionToDb = async (overrideEndTime) => {
    if (!sessionId) return;
    const endIso = overrideEndTime || new Date().toISOString();
    setSessionEndTime(endIso);
    setSyncStatus({ state: 'saving', message: '正在儲存研究資料至資料庫...' });

    const totalItemErrors = Object.values(itemRecords).reduce((sum, r) => sum + (r?.errors || 0), 0);
    const totalPracticeErrors = Object.values(practiceRecords).reduce((sum, p) => sum + (p?.errors || 0), 0);
    const totalEscapeTimeSec = schoolTimeSec + homeTimeSec;

    const payload = {
      participant_id: participantId,
      session_id: sessionId,
      measurement_time: measurementTime,
      ...GAME_META,
      start_time: sessionStartTime,
      end_time: endIso,
      created_at: endIso,
      home_branch: homeBranch,
      self_efficacy: selfEfficacy,
      scores: {
        school_total: computedScores.school.total,
        home_total: computedScores.home.total,
        overall_capability: computedScores.overall,
        school_time_sec: schoolTimeSec,
        home_time_sec: homeTimeSec,
        total_escape_time_sec: totalEscapeTimeSec,
        school_dims: computedScores.school.dims,
        home_dims: computedScores.home.dims,
        avg_dims: computedScores.avgDims,
        school_tasks: computedScores.school.tasks,
        home_tasks: computedScores.home.tasks
      },
      item_records: itemRecords,
      total_item_errors: totalItemErrors,
      total_practice_errors: totalPracticeErrors,
      danger_zone_attempts: dangerZoneAttempts,
      behavior_logs: behaviorLogs.slice(-60),
      quiz: {
        answers: quizAnswers,
        score: computedScores.quizScore,
        max_score: 6
      },
      practice_records: practiceRecords,
      google_sheet_synced: false
    };

    setLocalSessionCache((prev) => {
      const filtered = prev.filter((item) => item.session_id !== sessionId);
      return [payload, ...filtered];
    });

    if (!user) {
      setSyncStatus({ state: 'saved', message: '已完成本機研究資料保存（離線模式）' });
      return;
    }

    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'research_sessions', sessionId);
      await setDoc(docRef, payload, { merge: true });
      setSyncStatus({ state: 'saved', message: '資料庫已成功永久存檔（session_id 獨立隔離）' });

      if (gasWebhookUrl.trim()) {
        try {
          await fetch(gasWebhookUrl.trim(), {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          setSyncStatus({ state: 'saved', message: '已存檔至資料庫並觸發 Google 試算表同步' });
        } catch (sheetErr) {
          console.warn('Google Sheet Sync Warning:', sheetErr);
        }
      }
    } catch (err) {
      console.error('Save Session Error:', err);
      setSyncStatus({ state: 'error', message: '雲端連線異常，已保留本機暫存，可點擊重新儲存' });
    }
  };

  // ---------------- Merge Firestore Records & Local Session Cache ----------------
  const allAvailableRecords = useMemo(() => {
    const map = new Map();
    localSessionCache.forEach((r) => {
      if (r?.session_id) map.set(r.session_id, r);
    });
    dbRecords.forEach((r) => {
      if (r?.session_id) map.set(r.session_id, r);
    });
    return Array.from(map.values()).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }, [dbRecords, localSessionCache]);

  // ---------------- T1 / T2 Longitudinal Pairing Helper ----------------
  const pairedComparison = useMemo(() => {
    if (!participantId) return null;
    const userSessions = allAvailableRecords.filter(
      (r) => (r.participant_id || '').toUpperCase() === participantId.toUpperCase()
    );
    const t1 = userSessions.find((r) => r.measurement_time === 'T1');
    const t2 = userSessions.find((r) => r.measurement_time === 'T2');
    return { t1, t2, count: userSessions.length };
  }, [allAvailableRecords, participantId]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Compact Research Header */}
      <header className="w-full bg-slate-900/95 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between z-30 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Flame className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-wide text-white leading-tight">
              國中火災逃生教育模擬遊戲
            </h1>
            <p className="text-xs text-slate-400 hidden sm:block">
              SCT 社會認知理論情境評量系統 v{GAME_META.game_version}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 text-xs sm:text-sm">
          {participantId && (
            <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-amber-300 font-mono">
              ID: {participantId} ({measurementTime})
            </span>
          )}

          {step !== 'home' && (
            <button
              onClick={() => setStep('home')}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title="返回首頁"
            >
              <Home className="w-4 h-4" />
              <span className="hidden md:inline">首頁</span>
            </button>
          )}

          <button
            onClick={() => setStep('lookup')}
            className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-sky-300 border border-sky-500/30 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">個人數據與錯題集</span>
            <span className="sm:hidden">錯題查詢</span>
          </button>

          <button
            onClick={() => setStep('admin')}
            className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-amber-400" />
            <span>研究者後台</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-2 sm:p-4 text-base">
        {step === 'home' && (
          <HomeScreen
            onStart={() => setStep('participant')}
            onOpenPractice={() => {
              setPracticeReturnStep('home');
              setStep('practice');
            }}
            onOpenLookup={() => setStep('lookup')}
            onOpenAdmin={() => setStep('admin')}
          />
        )}

        {step === 'participant' && (
          <ParticipantStep
            participantId={participantId}
            setParticipantId={setParticipantId}
            onNext={() => setStep('timepoint')}
            onBack={() => setStep('home')}
          />
        )}

        {step === 'timepoint' && (
          <TimepointStep
            participantId={participantId}
            measurementTime={measurementTime}
            setMeasurementTime={setMeasurementTime}
            existingRecords={allAvailableRecords.filter(
              (r) => (r.participant_id || '').toUpperCase() === participantId.toUpperCase()
            )}
            onNext={startNewMeasurementSession}
            onBack={() => setStep('participant')}
          />
        )}

        {step === 'tutorial' && (
          <TutorialScreen
            participantId={participantId}
            measurementTime={measurementTime}
            onNext={() => setStep('se_school_pre')}
          />
        )}

        {step === 'se_school_pre' && (
          <SelfEfficacyModal
            code="school_pre"
            stageTitle="學校火災情境 — 開始前評估（1/4）"
            stageDesc="接下來你將進入「學校教室與校園」模擬火災情境。在開始前，請評估你目前的信心程度："
            value={selfEfficacy.school_pre}
            onSubmit={(val) => {
              setSelfEfficacy((prev) => ({ ...prev, school_pre: val }));
              setStep('game_school');
            }}
          />
        )}

        {step === 'game_school' && (
          <SchoolSimulationStage
            recordAssessment={recordAssessment}
            logBehaviorEvent={logBehaviorEvent}
            setDangerZoneAttempts={setDangerZoneAttempts}
            practiceRecords={practiceRecords}
            setPracticeRecords={setPracticeRecords}
            escapeTimeSec={schoolTimeSec}
            setEscapeTimeSec={setSchoolTimeSec}
            onCompleteStage={() => setStep('se_school_post')}
          />
        )}

        {step === 'se_school_post' && (
          <SelfEfficacyModal
            code="school_post"
            stageTitle="學校火災情境 — 結束後評估（2/4）"
            stageDesc="你已完成學校火災情境的逃生挑戰！經歷剛剛的體驗後，請再次評估你現在的信心程度："
            value={selfEfficacy.school_post}
            onSubmit={(val) => {
              setSelfEfficacy((prev) => ({ ...prev, school_post: val }));
              setStep('se_home_pre');
            }}
          />
        )}

        {step === 'se_home_pre' && (
          <SelfEfficacyModal
            code="home_pre"
            stageTitle="住宅火災情境 — 開始前評估（3/4）"
            stageDesc="接下來你將進入「兩層樓住宅」模擬火災情境。在開始前，請評估你目前的信心程度："
            value={selfEfficacy.home_pre}
            onSubmit={(val) => {
              setSelfEfficacy((prev) => ({ ...prev, home_pre: val }));
              setStep('game_home');
            }}
          />
        )}

        {step === 'game_home' && (
          <HomeSimulationStage
            homeBranch={homeBranch}
            recordAssessment={recordAssessment}
            logBehaviorEvent={logBehaviorEvent}
            setDangerZoneAttempts={setDangerZoneAttempts}
            practiceRecords={practiceRecords}
            setPracticeRecords={setPracticeRecords}
            escapeTimeSec={homeTimeSec}
            setEscapeTimeSec={setHomeTimeSec}
            onCompleteStage={() => setStep('se_home_post')}
          />
        )}

        {step === 'se_home_post' && (
          <SelfEfficacyModal
            code="home_post"
            stageTitle="住宅火災情境 — 結束後評估（4/4）"
            stageDesc="你已完成住宅火災情境的應變挑戰！請評估你現在對於火災發生時做出正確應變的信心程度："
            value={selfEfficacy.home_post}
            onSubmit={(val) => {
              setSelfEfficacy((prev) => ({ ...prev, home_post: val }));
              setStep('results');
            }}
          />
        )}

        {step === 'results' && (
          <ResultsScreen
            participantId={participantId}
            measurementTime={measurementTime}
            computedScores={computedScores}
            selfEfficacy={selfEfficacy}
            itemRecords={itemRecords}
            dangerZoneAttempts={dangerZoneAttempts}
            schoolTimeSec={schoolTimeSec}
            homeTimeSec={homeTimeSec}
            pairedComparison={pairedComparison}
            onNext={() => setStep('quiz')}
          />
        )}

        {step === 'quiz' && (
          <KnowledgeQuizScreen
            quizAnswers={quizAnswers}
            setQuizAnswers={setQuizAnswers}
            onNext={() => {
              setPracticeReturnStep('complete');
              setStep('practice');
            }}
          />
        )}

        {step === 'practice' && (
          <SupplementaryPracticeHub
            practiceRecords={practiceRecords}
            setPracticeRecords={setPracticeRecords}
            isFormalFlow={practiceReturnStep === 'complete'}
            onFinish={async () => {
              if (practiceReturnStep === 'complete') {
                await saveResearchSessionToDb();
                setStep('complete');
              } else {
                setStep('home');
              }
            }}
          />
        )}

        {step === 'complete' && (
          <CompletionScreen
            participantId={participantId}
            sessionId={sessionId}
            measurementTime={measurementTime}
            computedScores={computedScores}
            selfEfficacy={selfEfficacy}
            practiceRecords={practiceRecords}
            schoolTimeSec={schoolTimeSec}
            homeTimeSec={homeTimeSec}
            syncStatus={syncStatus}
            onRetrySave={() => saveResearchSessionToDb(sessionEndTime || new Date().toISOString())}
            onOpenLookup={() => setStep('lookup')}
            onReturnHome={() => setStep('home')}
          />
        )}

        {step === 'lookup' && (
          <ParticipantLookupScreen
            initialParticipantId={participantId}
            records={allAvailableRecords}
            onBackHome={() => setStep('home')}
          />
        )}

        {step === 'admin' && (
          <AdminDashboardScreen
            unlocked={adminUnlocked}
            passwordInput={adminPasswordInput}
            setPasswordInput={setAdminPasswordInput}
            errorMsg={adminErrorMsg}
            onUnlock={() => {
              if (adminPasswordInput === '2026' || adminPasswordInput === 'admin') {
                setAdminUnlocked(true);
                setAdminErrorMsg('');
              } else {
                setAdminErrorMsg('管理密碼錯誤（預設研究測試密碼：2026）');
              }
            }}
            records={allAvailableRecords}
            searchId={adminSearchId}
            setSearchId={setAdminSearchId}
            selectedSession={selectedAdminSession}
            setSelectedSession={setSelectedAdminSession}
            gasWebhookUrl={gasWebhookUrl}
            setGasWebhookUrl={setGasWebhookUrl}
            onBackHome={() => setStep('home')}
          />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// MODULE 1: HOME SCREEN & PARTICIPANT / TIMEPOINT IDENTIFICATION
// ============================================================================
function HomeScreen({ onStart, onOpenPractice, onOpenLookup, onOpenAdmin }) {
  return (
    <div className="w-full max-w-5xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-300 text-sm font-semibold">
            <Sparkles className="w-4 h-4" />
            <span>國中一年級防災教育 × 2.5D 情境式模擬研究平台</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
            觀察火煙、冷靜判斷、
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">
              做出最安全的逃生行動
            </span>
          </h2>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            本遊戲依據<strong className="text-white">社會認知理論（Social Cognitive Theory）</strong>與臺灣消防安全指引設計。你將實際操控角色穿梭於「兩層樓學校」與「兩層樓住宅」場景，透過觀察煙霧流向、選擇逃生路線、操作消防與求助設備，培養真實火災應變能力。
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3.5">
              <div className="text-orange-400 font-bold text-base">🏫 學校情境</div>
              <div className="text-slate-400 text-sm mt-1">教室・走廊・樓梯・操場集結</div>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3.5">
              <div className="text-amber-400 font-bold text-base">🏠 住宅情境</div>
              <div className="text-slate-400 text-sm mt-1">大門觀察・關門避難・119求助</div>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
              <div className="text-emerald-400 font-bold text-base">🧯 8大實作練習</div>
              <div className="text-slate-400 text-sm mt-1">滅火器・緩降機・停躺滾・防煙</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <button
              onClick={onStart}
              className="px-7 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white font-bold text-lg shadow-lg shadow-orange-600/30 flex items-center gap-2.5 transition transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>開始正式評量遊戲</span>
            </button>

            <button
              onClick={onOpenPractice}
              className="px-5 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-base flex items-center gap-2 transition cursor-pointer"
            >
              <BookOpen className="w-5 h-5 text-teal-400" />
              <span>獨立補充練習專區</span>
            </button>

            <button
              onClick={onOpenLookup}
              className="px-5 py-4 rounded-2xl bg-sky-950/70 hover:bg-sky-900/80 text-sky-200 border border-sky-500/40 font-semibold text-base flex items-center gap-2 transition cursor-pointer"
            >
              <Search className="w-5 h-5 text-sky-400" />
              <span>個人編號查詢與錯題集</span>
            </button>
          </div>
        </div>

        {/* Visual Scenario Preview Card */}
        <div className="lg:col-span-5 bg-slate-950/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-sm font-bold text-slate-300 flex items-center gap-2">
              <Layers className="w-4 h-4 text-orange-400" />
              完整研究施測流程（15 步驟）
            </span>
          </div>
          <ol className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-orange-400 font-bold text-xs flex items-center justify-center">1</span>
              <span>輸入參與者編號（Participant ID）與 T1 / T2</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-orange-400 font-bold text-xs flex items-center justify-center">2</span>
              <span>學校情境（開始前自信度 → S1–S5 任務 → 結束後自信度）</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-orange-400 font-bold text-xs flex items-center justify-center">3</span>
              <span>住宅情境（開始前自信度 → H1–H5 任務 → 結束後自信度）</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-orange-400 font-bold text-xs flex items-center justify-center">4</span>
              <span>五大構面能力成績單（100 分制）與六題知識測驗</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-orange-400 font-bold text-xs flex items-center justify-center">5</span>
              <span>完成補充練習與自動同步研究資料庫</span>
            </li>
          </ol>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>資料匿名保護（無需填寫姓名）</span>
            <button onClick={onOpenAdmin} className="text-slate-400 hover:text-amber-400 underline cursor-pointer">
              研究者登入
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ParticipantStep({ participantId, setParticipantId, onNext, onBack }) {
  const valid = participantId.trim().length >= 2;
  return (
    <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center">
          <UserCheck className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange-400">步驟 2 / 15</span>
          <h2 className="text-2xl font-bold text-white">輸入參與者編號（Participant ID）</h2>
        </div>
      </div>

      <p className="text-slate-300 text-base leading-relaxed">
        為保護個人隱私，本系統<strong className="text-white">不收集真實姓名</strong>。請輸入老師或研究人員發給你的專屬參與者編號（例如：<code className="text-amber-300 bg-slate-800 px-1.5 py-0.5 rounded">S0101</code> 或 <code className="text-amber-300 bg-slate-800 px-1.5 py-0.5 rounded">P025</code>），用於配對你的前後測學習成效與查詢專屬錯題集。
      </p>

      <div>
        <label className="block text-sm font-semibold text-slate-300 mb-2">參與者編號（Participant ID）</label>
        <input
          type="text"
          value={participantId}
          onChange={(e) => setParticipantId(e.target.value.toUpperCase())}
          placeholder="請輸入編號，例如：S0101"
          className="w-full px-4 py-3.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-orange-500 focus:outline-none text-white font-mono text-xl tracking-wider"
          maxLength={24}
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-base font-medium cursor-pointer"
        >
          返回首頁
        </button>
        <button
          disabled={!valid}
          onClick={onNext}
          className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-base flex items-center gap-2 transition cursor-pointer"
        >
          <span>下一步：選擇測量時間</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function TimepointStep({ participantId, measurementTime, setMeasurementTime, existingRecords, onNext, onBack }) {
  return (
    <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
          <Clock className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">步驟 3 / 15</span>
          <h2 className="text-2xl font-bold text-white">選擇本次測量時間點（T1 或 T2）</h2>
        </div>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-400">目前參與者編號</div>
          <div className="text-xl font-mono font-bold text-amber-300">{participantId}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">歷史已完成筆數</div>
          <div className="text-base font-bold text-slate-200">{existingRecords.length} 筆（獨立 session 儲存不覆蓋）</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => setMeasurementTime('T1')}
          className={`p-5 rounded-2xl border-2 text-left transition cursor-pointer ${
            measurementTime === 'T1'
              ? 'bg-orange-500/15 border-orange-500 text-white shadow-lg shadow-orange-500/10'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
          }`}
        >
          <div className="text-2xl font-extrabold text-orange-400">T1 前測</div>
          <div className="text-base font-bold mt-1 text-white">第一次正式測量</div>
          <p className="text-sm text-slate-400 mt-2">課程教學或訓練介入前的基準能力與自我效能評估。</p>
        </button>

        <button
          onClick={() => setMeasurementTime('T2')}
          className={`p-5 rounded-2xl border-2 text-left transition cursor-pointer ${
            measurementTime === 'T2'
              ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
          }`}
        >
          <div className="text-2xl font-extrabold text-emerald-400">T2 後測</div>
          <div className="text-base font-bold mt-1 text-white">第二次正式測量</div>
          <p className="text-sm text-slate-400 mt-2">使用完全相同的正式評分任務與規則進行縱貫配對比較。</p>
        </button>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-base font-medium cursor-pointer"
        >
          修改編號
        </button>
        <button
          onClick={onNext}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white font-bold text-base flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <span>建立獨立測量場次並繼續</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function TutorialScreen({ participantId, measurementTime, onNext }) {
  return (
    <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange-400">步驟 4 / 15</span>
          <h2 className="text-2xl font-bold text-white mt-0.5">操作方式與情境規則說明</h2>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-800 text-sm font-mono text-amber-300">
          {participantId} ・ {measurementTime}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="text-orange-400 font-bold text-base flex items-center gap-2">
            <Compass className="w-5 h-5" />
            <span>電腦鍵盤操作</span>
          </div>
          <ul className="text-sm text-slate-300 space-y-2">
            <li>• <strong className="text-white">方向鍵 ↑ ↓ ← →</strong>（或 WASD）：控制角色向四個方向移動。</li>
            <li>• <strong className="text-white">E 鍵 / 空白鍵</strong>：靠近門、警報器、電話或人物時互動。</li>
            <li>• <strong className="text-white">C 鍵 / Shift</strong>：切換「低姿勢蹲低」避開上方輕微煙霧。</li>
          </ul>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="text-emerald-400 font-bold text-base flex items-center gap-2">
            <Compass className="w-5 h-5" />
            <span>手機與平板觸控操作</span>
          </div>
          <ul className="text-sm text-slate-300 space-y-2">
            <li>• <strong className="text-white">左下角虛擬方向鍵（D-pad）</strong>：按住持續移動，放開停止。</li>
            <li>• <strong className="text-white">右下角「互動」與「低姿勢」按鈕</strong>：接近物件時點擊執行動作。</li>
          </ul>
        </div>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-1.5 text-sm text-amber-200">
        <div className="font-bold text-base text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          <span>重要評分與觀察提醒</span>
        </div>
        <p>1. 請先觀察環境中的火焰、煙霧濃淡、出口標誌與人物提示，再決定移動方向。</p>
        <p>2. 系統會記錄你<strong>第一次做出的判斷</strong>作為正式能力分數；若操作錯誤，閱讀提示後仍可重新調整並完成任務。</p>
        <p>3. 場景中設有發光的「補充練習」圖示，點擊體驗時逃生計時器會自動暫停，且不影響正式總分。</p>
      </div>

      <div className="flex justify-end">
        <button
          onClick={onNext}
          className="px-7 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-base flex items-center gap-2 shadow-lg transition cursor-pointer"
        >
          <span>我已了解操作方式，進入自我效能評估</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 8: SELF-EFFICACY ASSESSMENT (4 EXACT CHECKPOINTS, 1-5 STARS)
// ============================================================================
function SelfEfficacyModal({ code, stageTitle, stageDesc, value, onSubmit }) {
  const [selected, setSelected] = useState(value || 0);

  const starLabels = [
    { stars: 1, label: '1 星：完全沒有信心' },
    { stars: 2, label: '2 星：比較沒有信心' },
    { stars: 3, label: '3 星：普通' },
    { stars: 4, label: '4 星：有信心' },
    { stars: 5, label: '5 星：非常有信心' }
  ];

  return (
    <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="space-y-1.5">
        <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold">
          自我效能評估・代碼：{code}
        </span>
        <h2 className="text-2xl font-bold text-white">{stageTitle}</h2>
        <p className="text-slate-300 text-base">{stageDesc}</p>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 text-center space-y-5">
        <p className="text-xl font-bold text-amber-300">
          「你有多大的信心，認為自己能夠在火災發生時做出正確的應變？」
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
          {starLabels.map((item) => {
            const active = selected === item.stars;
            return (
              <button
                key={item.stars}
                onClick={() => setSelected(item.stars)}
                className={`px-4 py-3.5 rounded-2xl border-2 transition flex flex-col items-center min-w-[115px] cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 scale-105 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xl tracking-tighter">
                  {'★'.repeat(item.stars)}
                  <span className="text-slate-700">{'★'.repeat(5 - item.stars)}</span>
                </div>
                <span className="text-xs sm:text-sm font-semibold mt-1.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          disabled={!selected}
          onClick={() => onSubmit(selected)}
          className="px-7 py-3.5 rounded-2xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-base flex items-center gap-2 shadow-lg transition cursor-pointer"
        >
          <span>確認送出並繼續</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// SHARED VIRTUAL D-PAD & TOUCH CONTROLS OVERLAY
// ============================================================================
function GameControlsOverlay({ keysRef, crouching, onToggleCrouch, onTriggerInteract, nearbyObj }) {
  const [activeDir, setActiveDir] = useState(null);

  const setDirState = (dir, isPressed) => {
    keysRef.current[dir] = isPressed;
    setActiveDir(isPressed ? dir : null);
  };

  const bindHold = (dir) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (_) {}
      setDirState(dir, true);
    },
    onPointerUp: (e) => {
      e.preventDefault();
      setDirState(dir, false);
    },
    onPointerCancel: () => setDirState(dir, false),
    onLostPointerCapture: () => setDirState(dir, false)
  });

  return (
    <div className="flex items-center justify-between gap-3 pt-2 px-1 touch-none">
      {/* Virtual D-Pad for Mobile / Tablet */}
      <div className="grid grid-cols-3 gap-1.5 w-40 select-none">
        <div />
        <button
          type="button"
          {...bindHold('ArrowUp')}
          className={`h-12 rounded-xl border font-bold text-lg flex items-center justify-center shadow transition cursor-pointer ${
            activeDir === 'ArrowUp'
              ? 'bg-orange-500 border-orange-300 text-slate-950 scale-95'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
          }`}
          aria-label="向上移動"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          {...bindHold('ArrowLeft')}
          className={`h-12 rounded-xl border font-bold text-lg flex items-center justify-center shadow transition cursor-pointer ${
            activeDir === 'ArrowLeft'
              ? 'bg-orange-500 border-orange-300 text-slate-950 scale-95'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
          }`}
          aria-label="向左移動"
        >
          ◀
        </button>
        <button
          type="button"
          {...bindHold('ArrowDown')}
          className={`h-12 rounded-xl border font-bold text-lg flex items-center justify-center shadow transition cursor-pointer ${
            activeDir === 'ArrowDown'
              ? 'bg-orange-500 border-orange-300 text-slate-950 scale-95'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
          }`}
          aria-label="向下移動"
        >
          ▼
        </button>
        <button
          type="button"
          {...bindHold('ArrowRight')}
          className={`h-12 rounded-xl border font-bold text-lg flex items-center justify-center shadow transition cursor-pointer ${
            activeDir === 'ArrowRight'
              ? 'bg-orange-500 border-orange-300 text-slate-950 scale-95'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
          }`}
          aria-label="向右移動"
        >
          ▶
        </button>
      </div>

      {/* Center Status Hint */}
      <div className="hidden md:flex flex-col items-center text-sm text-slate-400">
        <span>電腦操作：方向鍵移動 ・ E / 空白鍵互動 ・ C 切換低姿勢</span>
        <span className="text-slate-300 mt-0.5 font-medium">
          {nearbyObj ? `前方可互動：【${nearbyObj.label}】` : '請移動角色觀察火煙與出口標誌'}
        </span>
      </div>

      {/* Right Action Buttons (Crouch + Interact) */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleCrouch}
          className={`px-4 py-3.5 rounded-2xl border font-bold text-sm sm:text-base transition cursor-pointer ${
            crouching
              ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/20'
              : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
          }`}
        >
          {crouching ? '🧎 低姿勢中 (C)' : '🧍 切換低姿勢 (C)'}
        </button>

        <button
          type="button"
          disabled={!nearbyObj}
          onClick={onTriggerInteract}
          className={`px-5 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition flex items-center gap-2 cursor-pointer ${
            nearbyObj
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25 animate-pulse'
              : 'bg-slate-800/60 text-slate-500 border border-slate-800 cursor-not-allowed'
          }`}
        >
          <span>{nearbyObj ? `互動：${nearbyObj.label}` : '靠近物件互動 (E)'}</span>
        </button>
      </div>
    </div>
  );
}

function formatDuration(totalSec) {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ============================================================================
// MODULE 5: SCHOOL 2.5D SIMULATION STAGE (S1-S5 + Clutter Detour + Crowded Stairs)
// ============================================================================
function SchoolSimulationStage({
  recordAssessment,
  logBehaviorEvent,
  setDangerZoneAttempts,
  practiceRecords,
  setPracticeRecords,
  escapeTimeSec,
  setEscapeTimeSec,
  onCompleteStage
}) {
  const canvasRef = useRef(null);
  const keysRef = useRef({});
  const inDangerContactRef = useRef(false);
  const lastNearbyIdRef = useRef(null);

  const playerRef = useRef({
    x: 255,
    y: 415,
    r: 15,
    speed: 3.2,
    facing: 'right',
    crouching: false,
    moving: false
  });

  const [crouching, setCrouching] = useState(false);
  const [taskPhase, setTaskPhase] = useState('S1'); // S1 -> S2 -> S3 -> S4 -> S5
  const [s1ObservedFire, setS1ObservedFire] = useState(false);
  const [s1Alerted, setS1Alerted] = useState(false);
  const [s2ObservedDoor, setS2ObservedDoor] = useState(false);
  const [classroomDoorClosed, setClassroomDoorClosed] = useState(false);
  const [s3SafeCorridorChosen, setS3SafeCorridorChosen] = useState(false);
  const [s3LowPosturePassed, setS3LowPosturePassed] = useState(false);
  const [s3ClutterChecked, setS3ClutterChecked] = useState(false);
  const [s5ExitPassed, setS5ExitPassed] = useState(false);
  const [floorLevel, setFloorLevel] = useState(2); // 2 = 2F Classroom & Corridor, 1 = 1F Lobby & Playground

  // Multi-attempt branch decision modal for School
  const [schoolBranchModal, setSchoolBranchModal] = useState(null);
  const [branchWrongFeedback, setBranchWrongFeedback] = useState('');
  const [branchWrongIdx, setBranchWrongIdx] = useState(null);

  // In-scene supplementary practice modal (pauses escape timer)
  const [activeInScenePracticeId, setActiveInScenePracticeId] = useState(null);

  const [nearbyObj, setNearbyObj] = useState(null);
  const [feedbackToast, setFeedbackToast] = useState(null);

  const paused = Boolean(schoolBranchModal || activeInScenePracticeId);

  const showFeedback = useCallback((type, title, text) => {
    setFeedbackToast({ type, title, text, id: Date.now() });
  }, []);

  useEffect(() => {
    playerRef.current.crouching = crouching;
  }, [crouching]);

  // Real-time escape timer (auto-pauses during modals)
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setEscapeTimeSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, setEscapeTimeSec]);

  const openSchoolBranch = useCallback((config) => {
    keysRef.current = {};
    setBranchWrongFeedback('');
    setBranchWrongIdx(null);
    setSchoolBranchModal(config);
  }, []);

  const onOpenInScenePractice = useCallback((practiceId) => {
    keysRef.current = {};
    logBehaviorEvent(`school_${floorLevel}F`, 'open_in_scene_practice', practiceId);
    setPracticeRecords((prev) => ({
      ...prev,
      [practiceId]: {
        ...(prev[practiceId] || {}),
        triggeredInScene: true
      }
    }));
    setActiveInScenePracticeId(practiceId);
  }, [floorLevel, logBehaviorEvent, setPracticeRecords]);

  // Keyboard Listeners (Supports both e.code & e.key so Chinese IME never blocks movement)
  useEffect(() => {
    const normalizeKey = (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') return 'ArrowUp';
      if (e.code === 'ArrowDown' || e.code === 'KeyS') return 'ArrowDown';
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') return 'ArrowLeft';
      if (e.code === 'ArrowRight' || e.code === 'KeyD') return 'ArrowRight';
      if (e.code === 'KeyC' || e.key === 'Shift') return 'c';
      if (e.code === 'KeyE' || e.code === 'Space') return 'e';
      return e.key;
    };

    const handleKeyDown = (e) => {
      const k = normalizeKey(e);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k) || e.code === 'Space') {
        e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === 'c' && !paused) {
        setCrouching((prev) => !prev);
      }
      if (k === 'e' && !paused && nearbyObj) {
        nearbyObj.onInteract();
      }
    };
    const handleKeyUp = (e) => {
      const k = normalizeKey(e);
      keysRef.current[k] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [nearbyObj, paused]);

  // 11-Step School Mainline Progress Checklist
  const schoolProgressSteps = [
    { label: '1.觀察火源', done: s1ObservedFire },
    { label: '2.通報師長', done: s1Alerted },
    { label: '3.門邊煙霧', done: s2ObservedDoor },
    { label: '4.隨手關門', done: classroomDoorClosed },
    { label: '5.選對方向', done: s3SafeCorridorChosen },
    { label: '6.雜物折返', done: s3ClutterChecked || s3LowPosturePassed },
    { label: '7.低姿勢', done: s3LowPosturePassed },
    { label: '8.選安全梯', done: floorLevel === 1 },
    { label: '9.壅擠不推', done: floorLevel === 1 },
    { label: '10.出大門', done: s5ExitPassed },
    { label: '11.操場通報', done: false }
  ];

  // Current Task Prompt Banner
  const taskPrompts = {
    S1: {
      code: 'S1 火災辨識與通報（20分）',
      hint: '教室後方書櫃旁出現異常火花與焦煙！請先觀察火源徵兆，並立即提醒陳老師與按壓警鈴通報。'
    },
    S2: {
      code: 'S2 教室內初步應變（20分）',
      hint: '準備離開教室！請先在門內側觀察門外走廊煙霧狀況並做出逃生判斷，跨出門後再隨手關門離開。'
    },
    S3: {
      code: 'S3 走廊煙霧、雜物阻塞改道與低姿勢逃生（30分）',
      hint: '觀察走廊左右煙霧與前方路況！若上方通道遇倒塌雜物阻塞，請回頭改走下方走廊並切換「低姿勢 (C)」通過。'
    },
    S4: {
      code: 'S4 樓梯安全選擇與人多壅擠應變（10分）',
      hint: '在東側樓梯口確認無煙安全樓梯，並冷靜應對多班級匯集的壅擠人流，有秩序步行疏散至 1 樓。'
    },
    S5: {
      code: 'S5 戶外集合與後續應變（20分）',
      hint: '通過 1 樓穿堂大門出口前往戶外操場指定集合地點向林老師報到，切勿返回火場並通報受困同學。'
    }
  };

  // Interactive Objects per Floor (Including 4 Embedded Supplementary Hotspots)
  const interactiveObjects = useMemo(() => {
    if (floorLevel === 2) {
      return [
        {
          id: 'fire_origin',
          x: 105, y: 125, w: 68, h: 68,
          label: '觀察後方異常焦煙與火花',
          onInteract: () => {
            setS1ObservedFire(true);
            recordAssessment('S1_1', true, '主動觀察並辨識教室後方異常火煙徵兆', 'school_2F');
            showFeedback('info', '已辨識火災徵兆！(+10分)', '教室後方電線走火冒出焦煙！請立即前往教室前方提醒陳老師並啟動通報。');
          }
        },
        {
          id: 'teacher_alert',
          x: 385, y: 145, w: 66, h: 72,
          label: '向陳老師通報並啟動警鈴',
          onInteract: () => {
            if (!s1ObservedFire) {
              setS1ObservedFire(true);
              recordAssessment('S1_1', true, '通報同時確認火源異常徵兆', 'school_2F');
            }
            setS1Alerted(true);
            recordAssessment('S1_2', true, '立即提醒陳老師並觸發火警通報', 'school_2F');
            setTaskPhase('S2');
            showFeedback('success', 'S1 通報完成！(+10分)', '陳老師已啟動全校警報並引導疏散！現在請先到教室門邊觀察門外煙霧，切勿回頭收拾書包。');
          }
        },
        {
          id: 'backpack_distractor',
          x: 165, y: 315, w: 54, h: 48,
          label: '返回座位收拾書包與水壺',
          onInteract: () => {
            recordAssessment('S2_1', false, '嘗試返回座位收拾個人書包物品', 'school_2F');
            showFeedback('error', '錯誤觀念：不可收拾物品！', '火災發生時生命安全第一，收拾書包或水壺會嚴重延誤寶貴逃生時間！請直接前往教室門邊觀察路線。');
          }
        },
        {
          id: 'classroom_door_check',
          x: 425, y: 270, w: 56, h: 95,
          label: s2ObservedDoor ? '再次檢視教室門與走廊路線' : '觀察教室門與門外走廊煙霧狀況',
          onInteract: () => {
            openSchoolBranch({
              badge: 'S2 教室門安全與撤離決策',
              title: '準備離開教室，請觀察門外走廊煙霧並決定行動',
              scenarioText: '你來到教室門內側，透過門窗觀察發現「左側走廊有濃煙湧出，但右側走廊清晰可見出口標誌」。此時你應該怎麼做？',
              options: [
                {
                  label: '確認右側走廊可安全通行，立即帶領同學離開教室並隨手關門阻緩煙霧',
                  isCorrect: true,
                  targetItemId: 'S2_1',
                  action: () => {
                    if (!s1Alerted) {
                      setS1ObservedFire(true);
                      setS1Alerted(true);
                      recordAssessment('S1_1', true, '撤離前確認火災徵兆', 'school_2F');
                      recordAssessment('S1_2', true, '隨同師生啟動疏散通報', 'school_2F');
                    }
                    setS2ObservedDoor(true);
                    recordAssessment('S2_1', true, '觀察確認門外煙霧狀況，不浪費時間收拾物品', 'school_2F');
                    setSchoolBranchModal(null);
                    showFeedback('success', 'S2 門外觀察正確！(+10分)', '確認右側走廊安全！請跨出教室門後在門外側隨手關門，並依走廊煙霧選擇逃生方向。');
                  }
                },
                {
                  label: '先回座位把書包、平板電腦與外套全部收齊再出門',
                  isCorrect: false,
                  targetItemId: 'S2_1',
                  feedback: '火災時絕對不可為了收拾書包或貴重物品而延誤逃生，濃煙擴散速度遠超想像！'
                },
                {
                  label: '先跑到教室後方洗手台排隊找毛巾沾濕再決定要不要出去',
                  isCorrect: false,
                  targetItemId: 'S2_1',
                  feedback: '濕毛巾無法過濾有毒氣體，且找毛巾會白白浪費黃金逃生時間！'
                }
              ]
            });
          }
        },
        {
          id: 'classroom_door_close',
          x: 482, y: 270, w: 52, h: 95,
          label: classroomDoorClosed ? '教室門已關閉（阻緩煙霧）' : '跨出後隨手關閉教室門',
          onInteract: () => {
            if (!s2ObservedDoor) {
              setS2ObservedDoor(true);
              recordAssessment('S2_1', true, '離開前確認門外煙霧狀態', 'school_2F');
            }
            setClassroomDoorClosed(true);
            recordAssessment('S2_2', true, '離開起火教室後於安全前提下隨手關門', 'school_2F');
            setTaskPhase('S3');
            showFeedback('success', 'S2 隨手關門完成！(+10分)', '你已關上起火教室門減緩煙霧擴散！現在請觀察走廊左右兩側煙霧並選擇安全方向。');
          }
        },
        {
          id: 'corridor_smoke_decision',
          x: 565, y: 280, w: 66, h: 72,
          label: '在走廊中央觀察左右煙霧並決定方向',
          onInteract: () => {
            openSchoolBranch({
              badge: 'S3 走廊煙霧方向判斷',
              title: '走廊左右兩側都有綠色逃生指示標誌，該往哪邊走？',
              scenarioText: '你走出教室來到 2 樓走廊，發現左側（下方）走廊已充滿滾滾黑煙，右側走廊則能見度較佳、僅前方局部有輕微漂浮煙霧。你應該如何決定逃生方向？',
              options: [
                {
                  label: '避開左側濃煙區，切換「低姿勢 (C)」沿右側相對安全走廊前進',
                  isCorrect: true,
                  targetItemId: 'S3_2',
                  action: () => {
                    setS3SafeCorridorChosen(true);
                    recordAssessment('S3_1', true, '避開左側濃煙區域', 'school_2F');
                    recordAssessment('S3_2', true, '選擇右側相對安全走廊並採取低姿勢', 'school_2F');
                    setSchoolBranchModal(null);
                    showFeedback('success', 'S3 方向判斷正確！(+20分)', '請沿右側走廊前進並觀察前方路況；若通道遭雜物阻塞請回頭改走下方低姿勢通道前往東側樓梯！');
                  }
                },
                {
                  label: '因為左側也有綠色逃生指示燈，憋氣直接衝進左側濃煙區',
                  isCorrect: false,
                  targetItemId: 'S3_1',
                  feedback: '即使有逃生指示標誌，只要前方已被濃煙阻斷就絕對不可強行穿越！濃煙會讓人瞬間迷失方向並吸入劇毒熱氣。'
                },
                {
                  label: '在濃煙與走廊交界處原地站著不動等待別人來拉你',
                  isCorrect: false,
                  targetItemId: 'S3_2',
                  feedback: '停留在走廊濃煙邊緣十分危險，應主動觀察並往相對無煙的右側走廊移動疏散。'
                }
              ]
            });
          }
        },
        {
          id: 'clutter_blockade_obs',
          x: 865, y: 145, w: 56, h: 105,
          label: '檢視前方倒塌雜物阻塞通道',
          onInteract: () => {
            setS3ClutterChecked(true);
            logBehaviorEvent('school_2F', 'clutter_dead_end_checked', 'upper_corridor_blocked');
            showFeedback(
              'warning',
              '前方雜物完全阻塞，無法通行！',
              '天花板輕鋼架與走廊書櫃倒塌堵死上方通道！請立即「回頭向左」繞過中央隔牆，改走下方通道並按 C 切換低姿勢前往東側樓梯。'
            );
          }
        },
        {
          id: 'elevator_trap',
          x: 880, y: 120, w: 56, h: 56,
          label: '搭乘學校電梯下樓',
          onInteract: () => {
            recordAssessment('S4_2', false, '嘗試搭乘電梯進行火災疏散', 'school_2F');
            showFeedback('error', '危險！火災時絕對不可搭乘電梯！', '火災可能隨時斷電把人困在電梯內，且電梯井會成為煙囪管道灌入濃煙！請改走無煙的東側安全樓梯。');
          }
        },
        {
          id: 'east_stairwell_down',
          x: 1105, y: 185, w: 72, h: 90,
          label: '檢查並走東側安全樓梯向下疏散至 1F',
          onInteract: () => {
            openSchoolBranch({
              badge: 'S4-1 跨樓層疏散路線判斷',
              title: '抵達 2 樓東側樓梯口，請選擇安全下樓路線',
              scenarioText: '你已繞過雜物阻塞區並壓低姿勢抵達東側樓梯口。此時西側樓梯已被濃煙侵入，身旁還有無障礙電梯，東側安全梯則清晰無煙。請問你要選擇哪一條路線下樓？',
              options: [
                {
                  label: '選擇無煙的東側安全樓梯向下疏散（不進入西側濃煙梯、不搭電梯）',
                  isCorrect: true,
                  targetItemId: 'S4_1',
                  action: () => {
                    if (!s3SafeCorridorChosen) {
                      setS3SafeCorridorChosen(true);
                      recordAssessment('S3_1', true, '避開左側濃煙區', 'school_2F');
                      recordAssessment('S3_2', true, '選擇右側安全走廊', 'school_2F');
                    }
                    if (!s3LowPosturePassed) {
                      setS3LowPosturePassed(true);
                      recordAssessment('S3_3', true, '選用低姿勢安全替代通道', 'school_2F');
                    }
                    recordAssessment('S4_1', true, '判斷並選擇無煙的東側安全樓梯', 'school_2F');
                    openSchoolBranch({
                      badge: 'S4-2 樓梯間學生人多壅擠應變',
                      title: '樓梯間聚集大量下樓學生，通道變得相當壅擠！',
                      scenarioText: '踏入東側樓梯轉角後，發現兩個班級的學生同時匯集下樓造成人多壅擠，後方有同學大喊「快一點！」並開始往前推擠，前排階梯有人差點絆倒。此時你應該怎麼反應？',
                      options: [
                        {
                          label: '保持冷靜、靠右扶穩樓梯扶手單排步行下樓，與前人保留半步距離並提醒後方「不推擠、不奔跑」',
                          isCorrect: true,
                          targetItemId: 'S4_2',
                          action: () => {
                            recordAssessment('S4_2', true, '樓梯人多壅擠時靠右扶手依序步行下樓不推擠', 'school_2F');
                            setSchoolBranchModal(null);
                            setCrouching(false);
                            setFloorLevel(1);
                            playerRef.current.x = 225;
                            playerRef.current.y = 265;
                            setTaskPhase('S5');
                            showFeedback('success', 'S4 全部完成！(+10分) 已安全抵達 1 樓', '你冷靜應對樓梯壅擠並有秩序步行下樓！請通過 1 樓穿堂大門出口前往戶外操場集合點。');
                          }
                        },
                        {
                          label: '趁著人多混亂從人群縫隙用力往前擠過去，用跑的衝下樓梯搶先到操場',
                          isCorrect: false,
                          targetItemId: 'S4_2',
                          feedback: '樓梯階梯狹窄且有高低落差，在人多壅擠時推擠或奔跑極易引發骨牌式跌倒踩踏事故，反而會造成嚴重受傷並堵住整座樓梯！'
                        },
                        {
                          label: '覺得樓梯太擠要排隊很久，轉身跑去搭乘旁邊無人排隊的無障礙電梯',
                          isCorrect: false,
                          targetItemId: 'S4_2',
                          feedback: '即使樓梯人多需要依序步行，火災時電梯仍可能隨時斷電困人或灌入濃煙，絕對不可為了求快改搭電梯！'
                        },
                        {
                          label: '在樓梯轉角原地停下並張開雙手阻擋整排人流，等樓下所有人走光再單獨下樓',
                          isCorrect: false,
                          targetItemId: 'S4_2',
                          feedback: '在壅擠的樓梯人流中突然原地阻擋會造成後方推撞與恐慌，只要靠右順著人流穩定步行即可安全疏散。'
                        }
                      ]
                    });
                  }
                },
                {
                  label: '改搭旁邊的無障礙電梯下樓，速度最快又不會累',
                  isCorrect: false,
                  targetItemId: 'S4_2',
                  feedback: '火災時可能隨時停電把人困在電梯內，且電梯井容易灌入濃煙，絕對不可搭乘電梯逃生！'
                },
                {
                  label: '跑回西側濃煙樓梯跟著其他班級一起推擠往下衝',
                  isCorrect: false,
                  targetItemId: 'S4_1',
                  feedback: '西側樓梯已有濃煙侵入且推擠容易造成踩踏跌倒，應選擇無煙的東側樓梯有秩序步行下樓。'
                }
              ]
            });
          }
        },
        // --- 3 Embedded Supplementary Hotspots on School 2F (Non-blocking) ---
        {
          id: 'supp_P3_sink',
          isSupplementary: true,
          practiceId: 'P3',
          icon: '🧻',
          badge: '補充練習：濕毛巾觀念',
          x: 525, y: 128, w: 50, h: 46,
          label: '體驗補充練習：洗手台濕毛巾決策',
          onInteract: () => onOpenInScenePractice('P3')
        },
        {
          id: 'supp_P5_extinguisher',
          isSupplementary: true,
          practiceId: 'P5',
          icon: '🧯',
          badge: '補充練習：滅火器',
          x: 655, y: 128, w: 50, h: 46,
          label: '體驗補充練習：滅火器操作',
          onInteract: () => onOpenInScenePractice('P5')
        },
        {
          id: 'supp_P8_descent',
          isSupplementary: true,
          practiceId: 'P8',
          icon: '🪢',
          badge: '補充練習：緩降機',
          x: 1105, y: 465, w: 58, h: 54,
          label: '體驗補充練習：緩降機設備',
          onInteract: () => onOpenInScenePractice('P8')
        }
      ];
    } else {
      // School 1F Objects + Intermediate Exit Checkpoint + 1 Embedded Supplementary Hotspot (P6 Indoor Hydrant)
      return [
        {
          id: 'return_building_trap',
          x: 130, y: 215, w: 65, h: 80,
          label: '返回 2 樓火場找同學',
          onInteract: () => {
            recordAssessment('S5_2', false, '嘗試擅自返回火場建築', 'school_1F');
            showFeedback('error', '危險！絕對不可擅自返回火場！', '學生自行返回火場極易吸入濃煙受困！發現有人受困時，應立即告訴戶外集合點的林老師或消防人員。');
          }
        },
        {
          id: '1f_exit_checkpoint',
          x: 455, y: 275, w: 68, h: 110,
          label: s5ExitPassed ? '已離開建築物（前往操場集合點）' : '確認安全離開 1 樓穿堂大門',
          onInteract: () => {
            setS5ExitPassed(true);
            logBehaviorEvent('school_1F', 'exit_building_checkpoint', '1F_main_exit');
            showFeedback('info', '已離開校舍建築物！', '請繼續向右移動至操場「班級指定集合點」向林老師報到（切勿再返回建築物內）。');
          }
        },
        {
          id: 'supp_P6_hydrant',
          isSupplementary: true,
          practiceId: 'P6',
          icon: '🚒',
          badge: '補充練習：室內消防栓',
          x: 375, y: 125, w: 58, h: 52,
          label: '體驗補充練習：認識室內消防栓箱',
          onInteract: () => onOpenInScenePractice('P6')
        },
        {
          id: 'assembly_teacher',
          x: 960, y: 340, w: 95, h: 95,
          label: '前往集合點向林老師報到並通報受困同學',
          onInteract: () => {
            openSchoolBranch({
              badge: 'S5 戶外集結與後續應變判斷',
              title: '已抵達操場指定集合點，清點人數發現少了一位同學！',
              scenarioText: '你已安全抵達戶外操場班級集合點，林老師正在清點人數，此時發現同班的阿凱可能還在 2 樓廁所裡沒有出來。你應該怎麼處理？',
              options: [
                {
                  label: '留在安全集合點不返回火場，立即向林老師與現場消防人員報告阿凱可能受困的位置',
                  isCorrect: true,
                  targetItemId: 'S5_2',
                  action: () => {
                    recordAssessment('S5_1', true, '抵達戶外操場指定集合地點', 'school_1F');
                    recordAssessment('S5_2', true, '不返回火場並向師長消防員通報受困同學', 'school_1F');
                    setSchoolBranchModal(null);
                    showFeedback('success', '恭喜完成學校情境全部任務（S1–S5）！', '你冷靜完成通報、防煙、雜物改道低姿勢疏散、安全樓梯撤離與戶外集結！');
                    setTimeout(() => {
                      onCompleteStage();
                    }, 1250);
                  }
                },
                {
                  label: '趁老師不注意自己偷偷衝回 2 樓教學大樓尋找阿凱',
                  isCorrect: false,
                  targetItemId: 'S5_2',
                  feedback: '火場環境瞬息萬變，學生擅自返回建築物極易受困嗆傷，搜救任務必須交由配備防護裝備的消防人員執行！'
                },
                {
                  label: '怕被罵所以保持沉默不說，自己先走出校門口回家',
                  isCorrect: false,
                  targetItemId: 'S5_2',
                  feedback: '隱瞞受困資訊會延誤消防人員黃金搜救時機，且擅自離開集合點會讓師長誤以為你也受困火場！'
                }
              ]
            });
          }
        }
      ];
    }
  }, [
    floorLevel,
    s1ObservedFire,
    s1Alerted,
    s2ObservedDoor,
    classroomDoorClosed,
    s3SafeCorridorChosen,
    s3LowPosturePassed,
    s3ClutterChecked,
    s5ExitPassed,
    openSchoolBranch,
    recordAssessment,
    logBehaviorEvent,
    showFeedback,
    onOpenInScenePractice,
    onCompleteStage
  ]);

  // 2.5D Canvas Game Loop (School)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const W = 1280;
    const H = 640;

    const render = (time) => {
      const walls = floorLevel === 2
        ? [
            // Outer Perimeter
            { x: 60, y: 80, w: 1160, h: 26 },
            { x: 60, y: 560, w: 1160, h: 26 },
            { x: 60, y: 80, w: 20, h: 506 },
            { x: 1200, y: 80, w: 20, h: 506 },
            // Classroom Right Wall with Doorway Gap (y: 265..375)
            { x: 460, y: 80, w: 22, h: 185 },
            { x: 460, y: 375, w: 22, h: 210 },
            // Classroom Desks & Teacher Podium Colliders
            { x: 350, y: 128, w: 46, h: 72 },
            { x: 155, y: 230, w: 84, h: 36 },
            { x: 275, y: 230, w: 84, h: 36 },
            { x: 155, y: 315, w: 84, h: 36 },
            { x: 275, y: 315, w: 84, h: 36 },
            { x: 155, y: 500, w: 84, h: 36 },
            { x: 275, y: 500, w: 84, h: 36 },
            // Corridor divider wall creating alternative bypass route
            { x: 745, y: 285, w: 225, h: 22 },
            // Fallen bookshelves & clutter blocking the upper corridor dead-end!
            { x: 922, y: 106, w: 48, h: 179 }
          ]
        : [
            { x: 60, y: 80, w: 1160, h: 26 },
            { x: 60, y: 560, w: 1160, h: 26 },
            { x: 60, y: 80, w: 20, h: 506 },
            { x: 1200, y: 80, w: 20, h: 506 },
            // Building exit wall with wide double-door opening (y: 250..410)
            { x: 480, y: 80, w: 24, h: 170 },
            { x: 480, y: 410, w: 24, h: 155 },
            // Security guard desk inside 1F lobby
            { x: 245, y: 122, w: 95, h: 42 }
          ];

      const dangerZones = floorLevel === 2
        ? [
            {
              id: 'left_corridor_smoke',
              x: 495, y: 430, w: 230, h: 125,
              type: 'smoke',
              msg: '左側走廊充滿濃煙，絕對不可闖入！請觀察並轉往右側相對安全的走廊。',
              onHit: () => recordAssessment('S3_1', false, '嘗試進入左側濃煙危險區', 'school_2F')
            },
            {
              id: 'light_smoke_crouch_zone',
              x: 775, y: 312, w: 165, h: 242,
              type: 'light_smoke',
              requiresCrouch: true,
              msg: '此處上方有漂浮煙霧！請按 C 鍵或點擊右下角「切換低姿勢」壓低身體再安全通過。',
              onHit: () => recordAssessment('S3_3', false, '未切換低姿勢即嘗試通過煙霧區', 'school_2F')
            },
            {
              id: 'classroom_fire_core',
              x: 82, y: 108, w: 80, h: 82,
              type: 'fire',
              msg: '火源核心高溫危險！請保持安全距離觀察並向老師通報。',
              onHit: () => {}
            }
          ]
        : [];

      // 2. Movement & Collision Detection (Edge-triggered danger contact)
      const p = playerRef.current;
      let dx = 0;
      let dy = 0;
      if (!paused) {
        if (keysRef.current['ArrowUp'] || keysRef.current['w']) { dy -= 1; p.facing = 'up'; }
        if (keysRef.current['ArrowDown'] || keysRef.current['s']) { dy += 1; p.facing = 'down'; }
        if (keysRef.current['ArrowLeft'] || keysRef.current['a']) { dx -= 1; p.facing = 'left'; }
        if (keysRef.current['ArrowRight'] || keysRef.current['d']) { dx += 1; p.facing = 'right'; }
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const moveSpeed = p.crouching ? p.speed * 0.72 : p.speed;
        const vx = (dx / len) * moveSpeed;
        const vy = (dy / len) * moveSpeed;
        p.moving = true;

        const collides = (nx, ny) => {
          for (const w of walls) {
            if (nx + p.r > w.x && nx - p.r < w.x + w.w && ny + p.r > w.y && ny - p.r < w.y + w.h) {
              return true;
            }
          }
          return false;
        };

        let touchedDangerThisFrame = false;
        const hitsDanger = (nx, ny) => {
          for (const dz of dangerZones) {
            if (dz.requiresCrouch && p.crouching) continue;
            if (nx + p.r > dz.x && nx - p.r < dz.x + dz.w && ny + p.r > dz.y && ny - p.r < dz.y + dz.h) {
              touchedDangerThisFrame = true;
              if (!inDangerContactRef.current) {
                inDangerContactRef.current = true;
                setDangerZoneAttempts((c) => c + 1);
                logBehaviorEvent(`school_${floorLevel}F`, 'danger_zone_attempt', dz.id);
                if (dz.onHit) dz.onHit();
                showFeedback('warning', dz.requiresCrouch ? '請切換低姿勢通過！' : '危險區域阻擋！', dz.msg);
              }
              return true;
            }
          }
          return false;
        };

        const currentlyStuck = collides(p.x, p.y);
        if ((currentlyStuck || !collides(p.x + vx, p.y)) && !hitsDanger(p.x + vx, p.y)) p.x += vx;
        if ((currentlyStuck || !collides(p.x, p.y + vy)) && !hitsDanger(p.x, p.y + vy)) p.y += vy;

        if (!touchedDangerThisFrame) {
          inDangerContactRef.current = false;
        }
      } else {
        p.moving = false;
        inDangerContactRef.current = false;
      }

      // Passive milestone checks
      if (floorLevel === 2) {
        if (p.x > 640 && p.x < 730 && p.y < 275 && !s3SafeCorridorChosen) {
          setS3SafeCorridorChosen(true);
          recordAssessment('S3_1', true, '避開左側濃煙區', 'school_2F');
          recordAssessment('S3_2', true, '主動向右側相對安全走廊移動', 'school_2F');
        }
        if (p.x > 840 && p.y < 275 && !s3ClutterChecked) {
          setS3ClutterChecked(true);
          logBehaviorEvent('school_2F', 'clutter_dead_end_encountered', 'turn_back_required');
          showFeedback(
            'warning',
            '此路被倒塌雜物阻塞不通！',
            '前方書櫃與天花板雜物完全堵住去路！請回頭向左繞過中央隔牆，改走下方走廊並切換低姿勢 (C) 前往東側樓梯。'
          );
        }
        if (p.x > 855 && p.y > 315 && p.crouching && !s3LowPosturePassed) {
          setS3LowPosturePassed(true);
          recordAssessment('S3_3', true, '採取低姿勢安全通過輕微煙霧走廊', 'school_2F');
          setTaskPhase('S4');
          showFeedback('success', 'S3 低姿勢通過成功！(+10分)', '你成功壓低身體避開上方煙霧！請繼續前往右上方的「東側無煙樓梯」並注意樓梯人流。');
        }
      } else if (floorLevel === 1) {
        if (p.x > 525 && !s5ExitPassed) {
          setS5ExitPassed(true);
          logBehaviorEvent('school_1F', 'exited_building_to_playground', 'outdoor_playground');
        }
      }

      // Check nearest interactive object
      let closest = null;
      let minDist = 74;
      for (const obj of interactiveObjects) {
        const cx = obj.x + obj.w / 2;
        const cy = obj.y + obj.h / 2;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < minDist) {
          minDist = d;
          closest = obj;
        }
      }
      const nextId = closest ? closest.id : null;
      if (nextId !== lastNearbyIdRef.current) {
        lastNearbyIdRef.current = nextId;
        setNearbyObj(closest);
      }

      // 3. Draw 2.5D School Scene
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);

      drawSchoolSkylineHeader(ctx, W, floorLevel, time);

      if (floorLevel === 2) {
        drawArchitecturalRoom(ctx, 80, 106, 380, 454, '#334155', '#e2e8f0', '七年一班教室', '觀察火源・門外煙霧・隨手關門', { lx: 180, ly: 112, lw: 162 });
        drawArchitecturalRoom(ctx, 482, 106, 718, 454, '#475569', '#cbd5e1', '2F 公共走廊與東西側樓梯間', '避開濃煙・雜物改道・低姿勢', { lx: 496, ly: 195, lw: 235 });

        // Classroom Sunlit Windows on West Wall
        [220, 340, 450].forEach((wy) => {
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(64, wy, 14, 64);
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(64, wy, 14, 64);
        });

        // Classroom Blackboard, Podium, Bulletin Board, Clock & Desks
        ctx.fillStyle = '#14532d';
        ctx.fillRect(435, 130, 18, 120);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.strokeRect(435, 130, 18, 120);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(432, 165, 3, 24);

        // Teacher Podium & Lesson Book
        ctx.fillStyle = '#92400e';
        ctx.fillRect(350, 128, 46, 72);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(362, 148, 22, 16);

        // Bulletin Board, Posters & Wall Clock
        ctx.fillStyle = '#0369a1';
        ctx.fillRect(210, 84, 90, 18);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(216, 87, 24, 12);
        ctx.fillStyle = '#dcfce7';
        ctx.fillRect(246, 87, 24, 12);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(330, 93, 9, 0, Math.PI * 2);
        ctx.fill();

        // Classroom Bookshelf & Recycling Bins
        ctx.fillStyle = '#78350f';
        ctx.fillRect(86, 475, 42, 75);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(380, 520, 26, 30);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(412, 520, 26, 30);

        // Student Desks + Chairs + Notebooks
        const deskCoords = [
          [155, 230], [275, 230],
          [155, 315], [275, 315],
          [155, 500], [275, 500]
        ];
        deskCoords.forEach(([dxPos, dyPos]) => {
          ctx.fillStyle = '#475569';
          ctx.fillRect(dxPos - 12, dyPos + 7, 10, 22);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(dxPos, dyPos, 84, 36);
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(dxPos, dyPos, 84, 36);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(dxPos + 18, dyPos + 8, 20, 14);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(dxPos + 46, dyPos + 11, 16, 8);
        });

        // Classroom Door Visual
        ctx.fillStyle = classroomDoorClosed ? '#10b981' : '#f59e0b';
        ctx.fillRect(464, 268, 14, 104);

        // Corridor Water Dispenser, Potted Plants, Fire Alarm Bell & Benches
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(710, 112, 28, 36);
        ctx.strokeStyle = '#0284c7';
        ctx.strokeRect(710, 112, 28, 36);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(615, 240, 80, 22);
        [505, 765, 985].forEach((px) => {
          ctx.fillStyle = '#9a3412';
          ctx.fillRect(px, 114, 18, 16);
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(px + 9, 110, 12, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(525, 93, 8, 0, Math.PI * 2);
        ctx.fill();

        // Light-Smoke Lower Corridor Zone
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(775, 312, 165, 242);
        ctx.strokeStyle = '#38bdf8';
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(775, 312, 165, 242);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('安全替代通道（請壓低姿勢通過）', 857, 435);
        ctx.restore();

        // Two EXIT signs
        drawExitSign25D(ctx, 515, 385, '← EXIT');
        drawExitSign25D(ctx, 1015, 115, 'EXIT →');

        // Elevator & East Stairwell with Step Treads
        ctx.fillStyle = '#475569';
        ctx.fillRect(880, 112, 54, 52);
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(880, 112, 54, 52);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('電梯', 907, 142);

        ctx.fillStyle = '#059669';
        ctx.fillRect(1095, 165, 85, 115);
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.5;
        for (let sy = 180; sy < 275; sy += 16) {
          ctx.beginPath();
          ctx.moveTo(1098, sy);
          ctx.lineTo(1177, sy);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('東側無煙樓梯', 1137, 228);

        // East Window for Descent Device (P8)
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(1184, 445, 14, 90);

        drawDynamicFire(ctx, 122, 165, 26, time);
        drawDenseSmokeZone(ctx, 495, 430, 230, 125, time, '左側走廊濃煙區');

        // Fallen Clutter & Overturned Bookshelves Blocking Upper Corridor
        ctx.save();
        ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
        ctx.fillRect(916, 106, 56, 179);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(924, 112, 42, 48);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(922, 168, 46, 52);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(925, 226, 40, 54);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(922, 108, 46, 175);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(884, 182, 92, 24);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('雜物阻塞不通', 930, 198);
        ctx.restore();

        // NPC Characters on School 2F (Teacher + Evacuating Classmates)
        drawNpcCharacter25D(ctx, {
          x: 415, y: 185, name: '陳老師', role: 'teacher',
          shirtColor: '#e11d48', hairColor: '#1e293b', facing: 'left',
          speech: s1Alerted ? '快有序撤離並關門！' : '有焦味！快通報！'
        }, time);

        drawNpcCharacter25D(ctx, {
          x: 545, y: 315, name: '同學小宇', role: 'student',
          shirtColor: '#38bdf8', hairColor: '#0f172a', facing: 'right',
          speech: '左邊濃煙往右走！'
        }, time);

        drawNpcCharacter25D(ctx, {
          x: 845, y: 475, name: '同學小美', role: 'student',
          shirtColor: '#a78bfa', hairColor: '#1e293b', facing: 'right',
          crouching: true,
          speech: '壓低姿勢通過！'
        }, time);

        drawNpcCharacter25D(ctx, {
          x: 1035, y: 175, name: '同學阿傑', role: 'student',
          shirtColor: '#34d399', hairColor: '#1e293b', facing: 'right',
          speech: '樓梯好擠大家別推！'
        }, time);
        drawNpcCharacter25D(ctx, {
          x: 1065, y: 215, name: '同學小晴', role: 'student',
          shirtColor: '#fb7185', hairColor: '#1e293b', facing: 'right'
        }, time);
        drawNpcCharacter25D(ctx, {
          x: 1025, y: 245, name: '同學大衛', role: 'student',
          shirtColor: '#60a5fa', hairColor: '#0f172a', facing: 'right'
        }, time);
        drawNpcCharacter25D(ctx, {
          x: 1072, y: 265, name: '同學小欣', role: 'student',
          shirtColor: '#c084fc', hairColor: '#1e293b', facing: 'up',
          speech: '靠右扶手慢慢走！'
        }, time);
      } else {
        // 1F Lobby + Outdoor Playground
        drawArchitecturalRoom(ctx, 80, 106, 400, 454, '#334155', '#cbd5e1', '1F 穿堂大廳與警衛室', '離開建築・切勿返回火場', { lx: 105, ly: 385, lw: 245 });
        drawArchitecturalRoom(ctx, 504, 106, 696, 454, '#15803d', '#4ade80', '戶外操場與班級指定集合地點', '向林老師報到並通報受困者', { lx: 580, ly: 112, lw: 285 });

        // Security Desk, Computer Monitor, Trophy Case & Lobby Bench
        ctx.fillStyle = '#78350f';
        ctx.fillRect(245, 122, 95, 42);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(275, 130, 28, 18);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(105, 112, 85, 24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(120, 495, 110, 26);

        // Red Running Track & Basketball Court on Playground
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 14;
        ctx.strokeRect(560, 155, 580, 360);

        // Basketball Court Half-Lines & Hoops
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(615, 210, 230, 250);
        ctx.beginPath();
        ctx.arc(730, 335, 36, 0, Math.PI * 2);
        ctx.stroke();

        // Flagpole Platform & Waving Flag
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(895, 185, 54, 42);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(920, 130, 4, 70);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(924, 132, 26 + Math.sin(time * 0.01) * 3, 16);

        // Campus Shade Trees
        [
          [545, 135], [1165, 140], [545, 525], [1165, 520]
        ].forEach(([tx, ty]) => {
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(tx, ty, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(tx - 4, ty - 4, 18, 0, Math.PI * 2);
          ctx.fill();
        });

        // Assembly Point Target Zone
        ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.fillRect(935, 315, 145, 145);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.strokeRect(935, 315, 145, 145);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('班級指定集合點', 1007, 452);

        drawExitSign25D(ctx, 445, 245, '出口 EXIT →');

        // NPCs on School 1F & Playground
        drawNpcCharacter25D(ctx, {
          x: 1007, y: 365, name: '林老師', role: 'teacher',
          shirtColor: '#f97316', hairColor: '#0f172a', facing: 'left',
          speech: '七年一班這裡集合清點！'
        }, time);

        drawNpcCharacter25D(ctx, {
          x: 965, y: 405, name: '同學小涵', role: 'student',
          shirtColor: '#38bdf8', hairColor: '#1e293b', facing: 'left'
        }, time);
      }

      // Render Walls & Interactive Markers (Distinguish Supplementary vs Mainline)
      drawWalls25D(ctx, walls);
      drawInteractiveMarkers(ctx, interactiveObjects, nearbyObj, time, practiceRecords);

      // Render Student Avatar
      drawPlayerAvatar25D(ctx, p, time);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    floorLevel,
    classroomDoorClosed,
    s3SafeCorridorChosen,
    s3LowPosturePassed,
    s3ClutterChecked,
    paused,
    schoolBranchModal,
    practiceRecords,
    interactiveObjects,
    nearbyObj,
    recordAssessment,
    logBehaviorEvent,
    setDangerZoneAttempts,
    showFeedback
  ]);

  const currentPrompt = taskPrompts[taskPhase];
  const currentInScenePractice = SUPPLEMENTARY_PRACTICES.find((p) => p.id === activeInScenePracticeId);

  return (
    <div className="w-full max-w-6xl bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-2xl flex flex-col gap-2.5">
      {/* Top Task HUD + Escape Timer */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-orange-500/20 text-orange-300 text-xs font-bold">
              學校正式評分任務（{floorLevel === 2 ? '2F 教室與走廊' : '1F 大廳與操場'}）
            </span>
            <span className="text-sm sm:text-base font-bold text-white">{currentPrompt.code}</span>
          </div>
          <p className="text-sm text-amber-200">{currentPrompt.hint}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className={`px-3.5 py-1.5 rounded-xl border font-mono text-sm sm:text-base font-bold flex items-center gap-1.5 ${
            paused
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              : 'bg-slate-900 border-slate-700 text-sky-300'
          }`}>
            <Clock className="w-4 h-4" />
            <span>{paused ? '⏸ 計時暫停' : '⏱ 逃生時間'} {formatDuration(escapeTimeSec)}</span>
          </div>

          <div className="hidden xl:flex items-center gap-1 text-xs">
            {['S1', 'S2', 'S3', 'S4', 'S5'].map((t) => (
              <span
                key={t}
                className={`px-2 py-1 rounded-lg font-bold ${
                  taskPhase === t
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 11-Step School Mainline Progress Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 px-1">
        {schoolProgressSteps.map((st, i) => (
          <span
            key={i}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border ${
              st.done
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            {st.done ? '✓ ' : ''}{st.label}
          </span>
        ))}
      </div>

      {/* Compact Educational Feedback Banner */}
      {feedbackToast && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-start justify-between gap-3 text-sm sm:text-base ${
            feedbackToast.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : feedbackToast.type === 'error'
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              : feedbackToast.type === 'warning'
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
              : 'bg-sky-500/15 border-sky-500/40 text-sky-200'
          }`}
        >
          <div>
            <div className="font-bold text-base">{feedbackToast.title}</div>
            <div className="opacity-95 mt-0.5">{feedbackToast.text}</div>
          </div>
          <button
            onClick={() => setFeedbackToast(null)}
            className="text-xs px-2.5 py-1 rounded bg-slate-900/70 hover:bg-slate-900 text-slate-300 shrink-0 cursor-pointer"
          >
            關閉
          </button>
        </div>
      )}

      {/* Responsive 16:9 2.5D Game Viewport */}
      <div className="relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-inner">
        <canvas ref={canvasRef} width={1280} height={640} className="w-full h-full block" />
      </div>

      {/* Multi-Attempt Branch Decision Modal for School (S2, S3, S4-1, S4-2, S5) */}
      {schoolBranchModal && (
        <BranchDecisionModal
          badge={schoolBranchModal.badge}
          title={schoolBranchModal.title}
          scenarioText={schoolBranchModal.scenarioText}
          options={schoolBranchModal.options}
          wrongFeedback={branchWrongFeedback}
          wrongIdx={branchWrongIdx}
          onSelectWrong={(opt, idx) => {
            setBranchWrongIdx(idx);
            setBranchWrongFeedback(opt.feedback);
            logBehaviorEvent(`school_${floorLevel}F`, 'branch_wrong_choice', opt.label);
            if (opt.targetItemId) {
              recordAssessment(opt.targetItemId, false, opt.label, `school_${floorLevel}F`);
            }
          }}
        />
      )}

      {/* In-Scene Supplementary Practice Modal (Timer Paused) */}
      {currentInScenePractice && (
        <InScenePracticeModal
          practice={currentInScenePractice}
          record={practiceRecords[currentInScenePractice.id]}
          onSaveRecord={(rec) =>
            setPracticeRecords((prev) => ({
              ...prev,
              [currentInScenePractice.id]: { ...rec, triggeredInScene: true }
            }))
          }
          onClose={() => setActiveInScenePracticeId(null)}
        />
      )}

      {/* Virtual D-Pad & Action Controls */}
      <GameControlsOverlay
        keysRef={keysRef}
        crouching={crouching}
        onToggleCrouch={() => setCrouching((c) => !c)}
        onTriggerInteract={() => nearbyObj && nearbyObj.onInteract()}
        nearbyObj={nearbyObj}
      />
    </div>
  );
}

// ============================================================================
// MODULE 6: HOME 2.5D SIMULATION STAGE (H1-H5 + H2 Safe Observation + 119 Call)
// ============================================================================
function HomeSimulationStage({
  homeBranch,
  recordAssessment,
  logBehaviorEvent,
  setDangerZoneAttempts,
  practiceRecords,
  setPracticeRecords,
  escapeTimeSec,
  setEscapeTimeSec,
  onCompleteStage
}) {
  const canvasRef = useRef(null);
  const keysRef = useRef({});
  const inDangerContactRef = useRef(false);
  const lastNearbyIdRef = useRef(null);

  const playerRef = useRef({
    x: 560,
    y: 235,
    r: 15,
    speed: 3.2,
    facing: 'down',
    crouching: false,
    moving: false
  });

  const [crouching, setCrouching] = useState(false);
  const [floorLevel, setFloorLevel] = useState(2); // 2 = 2F Bedroom/Hall/Bathroom, 1 = 1F Living/Kitchen/FrontDoor
  const [taskPhase, setTaskPhase] = useState('H1'); // H1 -> H2 -> H3 -> H4 -> H5
  const [h1Detected, setH1Detected] = useState(false);
  const [h1AlertedFamily, setH1AlertedFamily] = useState(false);
  const [h2Observed, setH2Observed] = useState(false);
  const [bedroomDoorClosed, setBedroomDoorClosed] = useState(false);
  const [called119, setCalled119] = useState(false);

  // Multi-attempt decision modal for H2
  const [showH2Modal, setShowH2Modal] = useState(false);
  const [h2WrongFeedback, setH2WrongFeedback] = useState('');
  const [h2WrongIdx, setH2WrongIdx] = useState(null);

  // Multi-attempt 3-step 119 emergency call modal for H4
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [phoneStep, setPhoneStep] = useState(0);
  const [phoneWrongFeedback, setPhoneWrongFeedback] = useState('');
  const [phoneWrongIdx, setPhoneWrongIdx] = useState(null);

  // In-scene supplementary practice modal
  const [activeInScenePracticeId, setActiveInScenePracticeId] = useState(null);

  const [nearbyObj, setNearbyObj] = useState(null);
  const [feedbackToast, setFeedbackToast] = useState(null);

  const paused = Boolean(showH2Modal || showPhoneModal || activeInScenePracticeId);

  const showFeedback = useCallback((type, title, text) => {
    setFeedbackToast({ type, title, text, id: Date.now() });
  }, []);

  useEffect(() => {
    playerRef.current.crouching = crouching;
  }, [crouching]);

  // Real-time escape timer (auto-pauses during modals)
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setEscapeTimeSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, setEscapeTimeSec]);

  const onOpenInScenePractice = useCallback((practiceId) => {
    keysRef.current = {};
    logBehaviorEvent(`home_${floorLevel}F`, 'open_in_scene_practice', practiceId);
    setPracticeRecords((prev) => ({
      ...prev,
      [practiceId]: {
        ...(prev[practiceId] || {}),
        triggeredInScene: true
      }
    }));
    setActiveInScenePracticeId(practiceId);
  }, [floorLevel, logBehaviorEvent, setPracticeRecords]);

  useEffect(() => {
    const normalizeKey = (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') return 'ArrowUp';
      if (e.code === 'ArrowDown' || e.code === 'KeyS') return 'ArrowDown';
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') return 'ArrowLeft';
      if (e.code === 'ArrowRight' || e.code === 'KeyD') return 'ArrowRight';
      if (e.code === 'KeyC' || e.key === 'Shift') return 'c';
      if (e.code === 'KeyE' || e.code === 'Space') return 'e';
      return e.key;
    };

    const handleKeyDown = (e) => {
      const k = normalizeKey(e);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k) || e.code === 'Space') {
        e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === 'c' && !paused) {
        setCrouching((prev) => !prev);
      }
      if (k === 'e' && !paused && nearbyObj) {
        nearbyObj.onInteract();
      }
    };
    const handleKeyUp = (e) => {
      const k = normalizeKey(e);
      keysRef.current[k] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [nearbyObj, paused]);

  const taskPrompts = {
    H1: {
      code: 'H1 住宅火災辨識與初步通報（15分）',
      hint: '住宅住警器響起並聞到樓下傳來燒焦味！請先檢視警報器、通知媽媽，再由樓梯前往 1 樓遠距觀察大門狀況。'
    },
    H2: {
      code: 'H2 住宅主要出口安全判斷（30分）',
      hint: '請在 1 樓客廳「安全遠距觀察點」觀察玄關大門與通道煙霧狀況，切勿直接闖入濃煙！'
    },
    H3: {
      code: 'H3 替代路線與相對安全空間判斷（25分）',
      hint: '大門出口遭火煙阻斷！請回到 2 樓尋找相對安全的房間避難（注意門板材質與對外窗條件）並關門減緩煙霧。'
    },
    H4: {
      code: 'H4 119 求助與關鍵資訊提供（15分）',
      hint: '已退入具實心木門與對外窗的主臥室並關門！請找到床頭電話撥打 119 清楚通報受困資訊。'
    },
    H5: {
      code: 'H5 等待救援與窗邊位置示警（15分）',
      hint: '已完成 119 通報！請留在相對安全的主臥室，前往對外窗邊揮動鮮豔衣物示意救援人員位置。'
    }
  };

  // Interactive Objects per Home Floor (Including 4 Embedded Supplementary Hotspots)
  const interactiveObjects = useMemo(() => {
    if (floorLevel === 2) {
      return [
        {
          id: 'home_smoke_alarm',
          x: 615, y: 120, w: 62, h: 55,
          label: '確認住警器警報與異常焦味',
          onInteract: () => {
            setH1Detected(true);
            recordAssessment('H1_1', true, '辨識住宅火災警報器聲響與焦煙徵兆', 'home_2F');
            showFeedback('info', '已辨識住宅火災警報！(+10分)', '住宅用火災警報器偵測到樓下異常煙霧！請立即提醒身旁的媽媽。');
          }
        },
        {
          id: 'alert_family_member',
          x: 495, y: 190, w: 68, h: 68,
          label: '大聲提醒媽媽發生火災並確認避難方向',
          onInteract: () => {
            if (!h1Detected) {
              setH1Detected(true);
              recordAssessment('H1_1', true, '通報家人前確認警報聲響', 'home_2F');
            }
            setH1AlertedFamily(true);
            recordAssessment('H1_2', true, '立即提醒家人發生火災並啟動應變', 'home_2F');
            setTaskPhase('H2');
            showFeedback('success', 'H1 完成！(+5分)', '你已提醒家人！現在請走「2F 室內樓梯」下樓至 1 樓客廳安全觀察點判斷大門是否可通行。');
          }
        },
        {
          id: 'home_stairs_2f',
          x: 790, y: 260, w: 72, h: 90,
          label: '走室內樓梯前往 1 樓安全觀察點',
          onInteract: () => {
            if (taskPhase === 'H3' || taskPhase === 'H4' || taskPhase === 'H5') {
              recordAssessment('H3_1', false, '主要出口已受阻仍嘗試再次下樓進入濃煙區', 'home_2F');
              showFeedback('warning', '1 樓大門已遭火煙阻斷！', '樓梯下方濃煙正在上升，不可再下樓！請在 2 樓選擇相對安全的房間關門避難。');
              return;
            }
            if (!h1AlertedFamily) {
              setH1Detected(true);
              setH1AlertedFamily(true);
              recordAssessment('H1_1', true, '下樓觀察前確認住警器警報', 'home_2F');
              recordAssessment('H1_2', true, '下樓同時提醒家人注意火警', 'home_2F');
            }
            setFloorLevel(1);
            playerRef.current.x = 690;
            playerRef.current.y = 265;
            setTaskPhase('H2');
            showFeedback('info', '已抵達 1 樓客廳', '請移動至客廳「安全遠距觀察點」觀察玄關大門與通道煙霧狀況！');
          }
        },
        {
          id: 'bathroom_trap',
          x: 945, y: 270, w: 78, h: 85,
          label: '躲進 2F 浴室反鎖（塑膠門・無對外窗）',
          onInteract: () => {
            recordAssessment('H3_3', false, '選擇裝設塑膠門且有通風口的浴室躲避', 'home_2F');
            showFeedback('error', '不建議躲在塑膠門浴室！', '浴室塑膠門遇高溫容易融化變形，且天花板通風口可能灌入濃煙、也缺乏對外求救窗口！請改選左側具「實心木門與對外窗」的主臥室。');
          }
        },
        {
          id: 'closet_trap',
          x: 345, y: 125, w: 62, h: 62,
          label: '躲進主臥室衣櫃裡面',
          onInteract: () => {
            recordAssessment('H3_3', false, '嘗試躲進衣櫃內避難', 'home_2F');
            showFeedback('error', '不可躲在衣櫃或床底下！', '躲在衣櫃內會讓消防員難以發現你的位置，且無法到窗邊求援！請關閉主臥室實心木門並撥打 119。');
          }
        },
        {
          id: 'bedroom_solid_door',
          x: 395, y: 270, w: 62, h: 95,
          label: bedroomDoorClosed ? '主臥室實心木門已關閉（減緩煙霧進入）' : '關閉主臥室實心木門避難',
          onInteract: () => {
            if (taskPhase !== 'H3' && taskPhase !== 'H4' && taskPhase !== 'H5') {
              showFeedback('info', '請先確認 1 樓大門逃生路線', '請先下樓至 1 樓安全遠距觀察點判斷大門是否能安全通行！');
              return;
            }
            setBedroomDoorClosed(true);
            recordAssessment('H3_1', true, '避開樓梯濃煙區域', 'home_2F');
            recordAssessment('H3_2', true, '確認無安全路線後退回相對安全空間', 'home_2F');
            recordAssessment('H3_3', true, '選擇具實心木門與對外窗的主臥室並關門減緩煙霧', 'home_2F');
            setTaskPhase('H4');
            showFeedback('success', 'H3 完成！(+25分) 已關上實心木門', '關門能有效減緩煙霧進入（但並非絕對安全）。請立即使用床頭電話撥打 119 求助！');
          }
        },
        {
          id: 'bedroom_phone_119',
          x: 135, y: 165, w: 65, h: 65,
          label: '使用床頭電話撥打 119 求助',
          onInteract: () => {
            if (!bedroomDoorClosed) {
              showFeedback('warning', '請先關閉主臥室實心木門！', '撥打 119 前請先關閉主臥室實心木門，減緩走廊濃煙侵入室內。');
              return;
            }
            keysRef.current = {};
            setPhoneStep(0);
            setPhoneWrongFeedback('');
            setPhoneWrongIdx(null);
            setShowPhoneModal(true);
          }
        },
        {
          id: 'bedroom_window_signal',
          x: 92, y: 310, w: 58, h: 90,
          label: '在對外窗邊揮動鮮豔衣物示意位置',
          onInteract: () => {
            if (!called119) {
              showFeedback('warning', '請先使用床頭電話撥打 119！', '先完成 119 通報提供地址、樓層與受困房間，再到對外窗邊揮動衣物示警。');
              return;
            }
            recordAssessment('H5_1', true, '留在相對安全的主臥室等待救援，不冒險穿越濃煙', 'home_2F');
            recordAssessment('H5_2', true, '於對外窗邊揮動鮮豔衣物示意位置', 'home_2F');
            showFeedback('success', '恭喜完成住宅情境全部任務（H1–H5）！', '消防人員已從對外窗確認你的位置並架梯救援成功！');
            setTimeout(() => {
              onCompleteStage();
            }, 1300);
          }
        },
        // --- 2 Embedded Supplementary Hotspots on Home 2F (Non-blocking) ---
        {
          id: 'supp_P2_bathroom_edu',
          isSupplementary: true,
          practiceId: 'P2',
          icon: '🚿',
          badge: '補充練習：浴室避難評估',
          x: 1095, y: 465, w: 58, h: 52,
          label: '體驗補充練習：評估浴室塑膠門與通風口',
          onInteract: () => onOpenInScenePractice('P2')
        },
        {
          id: 'supp_P4_door_compare',
          isSupplementary: true,
          practiceId: 'P4',
          icon: '🚪',
          badge: '補充練習：關門阻煙比較',
          x: 475, y: 475, w: 58, h: 52,
          label: '體驗補充練習：不同門材阻煙效果比較',
          onInteract: () => onOpenInScenePractice('P4')
        }
      ];
    } else {
      // Home 1F Objects + 2 Embedded Supplementary Hotspots (P1 StopDropRoll, P7 Electrical Box)
      return [
        {
          id: 'safe_observation_point',
          x: 430, y: 265, w: 86, h: 95,
          label: '在安全遠距觀察點檢視大門與通道煙霧',
          onInteract: () => {
            setH2Observed(true);
            recordAssessment('H2_1', true, '於安全遠距觀察點辨識主要出口附近煙霧火勢狀況', 'home_1F');
            keysRef.current = {};
            setH2WrongFeedback('');
            setH2WrongIdx(null);
            setShowH2Modal(true);
          }
        },
        {
          id: 'front_door_1f',
          x: 92, y: 275, w: 64, h: 95,
          label: homeBranch === 'A' ? '開啟安全大門離開住宅' : '住宅大門（已遭火煙阻斷）',
          onInteract: () => {
            if (!h2Observed) {
              showFeedback('warning', '請先在客廳「安全遠距觀察點」判斷！', '不要直接衝向大門，請先退回客廳藍色安全觀察點評估出口安全。');
              return;
            }
            if (homeBranch === 'A') {
              recordAssessment('H2_2', true, '判斷住宅主要出口可安全通行', 'home_1F');
              recordAssessment('H2_3', true, '沿安全通道前往大門順利離開住宅', 'home_1F');
              recordAssessment('H3_1', true, '逃生過程避開危險區域', 'home_1F');
              recordAssessment('H3_2', true, '確認主要出口暢通無需退守', 'home_1F');
              recordAssessment('H3_3', true, '順利撤離至屋外安全處', 'home_1F');
              recordAssessment('H4_1', true, '於屋外安全處撥打 119 通報住宅地址', 'home_1F');
              recordAssessment('H4_2', true, '說明火源與人員均已安全撤出', 'home_1F');
              recordAssessment('H5_1', true, '留在屋外安全處不返回火場', 'home_1F');
              recordAssessment('H5_2', true, '在屋外明顯處引導消防人員', 'home_1F');
              showFeedback('success', '主要出口安全，順利逃出住宅！', '你冷靜觀察並由安全的大門成功撤離至屋外！');
              setTimeout(() => onCompleteStage(), 1250);
            } else {
              recordAssessment('H2_3', false, '主要出口受阻後仍嘗試接近大門', 'home_1F');
              showFeedback('error', '大門通道已被濃煙與火勢阻斷！', '絕對不可強行穿越濃煙！請立即轉身走「1F 室內樓梯」返回 2 樓尋找相對安全的房間關門避難。');
            }
          }
        },
        {
          id: 'home_stairs_1f',
          x: 790, y: 260, w: 72, h: 90,
          label: '走室內樓梯返回 2 樓尋找避難空間',
          onInteract: () => {
            if (!h2Observed) {
              showFeedback('warning', '請先在客廳「安全遠距觀察點」觀察大門！', '請先移動至客廳藍色安全觀察點完成 H2 出口狀況判斷。');
              return;
            }
            setFloorLevel(2);
            playerRef.current.x = 735;
            playerRef.current.y = 305;
            setTaskPhase('H3');
            showFeedback('info', '已返回 2 樓走廊', '請避開濃煙與塑膠門浴室，進入左側具「實心木門與對外窗」的主臥室並關門！');
          }
        },
        {
          id: 'supp_P1_clothing_fire',
          isSupplementary: true,
          practiceId: 'P1',
          icon: '🔥',
          badge: '補充練習：衣物著火',
          x: 680, y: 125, w: 58, h: 52,
          label: '體驗補充練習：身上衣物著火「停躺滾」',
          onInteract: () => onOpenInScenePractice('P1')
        },
        {
          id: 'supp_P7_electrical_box',
          isSupplementary: true,
          practiceId: 'P7',
          icon: '⚡',
          badge: '補充練習：配電箱火災',
          x: 775, y: 475, w: 58, h: 52,
          label: '體驗補充練習：配電箱冒煙火災應變',
          onInteract: () => onOpenInScenePractice('P7')
        }
      ];
    }
  }, [
    floorLevel,
    h1Detected,
    h1AlertedFamily,
    taskPhase,
    bedroomDoorClosed,
    called119,
    h2Observed,
    homeBranch,
    recordAssessment,
    showFeedback,
    onOpenInScenePractice,
    onCompleteStage
  ]);

  // 2.5D Canvas Game Loop (Home)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const W = 1280;
    const H = 640;

    const render = (time) => {
      const walls = floorLevel === 2
        ? [
            { x: 60, y: 80, w: 1160, h: 26 },
            { x: 60, y: 560, w: 1160, h: 26 },
            { x: 60, y: 80, w: 20, h: 506 },
            { x: 1200, y: 80, w: 20, h: 506 },
            // Master Bedroom Right Wall (Door gap y: 265..365)
            { x: 430, y: 80, w: 20, h: 185 },
            { x: 430, y: 365, w: 20, h: 220 },
            // Bathroom Left Wall (Door gap y: 270..355)
            { x: 920, y: 80, w: 20, h: 190 },
            { x: 920, y: 355, w: 20, h: 230 },
            // Bedroom Furniture Colliders
            { x: 120, y: 245, w: 130, h: 95 },
            { x: 255, y: 120, w: 80, h: 42 }
          ]
        : [
            { x: 60, y: 80, w: 1160, h: 26 },
            { x: 60, y: 560, w: 1160, h: 26 },
            { x: 60, y: 80, w: 20, h: 506 },
            { x: 1200, y: 80, w: 20, h: 506 },
            // Kitchen / Hallway Partition Wall (Opening y: 255..395)
            { x: 390, y: 80, w: 22, h: 175 },
            { x: 390, y: 395, w: 22, h: 190 },
            // Living Room Sofa & Dining Table Colliders
            { x: 470, y: 140, w: 145, h: 48 },
            { x: 660, y: 445, w: 115, h: 55 }
          ];

      const dangerZones = floorLevel === 1
        ? (homeBranch === 'B'
            ? [
                {
                  id: 'home_entrance_dense_smoke',
                  x: 155, y: 205, w: 225, h: 245,
                  type: 'smoke',
                  msg: '玄關與廚房周邊濃煙火勢猛烈，不可強行穿越！請退回客廳安全觀察點並返回 2 樓避難。',
                  onHit: () => recordAssessment('H2_3', false, '嘗試強行進入 1 樓玄關濃煙危險區', 'home_1F')
                },
                {
                  id: 'kitchen_fire_source',
                  x: 240, y: 112, w: 110, h: 75,
                  type: 'fire',
                  msg: '廚房爐火油鍋起火高溫危險！請勿靠近。',
                  onHit: () => {}
                }
              ]
            : [])
        : (taskPhase === 'H3' || taskPhase === 'H4' || taskPhase === 'H5'
            ? [
                {
                  id: '2f_stair_rising_smoke',
                  x: 780, y: 365, w: 105, h: 155,
                  type: 'smoke',
                  msg: '1 樓濃煙已開始沿樓梯間向上竄升！切勿下樓，請立即進入左側主臥室關門避難。',
                  onHit: () => {
                    const targetItem = taskPhase === 'H5' ? 'H5_1' : 'H3_1';
                    recordAssessment(targetItem, false, '嘗試進入 2 樓樓梯間上升濃煙區', 'home_2F');
                  }
                }
              ]
            : []);

      const p = playerRef.current;
      let dx = 0;
      let dy = 0;
      if (!paused) {
        if (keysRef.current['ArrowUp'] || keysRef.current['w']) { dy -= 1; p.facing = 'up'; }
        if (keysRef.current['ArrowDown'] || keysRef.current['s']) { dy += 1; p.facing = 'down'; }
        if (keysRef.current['ArrowLeft'] || keysRef.current['a']) { dx -= 1; p.facing = 'left'; }
        if (keysRef.current['ArrowRight'] || keysRef.current['d']) { dx += 1; p.facing = 'right'; }
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const moveSpeed = p.crouching ? p.speed * 0.72 : p.speed;
        const vx = (dx / len) * moveSpeed;
        const vy = (dy / len) * moveSpeed;
        p.moving = true;

        const collides = (nx, ny) => {
          for (const w of walls) {
            if (nx + p.r > w.x && nx - p.r < w.x + w.w && ny + p.r > w.y && ny - p.r < w.y + w.h) {
              return true;
            }
          }
          return false;
        };

        let touchedDangerThisFrame = false;
        const hitsDanger = (nx, ny) => {
          for (const dz of dangerZones) {
            if (nx + p.r > dz.x && nx - p.r < dz.x + dz.w && ny + p.r > dz.y && ny - p.r < dz.y + dz.h) {
              touchedDangerThisFrame = true;
              if (!inDangerContactRef.current) {
                inDangerContactRef.current = true;
                setDangerZoneAttempts((c) => c + 1);
                logBehaviorEvent(`home_${floorLevel}F`, 'danger_zone_attempt', dz.id);
                if (dz.onHit) dz.onHit();
                showFeedback('warning', '危險區域阻擋！', dz.msg);
              }
              return true;
            }
          }
          return false;
        };

        const currentlyStuck = collides(p.x, p.y);
        if ((currentlyStuck || !collides(p.x + vx, p.y)) && !hitsDanger(p.x + vx, p.y)) p.x += vx;
        if ((currentlyStuck || !collides(p.x, p.y + vy)) && !hitsDanger(p.x, p.y + vy)) p.y += vy;

        if (!touchedDangerThisFrame) {
          inDangerContactRef.current = false;
        }
      } else {
        p.moving = false;
        inDangerContactRef.current = false;
      }

      let closest = null;
      let minDist = 76;
      for (const obj of interactiveObjects) {
        const cx = obj.x + obj.w / 2;
        const cy = obj.y + obj.h / 2;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < minDist) {
          minDist = d;
          closest = obj;
        }
      }
      const nextId = closest ? closest.id : null;
      if (nextId !== lastNearbyIdRef.current) {
        lastNearbyIdRef.current = nextId;
        setNearbyObj(closest);
      }

      // Draw 2.5D Home Scene
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);

      drawHomeSkylineHeader(ctx, W, floorLevel, time);

      if (floorLevel === 2) {
        drawArchitecturalRoom(ctx, 80, 106, 350, 454, '#7c2d12', '#fef3c7', '2F 主臥室（相對安全空間）', '具實心木門・對外窗・電話', { lx: 105, ly: 492, lw: 295 });
        drawArchitecturalRoom(ctx, 450, 106, 470, 454, '#475569', '#e2e8f0', '2F 住宅走廊與樓梯間', '觀察警報・通知家人', { lx: 562, ly: 405, lw: 205 });
        drawArchitecturalRoom(ctx, 940, 106, 260, 454, '#0f766e', '#ccfbf1', '2F 浴室（塑膠門・有通風口）', '不耐高溫且易灌入濃煙', { lx: 952, ly: 372, lw: 236 });

        // Master Bedroom Furniture: Rug, Double Bed, Blanket, Nightstand with Lamp, Desk with Laptop, Closet, Curtains
        ctx.fillStyle = 'rgba(217, 119, 6, 0.2)';
        ctx.fillRect(110, 225, 195, 150);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(120, 245, 130, 95);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(128, 255, 28, 32);
        ctx.fillRect(128, 298, 28, 32);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(175, 248, 70, 89);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(135, 165, 52, 52);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(152, 182, 10, 0, Math.PI * 2);
        ctx.fill();

        // Study Desk (with Laptop) & Closet
        ctx.fillStyle = '#92400e';
        ctx.fillRect(255, 120, 80, 42);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(280, 130, 28, 18);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(345, 125, 62, 62);

        // Exterior Window & Curtains on West Wall
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(82, 290, 14, 120);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(96, 282, 12, 18);
        ctx.fillRect(96, 400, 12, 18);
        ctx.fillStyle = '#0284c7';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('對外窗', 102, 354);

        // 2F Hallway Smoke Detector, Console Table & Laundry Basket
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(645, 145, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = Math.sin(time * 0.02) > 0 ? '#ef4444' : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(645, 145, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(480, 114, 90, 26);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(865, 495, 38, 36);

        // Solid Wood Door vs Plastic Bathroom Door
        ctx.fillStyle = bedroomDoorClosed ? '#10b981' : '#92400e';
        ctx.fillRect(433, 265, 14, 100);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(923, 270, 14, 85);

        // Bathroom Fixtures (Bathtub, Sink Vanity, Toilet, Exhaust Vent)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1080, 125, 85, 55);
        ctx.beginPath();
        ctx.arc(1010, 150, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(1115, 225, 45, 36);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(1035, 112, 32, 16);

        // Stairwell with Step Treads
        ctx.fillStyle = '#64748b';
        ctx.fillRect(785, 245, 85, 125);
        ctx.strokeStyle = '#cbd5e1';
        for (let sy = 260; sy < 365; sy += 16) {
          ctx.beginPath();
          ctx.moveTo(788, sy);
          ctx.lineTo(867, sy);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('室內樓梯', 827, 312);

        if (taskPhase === 'H3' || taskPhase === 'H4' || taskPhase === 'H5') {
          drawDenseSmokeZone(ctx, 780, 365, 105, 155, time, '樓梯竄升濃煙');
        }

        // Family NPCs on Home 2F
        drawNpcCharacter25D(ctx, {
          x: 525, y: 215, name: '媽媽', role: 'family',
          shirtColor: '#ec4899', hairColor: '#451a03', facing: 'right',
          speech: h1AlertedFamily ? '快去一樓安全處觀察大門！' : '樓下好像有焦味！'
        }, time);

        drawNpcCharacter25D(ctx, {
          x: 205, y: 395, name: '妹妹', role: 'family',
          shirtColor: '#facc15', hairColor: '#1e293b', facing: 'left',
          speech: bedroomDoorClosed ? '關好實心木門了！' : '快把房門關起來！'
        }, time);
      } else {
        // Home 1F
        drawArchitecturalRoom(ctx, 80, 106, 360, 454, '#78350f', '#fde68a', '1F 廚房與玄關大門', '起火點與主要出口', { lx: 162, ly: 492, lw: 218 });
        drawArchitecturalRoom(ctx, 460, 106, 740, 454, '#334155', '#e2e8f0', '1F 客廳與安全遠距觀察點', '先於觀察點判斷大門狀況', { lx: 895, ly: 120, lw: 285 });

        // Front Door
        ctx.fillStyle = homeBranch === 'A' ? '#10b981' : '#ef4444';
        ctx.fillRect(84, 270, 18, 105);
        drawExitSign25D(ctx, 110, 242, '大門 EXIT');

        // Entrance Shoe Cabinet & Kitchen Appliances (Refrigerator + Stove Counter)
        ctx.fillStyle = '#92400e';
        ctx.fillRect(105, 450, 42, 85);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(185, 114, 52, 46);
        ctx.fillStyle = '#475569';
        ctx.fillRect(245, 114, 130, 38);

        // Living Room Area Rug, Sofa, Coffee Table, TV Console, Floor Lamp & Dining Table with Chairs
        ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
        ctx.fillRect(455, 130, 175, 145);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(470, 140, 145, 48);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(495, 215, 95, 36);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(485, 515, 115, 28);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(505, 520, 75, 10);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(635, 155, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(660, 445, 115, 55);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(680, 428, 26, 14);
        ctx.fillRect(730, 428, 26, 14);
        ctx.fillRect(680, 504, 26, 14);
        ctx.fillRect(730, 504, 26, 14);

        // Safe Remote Observation Point Zone in Living Room
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(430, 265, 86, 95);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(430, 265, 86, 95);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('安全遠距', 473, 308);
        ctx.fillText('觀察點', 473, 324);
        ctx.restore();

        // 1F Stairwell back to 2F
        ctx.fillStyle = '#64748b';
        ctx.fillRect(785, 245, 85, 125);
        ctx.strokeStyle = '#cbd5e1';
        for (let sy = 260; sy < 365; sy += 16) {
          ctx.beginPath();
          ctx.moveTo(788, sy);
          ctx.lineTo(867, sy);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('室內樓梯', 827, 312);

        // Kitchen Fire & Entrance Smoke (Branch B blocks front door; Branch A keeps front door clear)
        drawDynamicFire(ctx, 295, 148, 26, time);
        if (homeBranch === 'B') {
          drawDenseSmokeZone(ctx, 155, 205, 225, 245, time, '玄關大門濃煙阻斷');
        }
      }

      drawWalls25D(ctx, walls);
      drawInteractiveMarkers(ctx, interactiveObjects, nearbyObj, time, practiceRecords);
      drawPlayerAvatar25D(ctx, p, time);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    floorLevel,
    homeBranch,
    taskPhase,
    bedroomDoorClosed,
    h1AlertedFamily,
    paused,
    showH2Modal,
    showPhoneModal,
    practiceRecords,
    interactiveObjects,
    nearbyObj,
    recordAssessment,
    logBehaviorEvent,
    setDangerZoneAttempts,
    showFeedback
  ]);

  const currentPrompt = taskPrompts[taskPhase];
  const currentInScenePractice = SUPPLEMENTARY_PRACTICES.find((p) => p.id === activeInScenePracticeId);

  // 3-step 119 Emergency Call Configuration
  const phoneCallSteps = [
    {
      question: '119 執勤員：「119 勤務中心，請問發生什麼事？請先提供正確的住宅完整地址與起火樓層。」',
      options: [
        {
          label: '「台北市大安區和平東路二段 100 號 2 樓住宅失火，目前 1 樓廚房與玄關冒出濃煙！」',
          isCorrect: true
        },
        {
          label: '「我家著火了，就在我們學校附近那條街上，你們快點派車過來！」',
          isCorrect: false,
          feedback: '未提供明確的縣市、路名、門牌號碼與樓層，消防車將無法在第一時間精準定位抵達！'
        },
        {
          label: '「先不要問地址，你們等我衝下樓去看看廚房火有沒有熄滅再告訴你！」',
          isCorrect: false,
          feedback: '切勿冒險離開相對安全空間或延誤報案，必須第一時間清楚報出完整地址與樓層！'
        }
      ]
    },
    {
      question: '119 執勤員：「收到！請問你們目前受困在屋內哪一個位置？有幾個人受困？」',
      options: [
        {
          label: '「我們共有 2 人受困在 2 樓前方有對外窗的主臥室內，已經關閉實心木門阻隔濃煙。」',
          isCorrect: true
        },
        {
          label: '「我們現在躲在沒有窗戶的浴室衣櫃裡面，應該很安全不用救我們。」',
          isCorrect: false,
          feedback: '誤報受困位置會誤導消防員搜救方向，且浴室塑膠門與衣櫃並不安全，應準確回報 2 樓有對外窗的主臥室！'
        },
        {
          label: '「我也不知道我在幾樓，反正我現在要把門打開衝進濃煙走廊了。」',
          isCorrect: false,
          feedback: '絕對不可開門衝進濃煙走廊！請準確回報所在房間與人數並留在關門室內等待救援。'
        }
      ]
    },
    {
      question: '119 執勤員：「消防隊已出發前往該地址，請留在主臥室關門等待並到窗邊示意！請問最後該怎麼做？」',
      options: [
        {
          label: '「好的，我們會留在主臥室不開門闖濃煙，立刻到對外窗邊揮動鮮豔衣物示意位置！」',
          isCorrect: true
        },
        {
          label: '「好，那我現在馬上掛掉電話把大門全部打開通風，自己衝下樓去找消防員！」',
          isCorrect: false,
          feedback: '開門與衝入濃煙走廊極度危險！應留在相對安全的主臥室，在窗邊揮動衣物或發出聲音引導救援。'
        }
      ]
    }
  ];

  return (
    <div className="w-full max-w-6xl bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-2xl flex flex-col gap-2.5">
      {/* Top Task HUD + Escape Timer */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-xs font-bold">
              住宅正式評分任務（{floorLevel === 2 ? '2F 臥室與走廊' : '1F 客廳與玄關'}・分支 {homeBranch}）
            </span>
            <span className="text-sm sm:text-base font-bold text-white">{currentPrompt.code}</span>
          </div>
          <p className="text-sm text-amber-200">{currentPrompt.hint}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className={`px-3.5 py-1.5 rounded-xl border font-mono text-sm sm:text-base font-bold flex items-center gap-1.5 ${
            paused
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              : 'bg-slate-900 border-slate-700 text-sky-300'
          }`}>
            <Clock className="w-4 h-4" />
            <span>{paused ? '⏸ 計時暫停' : '⏱ 逃生時間'} {formatDuration(escapeTimeSec)}</span>
          </div>

          <div className="hidden xl:flex items-center gap-1 text-xs">
            {['H1', 'H2', 'H3', 'H4', 'H5'].map((t) => (
              <span
                key={t}
                className={`px-2 py-1 rounded-lg font-bold ${
                  taskPhase === t
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackToast && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-start justify-between gap-3 text-sm sm:text-base ${
            feedbackToast.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : feedbackToast.type === 'error'
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              : feedbackToast.type === 'warning'
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
              : 'bg-sky-500/15 border-sky-500/40 text-sky-200'
          }`}
        >
          <div>
            <div className="font-bold text-base">{feedbackToast.title}</div>
            <div className="opacity-95 mt-0.5">{feedbackToast.text}</div>
          </div>
          <button
            onClick={() => setFeedbackToast(null)}
            className="text-xs px-2.5 py-1 rounded bg-slate-900/70 hover:bg-slate-900 text-slate-300 shrink-0 cursor-pointer"
          >
            關閉
          </button>
        </div>
      )}

      {/* 2.5D Game Canvas */}
      <div className="relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-inner">
        <canvas ref={canvasRef} width={1280} height={640} className="w-full h-full block" />
      </div>

      {/* H2 Safe Observation Multi-Attempt Decision Modal */}
      {showH2Modal && (
        <BranchDecisionModal
          badge={`H2 安全遠距觀察判斷（分支 ${homeBranch}）`}
          title="你已抵達 1 樓客廳安全觀察點，請判斷住宅大門狀況"
          scenarioText={
            homeBranch === 'B'
              ? '從安全遠距觀察點望去，廚房與玄關大門通道已被濃煙與火勢阻斷，能見度極低且熱氣逼人！請問你接下來應該採取什麼行動？'
              : '從安全遠距觀察點望去，雖然廚房角落冒出小火，但通往玄關大門的通道完全沒有濃煙阻擋，大門可安全開啟！請問你接下來應該採取什麼行動？'
          }
          options={
            homeBranch === 'B'
              ? [
                  {
                    label: '判定主要出口不安全：立即停止前進，轉身走樓梯退回 2 樓尋找相對安全房間關門避難',
                    isCorrect: true,
                    action: () => {
                      recordAssessment('H2_2', true, '正確判斷主要出口已被火煙阻斷不安全', 'home_1F');
                      recordAssessment('H2_3', true, '停止前進並轉向尋找替代避難空間', 'home_1F');
                      setShowH2Modal(false);
                      setTaskPhase('H3');
                      showFeedback('success', 'H2 判斷正確！(+20分)', '你冷靜在安全位置判斷出口受阻並停止前進！請立即走樓梯回到 2 樓尋找相對安全空間。');
                    }
                  },
                  {
                    label: '用衣服掩住口鼻，低頭閉眼直接衝過玄關濃煙去開大門',
                    isCorrect: false,
                    targetItemId: 'H2_3',
                    feedback: '濃煙高溫與有毒氣體會讓人瞬間昏迷，主要出口受阻時絕對不可強行穿越濃煙！'
                  },
                  {
                    label: '原地站在客廳觀察點不動，等火勢自己慢慢變小再決定',
                    isCorrect: false,
                    targetItemId: 'H2_2',
                    feedback: '火煙會迅速蔓延至客廳，確認大門受阻後必須立即退回 2 樓尋找具實心門與對外窗的避難空間。'
                  }
                ]
              : [
                  {
                    label: '判定主要出口安全：沿無煙通道前往玄關大門離開住宅至屋外安全處',
                    isCorrect: true,
                    action: () => {
                      recordAssessment('H2_2', true, '正確判斷主要出口安全無煙', 'home_1F');
                      recordAssessment('H2_3', true, '朝安全大門移動準備撤離住宅', 'home_1F');
                      setShowH2Modal(false);
                      showFeedback('success', 'H2 判斷正確！(+20分)', '大門通道安全暢通！請直接前往左側玄關大門離開住宅。');
                    }
                  },
                  {
                    label: '雖然大門完全無煙安全，但還是跑回 2 樓躲進塑膠門浴室反鎖',
                    isCorrect: false,
                    targetItemId: 'H2_3',
                    feedback: '主要出口既然安全暢通，向外離開建築物是最直接安全的選擇，切勿留在火場建築內！'
                  },
                  {
                    label: '先衝進廚房拿水壺潑水滅火，再回樓上收拾書包',
                    isCorrect: false,
                    targetItemId: 'H2_3',
                    feedback: '油鍋與電器火災不可貿然潑水，且逃生時不應回頭收拾物品！'
                  }
                ]
          }
          wrongFeedback={h2WrongFeedback}
          wrongIdx={h2WrongIdx}
          onSelectWrong={(opt, idx) => {
            setH2WrongIdx(idx);
            setH2WrongFeedback(opt.feedback);
            logBehaviorEvent('home_1F', 'h2_branch_wrong_choice', opt.label);
            if (opt.targetItemId) {
              recordAssessment(opt.targetItemId, false, opt.label, 'home_1F');
            }
          }}
        />
      )}

      {/* H4 3-Step 119 Emergency Call Modal (Allows clicking wrong choices with feedback) */}
      {showPhoneModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center animate-pulse">
                  <PhoneCall className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-red-400">H4 緊急報案通話（步驟 {phoneStep + 1} / 3）</span>
                  <h3 className="text-xl font-bold text-white">119 火災求救通報系統</h3>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-slate-800 text-xs font-mono text-amber-300">
                通話中 00:1{phoneStep + 2}
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-base text-slate-200 leading-relaxed">
              {phoneCallSteps[phoneStep].question}
            </div>

            {phoneWrongFeedback && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm sm:text-base">
                <span className="font-bold">通報觀念提醒：</span>
                {phoneWrongFeedback}
              </div>
            )}

            <div className="space-y-2.5">
              {phoneCallSteps[phoneStep].options.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (opt.isCorrect) {
                      setPhoneWrongFeedback('');
                      setPhoneWrongIdx(null);
                      if (phoneStep === 0) {
                        recordAssessment('H4_1', true, '撥打 119 並清楚提供住宅完整地址與樓層', 'home_2F');
                        setPhoneStep(1);
                      } else if (phoneStep === 1) {
                        recordAssessment('H4_2', true, '清楚說明所在主臥室位置、受困人數與關門狀況', 'home_2F');
                        setPhoneStep(2);
                      } else {
                        setCalled119(true);
                        setShowPhoneModal(false);
                        setTaskPhase('H5');
                        showFeedback('success', 'H4 119 通報完成！(+15分)', '你已提供完整地址、樓層、所在房間與受困人數！現在請前往主臥室「對外窗」揮動衣物示意救援位置。');
                      }
                    } else {
                      setPhoneWrongIdx(idx);
                      setPhoneWrongFeedback(opt.feedback);
                      logBehaviorEvent('home_2F', '119_call_wrong_choice', opt.label);
                      if (phoneStep === 0) {
                        recordAssessment('H4_1', false, opt.label, 'home_2F');
                      } else {
                        recordAssessment('H4_2', false, opt.label, 'home_2F');
                      }
                    }
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition text-sm sm:text-base leading-relaxed cursor-pointer ${
                    phoneWrongIdx === idx
                      ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 hover:border-red-400 text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* In-Scene Supplementary Practice Modal (Timer Paused) */}
      {currentInScenePractice && (
        <InScenePracticeModal
          practice={currentInScenePractice}
          record={practiceRecords[currentInScenePractice.id]}
          onSaveRecord={(rec) =>
            setPracticeRecords((prev) => ({
              ...prev,
              [currentInScenePractice.id]: { ...rec, triggeredInScene: true }
            }))
          }
          onClose={() => setActiveInScenePracticeId(null)}
        />
      )}

      <GameControlsOverlay
        keysRef={keysRef}
        crouching={crouching}
        onToggleCrouch={() => setCrouching((c) => !c)}
        onTriggerInteract={() => nearbyObj && nearbyObj.onInteract()}
        nearbyObj={nearbyObj}
      />
    </div>
  );
}

// ============================================================================
// SHARED MULTI-ATTEMPT BRANCH DECISION MODAL
// ============================================================================
function BranchDecisionModal({ badge, title, scenarioText, options, wrongFeedback, wrongIdx, onSelectWrong }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="space-y-1.5">
          <span className="px-3 py-1 rounded-full bg-orange-500/20 text-orange-300 text-xs font-bold">
            {badge}
          </span>
          <h3 className="text-xl sm:text-2xl font-bold text-white">{title}</h3>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{scenarioText}</p>
        </div>

        {wrongFeedback && (
          <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm sm:text-base leading-relaxed">
            <span className="font-bold">⚠️ 錯誤判斷說明（請重新選擇正確應變）：</span>
            {wrongFeedback}
          </div>
        )}

        <div className="space-y-2.5">
          {options.map((opt, idx) => (
            <button
              key={idx}
              onClick={() => {
                if (opt.isCorrect) {
                  opt.action();
                } else {
                  onSelectWrong(opt, idx);
                }
              }}
              className={`w-full text-left p-4 rounded-2xl border transition text-sm sm:text-base leading-relaxed cursor-pointer ${
                wrongIdx === idx
                  ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                  : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 hover:border-orange-400 text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SHARED IN-SCENE SUPPLEMENTARY PRACTICE MODAL (UNNUMBERED OPTIONS)
// ============================================================================
function InScenePracticeModal({ practice, record, onSaveRecord, onClose }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [errors, setErrors] = useState(record?.errors || 0);
  const [selectedActions, setSelectedActions] = useState([]);
  const [stepFeedback, setStepFeedback] = useState(null);
  const [completedNow, setCompletedNow] = useState(Boolean(record?.completed));

  // Deterministic shuffle per step so correct answer is not always first
  const shuffledOptions = useMemo(() => {
    const step = practice.steps[stepIdx];
    if (!step) return [];
    const arr = step.options.map((o, i) => ({ ...o, origIdx: i }));
    const shift = (practice.id.charCodeAt(1) + stepIdx) % arr.length;
    return [...arr.slice(shift), ...arr.slice(0, shift)];
  }, [practice, stepIdx]);

  const currentStep = practice.steps[stepIdx];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-teal-500/40 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div>
            <span className="px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold">
              情境內補充練習（計時器已暫停・不影響正式總分）
            </span>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-1.5">{practice.title}</h3>
            <p className="text-sm text-slate-400">{practice.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm cursor-pointer"
          >
            返回逃生情境
          </button>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="text-sm font-bold text-amber-300">情境說明：{practice.scenario}</div>
          <div className="text-sm text-slate-400">{practice.hint}</div>
        </div>

        {selectedActions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">已執行順序：</span>
            {selectedActions.map((act, i) => (
              <span key={i} className="px-2.5 py-1 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-200">
                {act}
              </span>
            ))}
          </div>
        )}

        {!completedNow && currentStep ? (
          <div className="space-y-3">
            <div className="text-base font-bold text-white">
              步驟 {stepIdx + 1} / {practice.steps.length}：{currentStep.prompt}
            </div>

            {stepFeedback && (
              <div
                className={`p-3.5 rounded-2xl border text-sm sm:text-base ${
                  stepFeedback.correct
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                }`}
              >
                {stepFeedback.text}
              </div>
            )}

            <div className="space-y-2.5">
              {shuffledOptions.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (opt.correct) {
                      const nextActions = [...selectedActions, opt.text];
                      setSelectedActions(nextActions);
                      setStepFeedback({ correct: true, text: opt.feedback });
                      if (stepIdx + 1 < practice.steps.length) {
                        setTimeout(() => {
                          setStepFeedback(null);
                          setStepIdx(stepIdx + 1);
                        }, 650);
                      } else {
                        setCompletedNow(true);
                        onSaveRecord({
                          completed: true,
                          steps: nextActions,
                          errors,
                          result: 'completed_in_scene',
                          completedAt: new Date().toISOString()
                        });
                      }
                    } else {
                      const nextErr = errors + 1;
                      setErrors(nextErr);
                      setStepFeedback({ correct: false, text: opt.feedback });
                      onSaveRecord({
                        completed: false,
                        steps: selectedActions,
                        errors: nextErr,
                        result: 'in_progress'
                      });
                    }
                  }}
                  className="w-full text-left p-4 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 hover:border-teal-400 text-slate-100 text-sm sm:text-base transition cursor-pointer"
                >
                  {opt.text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-5 space-y-3">
            <div className="text-lg font-bold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              <span>已完成本項補充練習！</span>
            </div>
            <p className="text-sm sm:text-base text-slate-200">{practice.takeaway}</p>
            <div className="flex justify-end pt-1">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base cursor-pointer"
              >
                繼續逃生任務
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 2.5D CANVAS ARCHITECTURAL & CHARACTER DRAWING HELPERS
// ============================================================================
function drawSchoolSkylineHeader(ctx, W, floorLevel, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 80);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    floorLevel === 2
      ? '🏫 國立實驗國中教學大樓 — 2 樓平面剖面視角'
      : '🏫 國立實驗國中校園 — 1 樓穿堂與戶外操場集合區',
    64,
    46
  );

  // Flashing Fire Alarm Indicator
  const blink = Math.sin(time * 0.015) > 0;
  ctx.fillStyle = blink ? '#ef4444' : '#7f1d1d';
  ctx.beginPath();
  ctx.arc(W - 190, 40, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('火警警鈴運作中', W - 172, 45);
}

function drawHomeSkylineHeader(ctx, W, floorLevel, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, '#292524');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 80);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    floorLevel === 2
      ? '🏠 兩層樓透天住宅 — 2 樓臥室・走廊・浴室平面剖面視角'
      : '🏠 兩層樓透天住宅 — 1 樓客廳・廚房・玄關大門平面剖面視角',
    64,
    46
  );

  const blink = Math.sin(time * 0.018) > 0;
  ctx.fillStyle = blink ? '#f97316' : '#7c2d12';
  ctx.beginPath();
  ctx.arc(W - 195, 40, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fed7aa';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('住宅住警器警報中', W - 177, 45);
}

function drawArchitecturalRoom(ctx, x, y, w, h, wallHeaderColor, floorColor, title, subtitle, labelPos = null) {
  // Floor base
  ctx.fillStyle = floorColor;
  ctx.fillRect(x, y, w, h);

  // Subtle architectural floor tile grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = x; gx < x + w; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y; gy < y + h; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  // Room title badge (positioned in clear floor space away from furniture & hotspots)
  const badgeX = labelPos?.lx ?? x + 12;
  const badgeY = labelPos?.ly ?? y + 10;
  const badgeW = labelPos?.lw ?? Math.min(w - 24, 300);

  ctx.fillStyle = wallHeaderColor;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(badgeX, badgeY, badgeW, 42);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, badgeX + 8, badgeY + 17);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '11px sans-serif';
  ctx.fillText(subtitle, badgeX + 8, badgeY + 34);
}

function drawWalls25D(ctx, walls) {
  walls.forEach((w) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  });
}

function drawExitSign25D(ctx, x, y, label) {
  ctx.fillStyle = '#059669';
  ctx.fillRect(x, y, 74, 22);
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, 74, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 37, y + 15);
}

function drawDynamicFire(ctx, cx, cy, radius, time) {
  const pulse = Math.sin(time * 0.015) * 4;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius + pulse + 14);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.85)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + pulse + 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, cy - 3, radius * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawDenseSmokeZone(ctx, x, y, w, h, time, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(x, y, w, h);

  // Swirling smoke puffs
  for (let i = 0; i < 8; i++) {
    const px = x + ((i * 53 + time * 0.04) % w);
    const py = y + ((i * 37 + Math.sin(time * 0.005 + i) * 14 + h) % h);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(51, 65, 85, 0.75)' : 'rgba(30, 41, 59, 0.8)';
    ctx.beginPath();
    ctx.arc(px, py, 24 + (i % 3) * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`⚠ ${label}`, x + w / 2, y + h / 2);
  ctx.restore();
}

function drawInteractiveMarkers(ctx, objects, nearbyObj, time, practiceRecords) {
  objects.forEach((obj) => {
    const cx = obj.x + obj.w / 2;
    const cy = obj.y + obj.h / 2;
    const isNear = nearbyObj && nearbyObj.id === obj.id;
    const bob = Math.sin(time * 0.008) * 3;

    if (obj.isSupplementary) {
      const done = Boolean(practiceRecords?.[obj.practiceId]?.completed);
      ctx.save();
      ctx.fillStyle = done ? 'rgba(16, 185, 129, 0.25)' : 'rgba(20, 184, 166, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, isNear ? 28 : 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = done ? '#34d399' : '#2dd4bf';
      ctx.lineWidth = isNear ? 3 : 2;
      ctx.stroke();

      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obj.icon || '🧯', cx, cy + 6 + bob);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(cx - 56, cy - 38 + bob, 112, 18);
      ctx.fillStyle = done ? '#6ee7b7' : '#5eead4';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(done ? `✓ ${obj.badge}` : obj.badge, cx, cy - 26 + bob);
      ctx.restore();
    } else if (isNear) {
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.strokeRect(obj.x - 3, obj.y - 3, obj.w + 6, obj.h + 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(cx - 85, obj.y - 28 + bob, 170, 22);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('按 E 或點擊「互動」', cx, obj.y - 13 + bob);
      ctx.restore();
    }
  });
}

function drawNpcCharacter25D(ctx, npc, time) {
  const { x, y, name, shirtColor, hairColor, crouching, speech } = npc;
  const bob = Math.sin(time * 0.007 + x) * 1.5;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyH = crouching ? 12 : 18;
  const headY = crouching ? y - 6 + bob : y - 12 + bob;

  // Torso
  ctx.fillStyle = shirtColor;
  ctx.fillRect(x - 9, headY + 7, 18, bodyH);

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(x, headY, 8, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(x, headY - 2, 8, Math.PI, 0);
  ctx.fill();

  // Name tag
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fillRect(x - 26, y + 17, 52, 15);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, x, y + 28);

  // Speech bubble
  if (speech) {
    const bw = Math.max(88, speech.length * 11 + 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillRect(x - bw / 2, headY - 32, bw, 19);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - bw / 2, headY - 32, bw, 19);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(speech, x, headY - 19);
  }
  ctx.restore();
}

function drawPlayerAvatar25D(ctx, p, time) {
  const walkOffset = p.moving ? Math.sin(time * 0.025) * 3 : 0;
  ctx.save();

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 15, p.crouching ? 17 : 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(p.x - 7, p.y + 4, 5, 10 + walkOffset);
  ctx.fillRect(p.x + 2, p.y + 4, 5, 10 - walkOffset);

  // Torso (Junior High Uniform Jacket)
  const torsoY = p.crouching ? p.y - 4 : p.y - 10;
  const torsoH = p.crouching ? 12 : 17;
  ctx.fillStyle = '#f97316';
  ctx.fillRect(p.x - 10, torsoY, 20, torsoH);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(p.x - 10, torsoY, 20, torsoH);

  // Head
  const headY = p.crouching ? p.y - 10 : p.y - 18;
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(p.x, headY, 9, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(p.x, headY - 2, 9, Math.PI, 0);
  ctx.fill();

  // Player indicator badge
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.crouching ? '▼ 你（低姿勢）' : '▼ 你', p.x, headY - 14);
  ctx.restore();
}

// ============================================================================
// MODULE 7: RESULTS SCREEN (100-PT SCHOOL + 100-PT HOME + 5 DIMENSIONS + SE)
// ============================================================================
function ResultsScreen({
  participantId,
  measurementTime,
  computedScores,
  selfEfficacy,
  itemRecords,
  dangerZoneAttempts,
  schoolTimeSec,
  homeTimeSec,
  pairedComparison,
  onNext
}) {
  const totalErrors = Object.values(itemRecords).reduce((s, r) => s + (r?.errors || 0), 0);

  return (
    <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange-400">步驟 11 / 15</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">正式火災逃生能力評分結果</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            參與者編號：{participantId} ・ 測量時間：{measurementTime} ・ 採初次反應計分原則
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sky-300 font-mono">
            總逃生時間：{formatDuration(schoolTimeSec + homeTimeSec)}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-rose-300 font-mono">
            任務錯誤：{totalErrors} 次 ・ 危險區嘗試：{dangerZoneAttempts} 次
          </span>
        </div>
      </div>

      {/* Three Core Score Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5">
          <div className="text-sm text-slate-400 font-semibold">學校情境能力分數（滿分 100）</div>
          <div className="text-4xl font-extrabold text-orange-400 mt-1">
            {computedScores.school.total} <span className="text-base text-slate-500 font-normal">/ 100</span>
          </div>
          <div className="text-xs text-slate-400 mt-2">
            S1:{computedScores.school.tasks.S1 || 0} ・ S2:{computedScores.school.tasks.S2 || 0} ・ S3:{computedScores.school.tasks.S3 || 0} ・ S4:{computedScores.school.tasks.S4 || 0} ・ S5:{computedScores.school.tasks.S5 || 0}
          </div>
          <div className="text-xs text-sky-400 mt-1">學校逃生耗時：{formatDuration(schoolTimeSec)}</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5">
          <div className="text-sm text-slate-400 font-semibold">住宅情境能力分數（滿分 100）</div>
          <div className="text-4xl font-extrabold text-amber-400 mt-1">
            {computedScores.home.total} <span className="text-base text-slate-500 font-normal">/ 100</span>
          </div>
          <div className="text-xs text-slate-400 mt-2">
            H1:{computedScores.home.tasks.H1 || 0} ・ H2:{computedScores.home.tasks.H2 || 0} ・ H3:{computedScores.home.tasks.H3 || 0} ・ H4:{computedScores.home.tasks.H4 || 0} ・ H5:{computedScores.home.tasks.H5 || 0}
          </div>
          <div className="text-xs text-sky-400 mt-1">住宅逃生耗時：{formatDuration(homeTimeSec)}</div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/15 to-teal-500/10 border border-emerald-500/30 rounded-2xl p-5">
          <div className="text-sm text-emerald-300 font-semibold">整體能力平均分數（(學校+住宅)÷2）</div>
          <div className="text-4xl font-extrabold text-emerald-400 mt-1">
            {computedScores.overall} <span className="text-base text-emerald-200/60 font-normal">/ 100</span>
          </div>
          <div className="text-xs text-emerald-200/80 mt-2">
            五大核心構面平均表現總指標
          </div>
        </div>
      </div>

      {/* 5 Dimensions Breakdown Bars */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-400" />
            <span>五大逃生核心構面得分（每構面滿分 20 分）</span>
          </h3>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-orange-400"><span className="w-3 h-3 rounded bg-orange-500 inline-block" /> 學校情境</span>
            <span className="flex items-center gap-1.5 text-amber-400"><span className="w-3 h-3 rounded bg-amber-400 inline-block" /> 住宅情境</span>
          </div>
        </div>

        <div className="space-y-3">
          {DIMENSIONS.map((d) => {
            const sVal = computedScores.school.dims[d.code] || 0;
            const hVal = computedScores.home.dims[d.code] || 0;
            return (
              <div key={d.code} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-bold text-slate-200">
                    {d.code} {d.name} <span className="text-xs text-slate-400 font-normal">（{d.desc}）</span>
                  </span>
                  <span className="font-mono text-slate-300">
                    學校 <strong className="text-orange-400">{sVal}</strong>/20 ・ 住宅 <strong className="text-amber-400">{hVal}</strong>/20
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-orange-500 rounded-full" style={{ width: `${(sVal / 20) * 100}%` }} />
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${(hVal / 20) * 100}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Self-Efficacy Checkpoints */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-indigo-300">四次自我效能評估紀錄（1–5 星）</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          {[
            { label: '學校開始前 (school_pre)', val: selfEfficacy.school_pre },
            { label: '學校結束後 (school_post)', val: selfEfficacy.school_post },
            { label: '住宅開始前 (home_pre)', val: selfEfficacy.home_pre },
            { label: '住宅結束後 (home_post)', val: selfEfficacy.home_post }
          ].map((item, i) => (
            <div key={i} className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-xs text-slate-400">{item.label}</div>
              <div className="text-lg font-bold text-amber-300 mt-1">
                {item.val ? `${'★'.repeat(item.val)} (${item.val}星)` : '未填寫'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {pairedComparison?.t1 && measurementTime === 'T2' && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-sm text-emerald-200">
          <span className="font-bold">T1 前測配對紀錄：</span>
          你先前的 T1 整體能力平均分為 <strong>{pairedComparison.t1.scores?.overall_capability ?? 0}</strong> 分，本次 T2 為 <strong>{computedScores.overall}</strong> 分！
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={onNext}
          className="px-7 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-base flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <span>下一步：進行六題火災知識測驗</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 9: SIX-ITEM KNOWLEDGE QUIZ (INDEPENDENT 6-POINT SCALE)
// ============================================================================
function KnowledgeQuizScreen({ quizAnswers, setQuizAnswers, onNext }) {
  const [submitted, setSubmitted] = useState(false);
  const allAnswered = KNOWLEDGE_QUIZ.every((q) => typeof quizAnswers[q.id] === 'number');

  const correctCount = KNOWLEDGE_QUIZ.reduce(
    (sum, q) => sum + (quizAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-400">步驟 12 / 15</span>
          <h2 className="text-2xl font-bold text-white">火災逃生知識測驗（共 6 題・獨立計分）</h2>
          <p className="text-sm text-slate-400 mt-0.5">每題 1 分，滿分 6 分（獨立紀錄，不併入 100 分情境能力分數）</p>
        </div>
        {submitted && (
          <div className="px-4 py-2 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-200 font-bold text-lg">
            測驗得分：{correctCount} / 6 分
          </div>
        )}
      </div>

      <div className="space-y-5">
        {KNOWLEDGE_QUIZ.map((q) => {
          const userChoice = quizAnswers[q.id];
          const isCorrect = userChoice === q.correctIndex;

          return (
            <div key={q.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="font-bold text-base sm:text-lg text-white leading-relaxed">
                <span className="text-sky-400 mr-2">{q.id}.</span>
                {q.question}
              </div>

              <div className="space-y-2">
                {q.options.map((opt, idx) => {
                  const chosen = userChoice === idx;
                  let style = 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700';
                  if (submitted) {
                    if (idx === q.correctIndex) {
                      style = 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-semibold';
                    } else if (chosen && idx !== q.correctIndex) {
                      style = 'bg-rose-500/20 border-rose-500 text-rose-200';
                    } else {
                      style = 'bg-slate-900/50 border-slate-800/60 text-slate-500';
                    }
                  } else if (chosen) {
                    style = 'bg-sky-500/20 border-sky-400 text-white font-semibold';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={submitted}
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left p-3.5 rounded-xl border transition text-sm sm:text-base flex items-center justify-between gap-3 cursor-pointer ${style}`}
                    >
                      <span>{opt}</span>
                      {submitted && idx === q.correctIndex && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                      {submitted && chosen && idx !== q.correctIndex && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <div className={`p-3.5 rounded-xl text-sm ${isCorrect ? 'bg-emerald-500/10 text-emerald-200' : 'bg-amber-500/10 text-amber-200'}`}>
                  <strong>{isCorrect ? '✔ 答對了！' : '✘ 觀念解析：'}</strong> {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {!submitted ? (
          <button
            disabled={!allAnswered}
            onClick={() => setSubmitted(true)}
            className="px-7 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-base cursor-pointer"
          >
            送出六題知識測驗並查看解析
          </button>
        ) : (
          <button
            onClick={onNext}
            className="px-7 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-base flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <span>下一步：進入補充練習任務專區</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 7 (STANDALONE): SUPPLEMENTARY PRACTICE HUB (P1-P8)
// ============================================================================
function SupplementaryPracticeHub({ practiceRecords, setPracticeRecords, isFormalFlow, onFinish }) {
  const [selectedPracticeId, setSelectedPracticeId] = useState(null);

  const schoolIds = ['P3', 'P5', 'P6', 'P8'];
  const homeIds = ['P1', 'P2', 'P4', 'P7'];
  const schoolTriggeredCount = schoolIds.filter((id) => practiceRecords[id]?.triggeredInScene || practiceRecords[id]?.completed).length;
  const homeTriggeredCount = homeIds.filter((id) => practiceRecords[id]?.triggeredInScene || practiceRecords[id]?.completed).length;
  const completedCount = SUPPLEMENTARY_PRACTICES.filter((p) => practiceRecords[p.id]?.completed).length;

  const activePractice = SUPPLEMENTARY_PRACTICES.find((p) => p.id === selectedPracticeId);

  return (
    <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
            {isFormalFlow ? '步驟 13 / 15 ・ 補充練習任務專區' : '獨立補充練習專區（不影響正式總分）'}
          </span>
          <h2 className="text-2xl font-bold text-white mt-0.5">八大消防安全與避難技能補充練習</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            以下標示你在情境中已觸發或尚未觸發的練習項目，點擊任意卡片即可完成互動練習。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-orange-300">
            學校情境探索：{schoolTriggeredCount}/4
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-amber-300">
            住宅情境探索：{homeTriggeredCount}/4
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold">
            已完成：{completedCount}/8
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SUPPLEMENTARY_PRACTICES.map((p) => {
          const rec = practiceRecords[p.id];
          const isCompleted = Boolean(rec?.completed);
          const wasTriggered = Boolean(rec?.triggeredInScene);
          const locationTag = schoolIds.includes(p.id) ? '🏫 學校場景' : '🏠 住宅場景';

          return (
            <button
              key={p.id}
              onClick={() => setSelectedPracticeId(p.id)}
              className={`text-left p-5 rounded-2xl border transition flex flex-col justify-between gap-3 cursor-pointer ${
                isCompleted
                  ? 'bg-emerald-500/10 border-emerald-500/40 hover:border-emerald-400'
                  : 'bg-slate-950 border-slate-800 hover:border-teal-400'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                    {p.id} ・ {locationTag}
                  </span>
                  {isCompleted ? (
                    <span className="text-xs font-bold text-emerald-300">✅ 情境中已觸發並完成</span>
                  ) : wasTriggered ? (
                    <span className="text-xs font-bold text-amber-300">🔶 情境中已觸發（尚未完成）</span>
                  ) : (
                    <span className="text-xs font-bold text-sky-300">📍 情境中未觸發（點擊完成練習）</span>
                  )}
                </div>
                <div className="text-lg font-bold text-white">{p.title}</div>
                <p className="text-sm text-slate-400">{p.scenario}</p>
              </div>

              <div className="flex items-center justify-between text-xs text-teal-300 pt-2 border-t border-slate-800/80">
                <span>{p.subtitle}</span>
                <span className="font-bold">{isCompleted ? '再次複習 →' : '開始練習 →'}</span>
              </div>
            </button>
          );
        })}
      </div>

      {activePractice && (
        <InScenePracticeModal
          practice={activePractice}
          record={practiceRecords[activePractice.id]}
          onSaveRecord={(rec) =>
            setPracticeRecords((prev) => ({
              ...prev,
              [activePractice.id]: {
                ...(prev[activePractice.id] || {}),
                ...rec
              }
            }))
          }
          onClose={() => setSelectedPracticeId(null)}
        />
      )}

      <div className="flex justify-end pt-2">
        <button
          onClick={onFinish}
          className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-base flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <span>{isFormalFlow ? '完成補充練習並永久儲存研究紀錄' : '完成練習返回首頁'}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// COMPLETION SCREEN (STEP 14 & 15)
// ============================================================================
function CompletionScreen({
  participantId,
  sessionId,
  measurementTime,
  computedScores,
  selfEfficacy,
  practiceRecords,
  schoolTimeSec,
  homeTimeSec,
  syncStatus,
  onRetrySave,
  onOpenLookup,
  onReturnHome
}) {
  const completedPractices = Object.values(practiceRecords).filter((p) => p?.completed).length;

  return (
    <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6 text-center">
      <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-lg">
        <Award className="w-9 h-9" />
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">步驟 14–15 / 15 ・ 完整測驗已結束</span>
        <h2 className="text-3xl font-extrabold text-white">感謝參與火災逃生教育模擬研究！</h2>
        <p className="text-sm text-slate-400 font-mono">
          Participant ID: {participantId} ・ 時間點: {measurementTime} ・ Session: {sessionId}
        </p>
      </div>

      {/* Database Sync Status Box */}
      <div
        className={`p-4 rounded-2xl border text-sm sm:text-base flex flex-col sm:flex-row items-center justify-between gap-3 ${
          syncStatus.state === 'saved'
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
            : syncStatus.state === 'error'
            ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
            : 'bg-sky-500/15 border-sky-500/40 text-sky-200'
        }`}
      >
        <span className="font-semibold">{syncStatus.message}</span>
        <button
          onClick={onRetrySave}
          className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>重新同步儲存</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="text-xs text-slate-400">整體逃生能力</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">{computedScores.overall} 分</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="text-xs text-slate-400">總逃生耗時</div>
          <div className="text-2xl font-extrabold text-sky-400 mt-1">{formatDuration(schoolTimeSec + homeTimeSec)}</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="text-xs text-slate-400">知識測驗</div>
          <div className="text-2xl font-extrabold text-amber-400 mt-1">{computedScores.quizScore} / 6</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="text-xs text-slate-400">補充練習完成</div>
          <div className="text-2xl font-extrabold text-teal-400 mt-1">{completedPractices} / 8</div>
        </div>
      </div>

      <div className="text-xs text-slate-500">
        自我效能紀錄：{selfEfficacy.school_pre ?? '-'}★ → {selfEfficacy.school_post ?? '-'}★（學校）｜ {selfEfficacy.home_pre ?? '-'}★ → {selfEfficacy.home_post ?? '-'}★（住宅）
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          onClick={onOpenLookup}
          className="px-6 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-base flex items-center gap-2 cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>查看個人數據與專屬錯題集</span>
        </button>
        <button
          onClick={onReturnHome}
          className="px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-base cursor-pointer"
        >
          返回遊戲首頁
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PERSONAL PARTICIPANT ID DATA & MISTAKE COLLECTION (錯題集) LOOKUP
// ============================================================================
function ParticipantLookupScreen({ initialParticipantId, records, onBackHome }) {
  const [queryId, setQueryId] = useState(initialParticipantId || '');
  const [searchedId, setSearchedId] = useState(initialParticipantId || '');

  const matchedSessions = useMemo(() => {
    const clean = searchedId.trim().toUpperCase();
    if (!clean) return [];
    return records.filter((r) => (r.participant_id || '').toUpperCase() === clean);
  }, [records, searchedId]);

  const t1Record = matchedSessions.find((r) => r.measurement_time === 'T1');
  const t2Record = matchedSessions.find((r) => r.measurement_time === 'T2');
  const latestRecord = matchedSessions[0] || null;

  // Build personalized mistake collection from latest session (simulation errors + quiz mistakes)
  const mistakeSummary = useMemo(() => {
    if (!latestRecord) return { simMistakes: [], quizMistakes: [] };

    const allRubric = [
      ...SCORING_RUBRIC.school.map((r) => ({ ...r, scenario: '學校情境' })),
      ...SCORING_RUBRIC.home.map((r) => ({ ...r, scenario: '住宅情境' }))
    ];

    const simMistakes = [];
    allRubric.forEach((rub) => {
      const rec = latestRecord.item_records?.[rub.id];
      if (rec && (rec.errors > 0 || rec.firstCorrect === false)) {
        simMistakes.push({
          ...rub,
          errors: rec.errors || 1,
          firstChoice: rec.firstChoice || '觸發危險區或錯誤操作',
          lastCorrect: rec.lastCorrect
        });
      }
    });

    const quizMistakes = [];
    KNOWLEDGE_QUIZ.forEach((q) => {
      const ans = latestRecord.quiz?.answers?.[q.id];
      if (typeof ans === 'number' && ans !== q.correctIndex) {
        quizMistakes.push({
          ...q,
          userAnswerText: q.options[ans] || '未作答',
          correctAnswerText: q.options[q.correctIndex]
        });
      }
    });

    return { simMistakes, quizMistakes };
  }, [latestRecord]);

  return (
    <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-400">個人學習檔案查詢</span>
          <h2 className="text-2xl font-bold text-white">輸入個人編號查詢數據與專屬錯題集</h2>
        </div>
        <button
          onClick={onBackHome}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm cursor-pointer self-start"
        >
          返回首頁
        </button>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSearchedId(queryId.trim().toUpperCase());
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={queryId}
          onChange={(e) => setQueryId(e.target.value.toUpperCase())}
          placeholder="請輸入你的 Participant ID（例如：S0101）"
          className="flex-1 px-4 py-3 rounded-2xl bg-slate-950 border border-slate-700 focus:border-sky-400 focus:outline-none text-white font-mono text-lg"
        />
        <button
          type="submit"
          className="px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>查詢數據與錯題集</span>
        </button>
      </form>

      {searchedId && matchedSessions.length === 0 && (
        <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 text-center text-slate-400">
          找不到編號 <strong className="text-white font-mono">{searchedId}</strong> 的施測紀錄，請確認編號是否輸入正確，或先完成一次正式模擬遊戲。
        </div>
      )}

      {latestRecord && (
        <div className="space-y-6">
          {/* T1 vs T2 Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="text-xs text-slate-400">最新一次整體能力（{latestRecord.measurement_time}）</div>
              <div className="text-3xl font-extrabold text-emerald-400 mt-1">
                {latestRecord.scores?.overall_capability ?? 0} 分
              </div>
              <div className="text-xs text-slate-400 mt-1">
                學校 {latestRecord.scores?.school_total ?? 0} 分 ・ 住宅 {latestRecord.scores?.home_total ?? 0} 分
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="text-xs text-slate-400">最新逃生時間紀錄</div>
              <div className="text-3xl font-extrabold text-sky-400 mt-1">
                {formatDuration(latestRecord.scores?.total_escape_time_sec ?? 0)}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                學校 {formatDuration(latestRecord.scores?.school_time_sec ?? 0)} ・ 住宅 {formatDuration(latestRecord.scores?.home_time_sec ?? 0)}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="text-xs text-slate-400">T1 前測 / T2 後測配對狀態</div>
              <div className="text-lg font-bold text-amber-300 mt-2">
                T1：{t1Record ? `${t1Record.scores?.overall_capability ?? 0} 分` : '尚未施測'} ｜ T2：{t2Record ? `${t2Record.scores?.overall_capability ?? 0} 分` : '尚未施測'}
              </div>
              <div className="text-xs text-slate-400 mt-1">共累計 {matchedSessions.length} 筆獨立場次紀錄</div>
            </div>
          </div>

          {/* Mistake Collection Section */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-lg font-bold text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              <span>專屬錯題集與防煙逃生觀念複習（依最新場次 {latestRecord.measurement_time} 整理）</span>
            </h3>

            {mistakeSummary.simMistakes.length === 0 && mistakeSummary.quizMistakes.length === 0 ? (
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-base font-semibold">
                🎉 太棒了！你在最新一次情境模擬任務與六題知識測驗中全部初次即答對，沒有任何錯題紀錄！
              </div>
            ) : (
              <div className="space-y-4">
                {mistakeSummary.simMistakes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-sm font-bold text-orange-300">
                      一、情境模擬任務錯誤紀錄（共 {mistakeSummary.simMistakes.length} 項）
                    </div>
                    {mistakeSummary.simMistakes.map((m) => (
                      <div key={m.id} className="p-4 rounded-xl bg-slate-900 border border-rose-500/30 space-y-1.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">
                            [{m.scenario}・{m.task}・{m.dim}] {m.label}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                            錯誤 {m.errors} 次
                          </span>
                        </div>
                        <div className="text-rose-300">當時初次反應：{m.firstChoice}</div>
                        <div className="text-emerald-300">正確安全觀念：{m.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {mistakeSummary.quizMistakes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-sm font-bold text-sky-300">
                      二、六題知識測驗錯題解析（共 {mistakeSummary.quizMistakes.length} 題）
                    </div>
                    {mistakeSummary.quizMistakes.map((qm) => (
                      <div key={qm.id} className="p-4 rounded-xl bg-slate-900 border border-amber-500/30 space-y-1.5 text-sm">
                        <div className="font-bold text-white">{qm.id}. {qm.question}</div>
                        <div className="text-rose-300">✘ 你的作答：{qm.userAnswerText}</div>
                        <div className="text-emerald-300">✔ 正確答案：{qm.correctAnswerText}</div>
                        <div className="text-slate-300 pt-1">💡 解析：{qm.explanation}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MODULE 12: RESEARCHER ADMINISTRATION PORTAL (PROTECTED + ESCAPE TIME + CSV)
// ============================================================================
function AdminDashboardScreen({
  unlocked,
  passwordInput,
  setPasswordInput,
  errorMsg,
  onUnlock,
  records,
  searchId,
  setSearchId,
  selectedSession,
  setSelectedSession,
  gasWebhookUrl,
  setGasWebhookUrl,
  onBackHome
}) {
  if (!unlocked) {
    return (
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">研究者管理後台登入</h2>
            <p className="text-xs text-slate-400">保護學生隱私與研究資料完整性</p>
          </div>
        </div>

        <input
          type="password"
          value={passwordInput}
          onChange={(e) => setPasswordInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onUnlock()}
          placeholder="請輸入研究者密碼（預設 2026）"
          className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-white"
        />

        {errorMsg && <div className="text-sm text-rose-400">{errorMsg}</div>}

        <div className="flex justify-between gap-3">
          <button
            onClick={onBackHome}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm cursor-pointer"
          >
            返回首頁
          </button>
          <button
            onClick={onUnlock}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>解鎖管理介面</span>
          </button>
        </div>
      </div>
    );
  }

  const filteredRecords = records.filter((r) =>
    !searchId.trim() ? true : (r.participant_id || '').toUpperCase().includes(searchId.trim().toUpperCase())
  );

  // Export CSV with BOM for Excel UTF-8 compatibility
  const exportCsv = () => {
    const headers = [
      'participant_id', 'session_id', 'measurement_time', 'game_version', 'task_version', 'scoring_version',
      'school_total', 'home_total', 'overall_capability',
      'school_time_sec', 'home_time_sec', 'total_escape_time_sec',
      'avg_C1', 'avg_C2', 'avg_C3', 'avg_C4', 'avg_C5',
      'school_pre', 'school_post', 'home_pre', 'home_post',
      'quiz_score', 'total_item_errors', 'danger_zone_attempts', 'completed_practices', 'created_at'
    ];

    const rows = filteredRecords.map((r) => {
      const donePrac = Object.values(r.practice_records || {}).filter((p) => p?.completed).length;
      const calcErr = typeof r.total_item_errors === 'number'
        ? r.total_item_errors
        : Object.values(r.item_records || {}).reduce((s, x) => s + (x?.errors || 0), 0);

      return [
        r.participant_id,
        r.session_id,
        r.measurement_time,
        r.game_version,
        r.task_version,
        r.scoring_version,
        r.scores?.school_total ?? 0,
        r.scores?.home_total ?? 0,
        r.scores?.overall_capability ?? 0,
        r.scores?.school_time_sec ?? 0,
        r.scores?.home_time_sec ?? 0,
        r.scores?.total_escape_time_sec ?? ((r.scores?.school_time_sec ?? 0) + (r.scores?.home_time_sec ?? 0)),
        r.scores?.avg_dims?.C1 ?? 0,
        r.scores?.avg_dims?.C2 ?? 0,
        r.scores?.avg_dims?.C3 ?? 0,
        r.scores?.avg_dims?.C4 ?? 0,
        r.scores?.avg_dims?.C5 ?? 0,
        r.self_efficacy?.school_pre ?? '',
        r.self_efficacy?.school_post ?? '',
        r.self_efficacy?.home_pre ?? '',
        r.self_efficacy?.home_post ?? '',
        r.quiz?.score ?? 0,
        calcErr,
        r.danger_zone_attempts ?? 0,
        donePrac,
        r.created_at ?? ''
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fire_escape_research_data_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-6xl bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">研究者管理後台</span>
          <h2 className="text-2xl font-bold text-white">施測資料庫總覽、T1/T2 配對與逃生時間紀錄</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={exportCsv}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>匯出 CSV / Excel 報表</span>
          </button>
          <button
            onClick={onBackHome}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm cursor-pointer"
          >
            返回首頁
          </button>
        </div>
      </div>

      {/* Filter & Optional Google Apps Script Webhook */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          type="text"
          value={searchId}
          onChange={(e) => setSearchId(e.target.value)}
          placeholder="依 Participant ID 搜尋（例如：S0101）..."
          className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
        />
        <input
          type="text"
          value={gasWebhookUrl}
          onChange={(e) => setGasWebhookUrl(e.target.value)}
          placeholder="選填：Google Apps Script Web App 同步網址（留空則僅存主資料庫）"
          className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-sm"
        />
      </div>

      {/* Records Data Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-900 text-slate-300 border-b border-slate-800">
              <th className="p-3">Participant ID</th>
              <th className="p-3">時間點</th>
              <th className="p-3">學校 / 住宅 / 整體</th>
              <th className="p-3">逃生時間（校 / 宅）</th>
              <th className="p-3">自我效能 (4次)</th>
              <th className="p-3">測驗 / 錯誤 / 危險區</th>
              <th className="p-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">
                  目前尚無符合條件的施測紀錄。
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => {
                const sSec = r.scores?.school_time_sec ?? 0;
                const hSec = r.scores?.home_time_sec ?? 0;
                const calcErr = typeof r.total_item_errors === 'number'
                  ? r.total_item_errors
                  : Object.values(r.item_records || {}).reduce((s, x) => s + (x?.errors || 0), 0);

                return (
                  <tr key={r.session_id} className="border-b border-slate-800/70 hover:bg-slate-900/60">
                    <td className="p-3 font-mono font-bold text-amber-300">{r.participant_id}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                        r.measurement_time === 'T2'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-orange-500/20 text-orange-300'
                      }`}>
                        {r.measurement_time}
                      </span>
                    </td>
                    <td className="p-3 font-mono">
                      {r.scores?.school_total ?? 0} / {r.scores?.home_total ?? 0} /{' '}
                      <strong className="text-emerald-400">{r.scores?.overall_capability ?? 0}</strong>
                    </td>
                    <td className="p-3 font-mono text-sky-300">
                      {formatDuration(sSec)} / {formatDuration(hSec)}（共 {sSec + hSec}s）
                    </td>
                    <td className="p-3 font-mono text-slate-300">
                      {r.self_efficacy?.school_pre ?? '-'}→{r.self_efficacy?.school_post ?? '-'} ｜{' '}
                      {r.self_efficacy?.home_pre ?? '-'}→{r.self_efficacy?.home_post ?? '-'}
                    </td>
                    <td className="p-3 font-mono">
                      {r.quiz?.score ?? 0}/6 ・ 錯{calcErr}次 ・ 險{r.danger_zone_attempts ?? 0}次
                    </td>
                    <td className="p-3">
                      <button
                        onClick={() => setSelectedSession(r)}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>檢視細項</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Detailed Session Inspection Modal */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-xl font-bold text-white">
                  場次完整研究紀錄：{selectedSession.participant_id}（{selectedSession.measurement_time}）
                </h3>
                <p className="text-xs text-slate-400 font-mono">{selectedSession.session_id}</p>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-sm cursor-pointer"
              >
                關閉
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">學校逃生時間</div>
                <div className="font-mono font-bold text-sky-300 mt-1">
                  {formatDuration(selectedSession.scores?.school_time_sec ?? 0)}（{selectedSession.scores?.school_time_sec ?? 0}秒）
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">住宅逃生時間</div>
                <div className="font-mono font-bold text-sky-300 mt-1">
                  {formatDuration(selectedSession.scores?.home_time_sec ?? 0)}（{selectedSession.scores?.home_time_sec ?? 0}秒）
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">五大構面平均</div>
                <div className="font-mono text-xs text-amber-300 mt-1">
                  C1:{selectedSession.scores?.avg_dims?.C1 ?? 0} C2:{selectedSession.scores?.avg_dims?.C2 ?? 0} C3:{selectedSession.scores?.avg_dims?.C3 ?? 0} C4:{selectedSession.scores?.avg_dims?.C4 ?? 0} C5:{selectedSession.scores?.avg_dims?.C5 ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-xs text-slate-400">版本標記</div>
                <div className="font-mono text-xs text-slate-300 mt-1">
                  v{selectedSession.game_version} / {selectedSession.task_version}
                </div>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <div className="font-bold text-slate-200 text-sm">各評分項目初次反應與錯誤次數明細：</div>
              {Object.entries(selectedSession.item_records || {}).map(([k, v]) => (
                <div key={k} className="flex flex-wrap justify-between gap-2 py-1.5 border-b border-slate-900">
                  <span className="font-mono font-bold text-orange-300">{k}</span>
                  <span className="text-slate-300">初次：{v.firstChoice}</span>
                  <span className="font-mono text-slate-400">
                    得分 {v.score} ｜ 錯誤 {v.errors} 次 ｜ 重試 {v.retries} 次
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}