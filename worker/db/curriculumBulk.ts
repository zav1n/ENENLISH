import type {
  GrammarFragment,
  GrammarNotes,
  SeedSentence,
  SyntacticRole,
  WordPhonetic,
  WordTokenAnalysis,
} from '../types';
import { EXTENDED_LEXICON } from './extendedLexicon';

interface LexiconEntry {
  pos: string;
  ipa: string;
  cn: string;
}

// High-frequency everyday English lexicon for accurate offline IPA, POS, and Chinese glosses
const LEXICON: Record<string, LexiconEntry> = {
  i: { pos: '代词', ipa: '/aɪ/', cn: '我' },
  you: { pos: '代词', ipa: '/juː/', cn: '你' },
  he: { pos: '代词', ipa: '/hiː/', cn: '他' },
  she: { pos: '代词', ipa: '/ʃiː/', cn: '她' },
  it: { pos: '代词', ipa: '/ɪt/', cn: '它' },
  we: { pos: '代词', ipa: '/wiː/', cn: '我们' },
  they: { pos: '代词', ipa: '/ðeɪ/', cn: '他们' },
  me: { pos: '代词', ipa: '/miː/', cn: '我' },
  him: { pos: '代词', ipa: '/hɪm/', cn: '他' },
  her: { pos: '代词', ipa: '/hɜːr/', cn: '她' },
  us: { pos: '代词', ipa: '/ʌs/', cn: '我们' },
  them: { pos: '代词', ipa: '/ðem/', cn: '他们' },
  my: { pos: '代词', ipa: '/maɪ/', cn: '我的' },
  your: { pos: '代词', ipa: '/jʊr/', cn: '你的' },
  his: { pos: '代词', ipa: '/hɪz/', cn: '他的' },
  our: { pos: '代词', ipa: '/aʊər/', cn: '我们的' },
  their: { pos: '代词', ipa: '/ðer/', cn: '他们的' },
  this: { pos: '代词', ipa: '/ðɪs/', cn: '这' },
  that: { pos: '代词', ipa: '/ðæt/', cn: '那' },
  these: { pos: '代词', ipa: '/ðiːz/', cn: '这些' },
  those: { pos: '代词', ipa: '/ðoʊz/', cn: '那些' },
  what: { pos: '代词', ipa: '/wʌt/', cn: '什么' },
  who: { pos: '代词', ipa: '/huː/', cn: '谁' },
  where: { pos: '副词', ipa: '/wer/', cn: '哪里' },
  when: { pos: '副词', ipa: '/wen/', cn: '何时' },
  why: { pos: '副词', ipa: '/waɪ/', cn: '为什么' },
  how: { pos: '副词', ipa: '/haʊ/', cn: '怎样' },
  which: { pos: '代词', ipa: '/wɪtʃ/', cn: '哪一个' },
  someone: { pos: '代词', ipa: '/ˈsʌmwʌn/', cn: '某人' },
  everyone: { pos: '代词', ipa: '/ˈevriwʌn/', cn: '每个人' },
  everything: { pos: '代词', ipa: '/ˈevriθɪŋ/', cn: '一切' },
  something: { pos: '代词', ipa: '/ˈsʌmθɪŋ/', cn: '某事' },
  anything: { pos: '代词', ipa: '/ˈeniθɪŋ/', cn: '任何事' },
  nothing: { pos: '代词', ipa: '/ˈnʌθɪŋ/', cn: '没什么' },
  the: { pos: '冠词', ipa: '/ðə/', cn: '这/那' },
  a: { pos: '冠词', ipa: '/ə/', cn: '一个' },
  an: { pos: '冠词', ipa: '/æn/', cn: '一个' },
  am: { pos: '动词', ipa: '/æm/', cn: '是' },
  is: { pos: '动词', ipa: '/ɪz/', cn: '是' },
  are: { pos: '动词', ipa: '/ɑːr/', cn: '是' },
  was: { pos: '动词', ipa: '/wʌz/', cn: '是(过去)' },
  were: { pos: '动词', ipa: '/wɜːr/', cn: '是(过去)' },
  be: { pos: '动词', ipa: '/biː/', cn: '是/成为' },
  been: { pos: '动词', ipa: '/bɪn/', cn: '一直是' },
  do: { pos: '助动词', ipa: '/duː/', cn: '做/助动词' },
  does: { pos: '助动词', ipa: '/dʌz/', cn: '助动词' },
  did: { pos: '助动词', ipa: '/dɪd/', cn: '助动词(过去)' },
  have: { pos: '动词', ipa: '/hæv/', cn: '有/已经' },
  has: { pos: '动词', ipa: '/hæz/', cn: '有/已经' },
  had: { pos: '动词', ipa: '/hæd/', cn: '曾有' },
  can: { pos: '助动词', ipa: '/kæn/', cn: '能够' },
  could: { pos: '助动词', ipa: '/kʊd/', cn: '可以' },
  will: { pos: '助动词', ipa: '/wɪl/', cn: '将会' },
  would: { pos: '助动词', ipa: '/wʊd/', cn: '愿意/会' },
  should: { pos: '助动词', ipa: '/ʃʊd/', cn: '应该' },
  must: { pos: '助动词', ipa: '/mʌst/', cn: '必须' },
  may: { pos: '助动词', ipa: '/meɪ/', cn: '也许/可以' },
  might: { pos: '助动词', ipa: '/maɪt/', cn: '可能' },
  in: { pos: '介词', ipa: '/ɪn/', cn: '在……里' },
  on: { pos: '介词', ipa: '/ɑːn/', cn: '在……上' },
  at: { pos: '介词', ipa: '/æt/', cn: '在' },
  to: { pos: '介词', ipa: '/tuː/', cn: '向/去' },
  for: { pos: '介词', ipa: '/fɔːr/', cn: '为了' },
  with: { pos: '介词', ipa: '/wɪð/', cn: '和/用' },
  without: { pos: '介词', ipa: '/wɪˈðaʊt/', cn: '没有' },
  from: { pos: '介词', ipa: '/frʌm/', cn: '从' },
  of: { pos: '介词', ipa: '/ʌv/', cn: '的' },
  by: { pos: '介词', ipa: '/baɪ/', cn: '通过/在旁' },
  about: { pos: '介词', ipa: '/əˈbaʊt/', cn: '关于' },
  before: { pos: '介词', ipa: '/bɪˈfɔːr/', cn: '在……之前' },
  after: { pos: '介词', ipa: '/ˈæftər/', cn: '在……之后' },
  over: { pos: '介词', ipa: '/ˈoʊvər/', cn: '在……上方' },
  under: { pos: '介词', ipa: '/ˈʌndər/', cn: '在……下方' },
  between: { pos: '介词', ipa: '/bɪˈtwiːn/', cn: '在……之间' },
  into: { pos: '介词', ipa: '/ˈɪntuː/', cn: '进入' },
  through: { pos: '介词', ipa: '/θruː/', cn: '穿过' },
  during: { pos: '介词', ipa: '/ˈdʊrɪŋ/', cn: '在……期间' },
  and: { pos: '连词', ipa: '/ænd/', cn: '和' },
  but: { pos: '连词', ipa: '/bʌt/', cn: '但是' },
  or: { pos: '连词', ipa: '/ɔːr/', cn: '或者' },
  so: { pos: '连词', ipa: '/soʊ/', cn: '所以' },
  because: { pos: '连词', ipa: '/bɪˈkɔːz/', cn: '因为' },
  if: { pos: '连词', ipa: '/ɪf/', cn: '如果' },
  while: { pos: '连词', ipa: '/waɪl/', cn: '当……时' },
  although: { pos: '连词', ipa: '/ɔːlˈðoʊ/', cn: '尽管' },
  not: { pos: '副词', ipa: '/nɑːt/', cn: '不' },
  no: { pos: '副词', ipa: '/noʊ/', cn: '不/没有' },
  yes: { pos: '感叹词', ipa: '/jes/', cn: '是的' },
  please: { pos: '感叹词', ipa: '/pliːz/', cn: '请' },
  thanks: { pos: '感叹词', ipa: '/θæŋks/', cn: '谢谢' },
  sorry: { pos: '形容词', ipa: '/ˈsɑːri/', cn: '抱歉的' },
  sure: { pos: '形容词', ipa: '/ʃʊr/', cn: '确定的' },
  just: { pos: '副词', ipa: '/dʒʌst/', cn: '只是/刚刚' },
  really: { pos: '副词', ipa: '/ˈriːəli/', cn: '真的' },
  very: { pos: '副词', ipa: '/ˈveri/', cn: '非常' },
  too: { pos: '副词', ipa: '/tuː/', cn: '太/也' },
  also: { pos: '副词', ipa: '/ˈɔːlsoʊ/', cn: '也' },
  still: { pos: '副词', ipa: '/stɪl/', cn: '仍然' },
  already: { pos: '副词', ipa: '/ɔːlˈredi/', cn: '已经' },
  always: { pos: '副词', ipa: '/ˈɔːlweɪz/', cn: '总是' },
  never: { pos: '副词', ipa: '/ˈnevər/', cn: '从不' },
  often: { pos: '副词', ipa: '/ˈɔːfn/', cn: '经常' },
  sometimes: { pos: '副词', ipa: '/ˈsʌmtaɪmz/', cn: '有时' },
  now: { pos: '副词', ipa: '/naʊ/', cn: '现在' },
  here: { pos: '副词', ipa: '/hɪr/', cn: '这里' },
  there: { pos: '副词', ipa: '/ðer/', cn: '那里' },
  today: { pos: '副词', ipa: '/təˈdeɪ/', cn: '今天' },
  tomorrow: { pos: '副词', ipa: '/təˈmɔːroʊ/', cn: '明天' },
  tonight: { pos: '副词', ipa: '/təˈnaɪt/', cn: '今晚' },
  yesterday: { pos: '副词', ipa: '/ˈjestərdeɪ/', cn: '昨天' },
  soon: { pos: '副词', ipa: '/suːn/', cn: '很快' },
  later: { pos: '副词', ipa: '/ˈleɪtər/', cn: '稍后' },
  again: { pos: '副词', ipa: '/əˈɡen/', cn: '再次' },
  up: { pos: '副词', ipa: '/ʌp/', cn: '向上' },
  down: { pos: '副词', ipa: '/daʊn/', cn: '向下' },
  out: { pos: '副词', ipa: '/aʊt/', cn: '出去' },
  off: { pos: '副词', ipa: '/ɔːf/', cn: '关掉/离开' },
  back: { pos: '副词', ipa: '/bæk/', cn: '回来' },
  away: { pos: '副词', ipa: '/əˈweɪ/', cn: '离开' },
  together: { pos: '副词', ipa: '/təˈɡeðər/', cn: '一起' },
  well: { pos: '副词', ipa: '/wel/', cn: '好地' },
  fast: { pos: '副词', ipa: '/fæst/', cn: '快地' },
  slowly: { pos: '副词', ipa: '/ˈsloʊli/', cn: '慢慢地' },
  quickly: { pos: '副词', ipa: '/ˈkwɪkli/', cn: '迅速地' },
  carefully: { pos: '副词', ipa: '/ˈkerfəli/', cn: '仔细地' },
  early: { pos: '副词', ipa: '/ˈɜːrli/', cn: '早地' },
  late: { pos: '形容词', ipa: '/leɪt/', cn: '晚/迟到' },
  // Common verbs
  get: { pos: '动词', ipa: '/ɡet/', cn: '得到/拿到' },
  got: { pos: '动词', ipa: '/ɡɑːt/', cn: '得到(过去)' },
  go: { pos: '动词', ipa: '/ɡoʊ/', cn: '去' },
  going: { pos: '动词', ipa: '/ˈɡoʊɪŋ/', cn: '正在去' },
  come: { pos: '动词', ipa: '/kʌm/', cn: '来' },
  take: { pos: '动词', ipa: '/teɪk/', cn: '拿/花费' },
  make: { pos: '动词', ipa: '/meɪk/', cn: '制作/使' },
  give: { pos: '动词', ipa: '/ɡɪv/', cn: '给' },
  keep: { pos: '动词', ipa: '/kiːp/', cn: '保持' },
  let: { pos: '动词', ipa: '/let/', cn: '让' },
  put: { pos: '动词', ipa: '/pʊt/', cn: '放' },
  turn: { pos: '动词', ipa: '/tɜːrn/', cn: '转/开关' },
  open: { pos: '动词', ipa: '/ˈoʊpən/', cn: '打开' },
  close: { pos: '动词', ipa: '/kloʊz/', cn: '关闭' },
  wash: { pos: '动词', ipa: '/wɑːʃ/', cn: '洗' },
  brush: { pos: '动词', ipa: '/brʌʃ/', cn: '刷' },
  comb: { pos: '动词', ipa: '/koʊm/', cn: '梳' },
  dry: { pos: '动词', ipa: '/draɪ/', cn: '擦干' },
  wipe: { pos: '动词', ipa: '/waɪp/', cn: '擦拭' },
  clean: { pos: '动词', ipa: '/kliːn/', cn: '打扫' },
  eat: { pos: '动词', ipa: '/iːt/', cn: '吃' },
  drink: { pos: '动词', ipa: '/drɪŋk/', cn: '喝' },
  cook: { pos: '动词', ipa: '/kʊk/', cn: '烹饪' },
  pour: { pos: '动词', ipa: '/pɔːr/', cn: '倒' },
  heat: { pos: '动词', ipa: '/hiːt/', cn: '加热' },
  taste: { pos: '动词', ipa: '/teɪst/', cn: '品尝' },
  order: { pos: '动词', ipa: '/ˈɔːrdər/', cn: '点单' },
  buy: { pos: '动词', ipa: '/baɪ/', cn: '买' },
  pay: { pos: '动词', ipa: '/peɪ/', cn: '支付' },
  check: { pos: '动词', ipa: '/tʃek/', cn: '检查' },
  find: { pos: '动词', ipa: '/faɪnd/', cn: '找到' },
  look: { pos: '动词', ipa: '/lʊk/', cn: '看' },
  see: { pos: '动词', ipa: '/siː/', cn: '看见' },
  watch: { pos: '动词', ipa: '/wɑːtʃ/', cn: '观看/注意' },
  hear: { pos: '动词', ipa: '/hɪr/', cn: '听见' },
  listen: { pos: '动词', ipa: '/ˈlɪsn/', cn: '听' },
  say: { pos: '动词', ipa: '/seɪ/', cn: '说' },
  tell: { pos: '动词', ipa: '/tel/', cn: '告诉' },
  ask: { pos: '动词', ipa: '/æsk/', cn: '问' },
  talk: { pos: '动词', ipa: '/tɔːk/', cn: '交谈' },
  speak: { pos: '动词', ipa: '/spiːk/', cn: '说/讲' },
  call: { pos: '动词', ipa: '/kɔːl/', cn: '打电话/叫' },
  send: { pos: '动词', ipa: '/send/', cn: '发送' },
  share: { pos: '动词', ipa: '/ʃer/', cn: '分享' },
  help: { pos: '动词', ipa: '/help/', cn: '帮助' },
  need: { pos: '动词', ipa: '/niːd/', cn: '需要' },
  want: { pos: '动词', ipa: '/wɑːnt/', cn: '想要' },
  like: { pos: '动词', ipa: '/laɪk/', cn: '喜欢' },
  love: { pos: '动词', ipa: '/lʌv/', cn: '热爱' },
  think: { pos: '动词', ipa: '/θɪŋk/', cn: '认为/想' },
  know: { pos: '动词', ipa: '/noʊ/', cn: '知道' },
  remember: { pos: '动词', ipa: '/rɪˈmembər/', cn: '记得' },
  forget: { pos: '动词', ipa: '/fərˈɡet/', cn: '忘记' },
  try: { pos: '动词', ipa: '/traɪ/', cn: '尝试' },
  start: { pos: '动词', ipa: '/stɑːrt/', cn: '开始' },
  stop: { pos: '动词', ipa: '/stɑːp/', cn: '停止' },
  finish: { pos: '动词', ipa: '/ˈfɪnɪʃ/', cn: '完成' },
  wait: { pos: '动词', ipa: '/weɪt/', cn: '等待' },
  leave: { pos: '动词', ipa: '/liːv/', cn: '离开' },
  stay: { pos: '动词', ipa: '/steɪ/', cn: '待着/保持' },
  work: { pos: '动词', ipa: '/wɜːrk/', cn: '工作' },
  play: { pos: '动词', ipa: '/pleɪ/', cn: '玩' },
  read: { pos: '动词', ipa: '/riːd/', cn: '阅读' },
  write: { pos: '动词', ipa: '/raɪt/', cn: '写' },
  run: { pos: '动词', ipa: '/rʌn/', cn: '跑' },
  walk: { pos: '动词', ipa: '/wɔːk/', cn: '走' },
  drive: { pos: '动词', ipa: '/draɪv/', cn: '开车' },
  catch: { pos: '动词', ipa: '/kætʃ/', cn: '赶上/抓住' },
  bring: { pos: '动词', ipa: '/brɪŋ/', cn: '带来' },
  wear: { pos: '动词', ipa: '/wer/', cn: '穿戴' },
  change: { pos: '动词', ipa: '/tʃeɪndʒ/', cn: '改变/更换' },
  feel: { pos: '动词', ipa: '/fiːl/', cn: '感觉' },
  seem: { pos: '动词', ipa: '/siːm/', cn: '似乎' },
  mean: { pos: '动词', ipa: '/miːn/', cn: '意思是' },
  agree: { pos: '动词', ipa: '/əˈɡriː/', cn: '同意' },
  hope: { pos: '动词', ipa: '/hoʊp/', cn: '希望' },
  wish: { pos: '动词', ipa: '/wɪʃ/', cn: '祝愿' },
  enjoy: { pos: '动词', ipa: '/ɪnˈdʒɔɪ/', cn: '享受' },
  rest: { pos: '动词', ipa: '/rest/', cn: '休息' },
  sleep: { pos: '动词', ipa: '/sliːp/', cn: '睡觉' },
  wake: { pos: '动词', ipa: '/weɪk/', cn: '醒来' },
  stretch: { pos: '动词', ipa: '/stretʃ/', cn: '拉伸' },
  breathe: { pos: '动词', ipa: '/briːð/', cn: '呼吸' },
  book: { pos: '动词', ipa: '/bʊk/', cn: '预订' },
  pack: { pos: '动词', ipa: '/pæk/', cn: '打包' },
  hang: { pos: '动词', ipa: '/hæŋ/', cn: '挂/待' },
  grab: { pos: '动词', ipa: '/ɡræb/', cn: '顺手拿' },
  save: { pos: '动词', ipa: '/seɪv/', cn: '节省/保存' },
  spend: { pos: '动词', ipa: '/spend/', cn: '花费' },
  // Common adjectives & nouns
  good: { pos: '形容词', ipa: '/ɡʊd/', cn: '好的' },
  great: { pos: '形容词', ipa: '/ɡreɪt/', cn: '极好的' },
  nice: { pos: '形容词', ipa: '/naɪs/', cn: '美好的' },
  fine: { pos: '形容词', ipa: '/faɪn/', cn: '不错的' },
  new: { pos: '形容词', ipa: '/nuː/', cn: '新的' },
  old: { pos: '形容词', ipa: '/oʊld/', cn: '旧的' },
  hot: { pos: '形容词', ipa: '/hɑːt/', cn: '热的' },
  cold: { pos: '形容词', ipa: '/koʊld/', cn: '冷的' },
  warm: { pos: '形容词', ipa: '/wɔːrm/', cn: '温暖的' },
  fresh: { pos: '形容词', ipa: '/freʃ/', cn: '新鲜的' },
  ready: { pos: '形容词', ipa: '/ˈredi/', cn: '准备好的' },
  busy: { pos: '形容词', ipa: '/ˈbɪzi/', cn: '忙碌的' },
  free: { pos: '形容词', ipa: '/friː/', cn: '空闲的/免费的' },
  tired: { pos: '形容词', ipa: '/ˈtaɪərd/', cn: '累的' },
  happy: { pos: '形容词', ipa: '/ˈhæpi/', cn: '开心的' },
  easy: { pos: '形容词', ipa: '/ˈiːzi/', cn: '容易的' },
  hard: { pos: '形容词', ipa: '/hɑːrd/', cn: '困难的' },
  important: { pos: '形容词', ipa: '/ɪmˈpɔːrtnt/', cn: '重要的' },
  quick: { pos: '形容词', ipa: '/kwɪk/', cn: '快的' },
  long: { pos: '形容词', ipa: '/lɔːŋ/', cn: '长的' },
  short: { pos: '形容词', ipa: '/ʃɔːrt/', cn: '短的' },
  big: { pos: '形容词', ipa: '/bɪɡ/', cn: '大的' },
  small: { pos: '形容词', ipa: '/smɔːl/', cn: '小的' },
  more: { pos: '形容词', ipa: '/mɔːr/', cn: '更多' },
  less: { pos: '形容词', ipa: '/les/', cn: '更少' },
  some: { pos: '形容词', ipa: '/sʌm/', cn: '一些' },
  any: { pos: '形容词', ipa: '/ˈeni/', cn: '任何' },
  every: { pos: '形容词', ipa: '/ˈevri/', cn: '每个' },
  next: { pos: '形容词', ipa: '/nekst/', cn: '下一个' },
  last: { pos: '形容词', ipa: '/læst/', cn: '上一个' },
  first: { pos: '形容词', ipa: '/fɜːrst/', cn: '第一' },
  right: { pos: '形容词', ipa: '/raɪt/', cn: '对的/右边' },
  left: { pos: '形容词', ipa: '/left/', cn: '左边' },
  water: { pos: '名词', ipa: '/ˈwɔːtər/', cn: '水' },
  coffee: { pos: '名词', ipa: '/ˈkɔːfi/', cn: '咖啡' },
  tea: { pos: '名词', ipa: '/tiː/', cn: '茶' },
  milk: { pos: '名词', ipa: '/mɪlk/', cn: '牛奶' },
  bread: { pos: '名词', ipa: '/bred/', cn: '面包' },
  food: { pos: '名词', ipa: '/fuːd/', cn: '食物' },
  breakfast: { pos: '名词', ipa: '/ˈbrekfəst/', cn: '早餐' },
  lunch: { pos: '名词', ipa: '/lʌntʃ/', cn: '午餐' },
  dinner: { pos: '名词', ipa: '/ˈdɪnər/', cn: '晚餐' },
  time: { pos: '名词', ipa: '/taɪm/', cn: '时间' },
  day: { pos: '名词', ipa: '/deɪ/', cn: '一天' },
  morning: { pos: '名词', ipa: '/ˈmɔːrnɪŋ/', cn: '早晨' },
  night: { pos: '名词', ipa: '/naɪt/', cn: '夜晚' },
  week: { pos: '名词', ipa: '/wiːk/', cn: '周' },
  weekend: { pos: '名词', ipa: '/ˈwiːkend/', cn: '周末' },
  home: { pos: '名词', ipa: '/hoʊm/', cn: '家' },
  room: { pos: '名词', ipa: '/ruːm/', cn: '房间' },
  door: { pos: '名词', ipa: '/dɔːr/', cn: '门' },
  window: { pos: '名词', ipa: '/ˈwɪndoʊ/', cn: '窗户' },
  bed: { pos: '名词', ipa: '/bed/', cn: '床' },
  phone: { pos: '名词', ipa: '/foʊn/', cn: '手机' },
  keys: { pos: '名词', ipa: '/kiːz/', cn: '钥匙' },
  bag: { pos: '名词', ipa: '/bæɡ/', cn: '包' },
  bus: { pos: '名词', ipa: '/bʌs/', cn: '公交' },
  train: { pos: '名词', ipa: '/treɪn/', cn: '火车/地铁' },
  subway: { pos: '名词', ipa: '/ˈsʌbweɪ/', cn: '地铁' },
  traffic: { pos: '名词', ipa: '/ˈtræfɪk/', cn: '交通' },
  meeting: { pos: '名词', ipa: '/ˈmiːtɪŋ/', cn: '会议' },
  project: { pos: '名词', ipa: '/ˈprɑːdʒekt/', cn: '项目' },
  team: { pos: '名词', ipa: '/tiːm/', cn: '团队' },
  email: { pos: '名词', ipa: '/ˈiːmeɪl/', cn: '邮件' },
  report: { pos: '名词', ipa: '/rɪˈpɔːrt/', cn: '报告' },
  deadline: { pos: '名词', ipa: '/ˈdedlaɪn/', cn: '截止日期' },
  update: { pos: '名词', ipa: '/ˈʌpdeɪt/', cn: '进展更新' },
  feedback: { pos: '名词', ipa: '/ˈfiːdbæk/', cn: '反馈' },
  hotel: { pos: '名词', ipa: '/hoʊˈtel/', cn: '酒店' },
  flight: { pos: '名词', ipa: '/flaɪt/', cn: '航班' },
  ticket: { pos: '名词', ipa: '/ˈtɪkɪt/', cn: '票' },
  passport: { pos: '名词', ipa: '/ˈpæspɔːrt/', cn: '护照' },
  menu: { pos: '名词', ipa: '/ˈmenjuː/', cn: '菜单' },
  table: { pos: '名词', ipa: '/ˈteɪbl/', cn: '餐桌' },
  bill: { pos: '名词', ipa: '/bɪl/', cn: '账单' },
  price: { pos: '名词', ipa: '/praɪs/', cn: '价格' },
  receipt: { pos: '名词', ipa: '/rɪˈsiːt/', cn: '小票' },
  gym: { pos: '名词', ipa: '/dʒɪm/', cn: '健身房' },
  movie: { pos: '名词', ipa: '/ˈmuːvi/', cn: '电影' },
  weather: { pos: '名词', ipa: '/ˈweðər/', cn: '天气' },
  idea: { pos: '名词', ipa: '/aɪˈdiːə/', cn: '主意' },
  point: { pos: '名词', ipa: '/pɔɪnt/', cn: '观点' },
  problem: { pos: '名词', ipa: '/ˈprɑːbləm/', cn: '问题' },
  chance: { pos: '名词', ipa: '/tʃæns/', cn: '机会' },
  habit: { pos: '名词', ipa: '/ˈhæbɪt/', cn: '习惯' },
  life: { pos: '名词', ipa: '/laɪf/', cn: '生活' },
  health: { pos: '名词', ipa: '/helθ/', cn: '健康' },
  mind: { pos: '名词', ipa: '/maɪnd/', cn: '头脑/介意' },
};

const CONTRACTIONS: Record<string, { roles: SyntacticRole[]; ipa: string; cn: string; parts: [string, string, string, string] }> = {
  "don't": { roles: ['predicate'], ipa: '/doʊnt/', cn: '不要', parts: ['Don', '助动词', "'t", '不'] },
  "doesn't": { roles: ['predicate'], ipa: '/ˈdʌznt/', cn: '不', parts: ['Doesn', '助动词', "'t", '不'] },
  "didn't": { roles: ['predicate'], ipa: '/ˈdɪdnt/', cn: '没有', parts: ['Didn', '助动词', "'t", '不'] },
  "can't": { roles: ['predicate'], ipa: '/kænt/', cn: '不能', parts: ['Can', '助动词', "'t", '不'] },
  "won't": { roles: ['predicate'], ipa: '/woʊnt/', cn: '不会', parts: ['Won', '助动词', "'t", '不'] },
  "isn't": { roles: ['predicate'], ipa: '/ˈɪznt/', cn: '不是', parts: ['Isn', '动词', "'t", '不'] },
  "aren't": { roles: ['predicate'], ipa: '/ɑːrnt/', cn: '不是', parts: ['Aren', '动词', "'t", '不'] },
  "let's": { roles: ['predicate', 'object'], ipa: '/lets/', cn: '让 我们', parts: ['Let', '动词', "'s", '我们'] },
  "i'm": { roles: ['subject', 'predicate'], ipa: '/aɪm/', cn: '我是', parts: ['I', '代词', "'m", '是'] },
  "i'll": { roles: ['subject', 'predicate'], ipa: '/aɪl/', cn: '我将', parts: ['I', '代词', "'ll", '将会'] },
  "i'd": { roles: ['subject', 'predicate'], ipa: '/aɪd/', cn: '我想要', parts: ['I', '代词', "'d", '愿意'] },
  "i've": { roles: ['subject', 'predicate'], ipa: '/aɪv/', cn: '我已经', parts: ['I', '代词', "'ve", '已经'] },
  "you're": { roles: ['subject', 'predicate'], ipa: '/jʊr/', cn: '你是', parts: ['You', '代词', "'re", '是'] },
  "you'll": { roles: ['subject', 'predicate'], ipa: '/juːl/', cn: '你将', parts: ['You', '代词', "'ll", '将会'] },
  "we're": { roles: ['subject', 'predicate'], ipa: '/wɪr/', cn: '我们是', parts: ['We', '代词', "'re", '是'] },
  "we'll": { roles: ['subject', 'predicate'], ipa: '/wiːl/', cn: '我们将', parts: ['We', '代词', "'ll", '将会'] },
  "it's": { roles: ['subject', 'predicate'], ipa: '/ɪts/', cn: '它是', parts: ['It', '代词', "'s", '是'] },
  "that's": { roles: ['subject', 'predicate'], ipa: '/ðæts/', cn: '那是', parts: ['That', '代词', "'s", '是'] },
  "what's": { roles: ['subject', 'predicate'], ipa: '/wʌts/', cn: '什么是', parts: ['What', '代词', "'s", '是'] },
  "there's": { roles: ['subject', 'predicate'], ipa: '/ðerz/', cn: '这里有', parts: ['There', '代词', "'s", '有'] },
};

const MERGED_LEXICON: Record<string, LexiconEntry> = {
  ...LEXICON,
  ...EXTENDED_LEXICON,
};

interface FixedPhraseSpec {
  words: string[];
  roles: SyntacticRole[];
  meaning: string;
}

// Multi-word idioms, phrasal verbs & fixed collocations matched longest-first
// so expressions like "came out of", "rings a bell", "No wonder", "By all means" stay intact!
const RAW_FIXED_PHRASES: Array<[string, SyntacticRole[], string]> = [
  ['by the skin of my teeth', ['adverbial'], '勉强/险胜'],
  ['better safe than sorry', ['interjection'], '有备无患'],
  ['better late than never', ['interjection'], '迟做总比不做好'],
  ['easier said than done', ['predicative'], '说起来容易做起来难'],
  ['make yourself at home', ['predicate'], '别拘束像在自己家'],
  ['let bygones be bygones', ['predicate'], '既往不咎'],
  ['a blessing in disguise', ['predicative'], '因祸得福'],
  ['wrap our heads around', ['predicate'], '彻底弄明白'],
  ['preaching to the choir', ['predicate'], '向内行说教'],
  ['an arm and a leg', ['object'], '极其昂贵'],
  ['speak of the devil', ['interjection'], '说曹操曹操到'],
  ['went the extra mile', ['predicate'], '格外用心付出'],
  ['keep an eye on', ['predicate'], '帮忙照看'],
  ['out of my hands', ['predicative'], '超出我掌控'],
  ['give me a break', ['interjection'], '饶了我吧/得了吧'],
  ['long time no see', ['interjection'], '好久不见'],
  ['play it by ear', ['predicate'], '见机行事'],
  ['a grain of salt', ['object'], '保留态度'],
  ['pull yourself together', ['predicate'], '振作起来'],
  ['jump to conclusions', ['predicate'], '草率下结论'],
  ['cut to the chase', ['predicate'], '直奔主题'],
  ['agree to disagree', ['predicate'], '求同存异'],
  ['came out of', ['predicate'], '突然冒出/出自'],
  ['come out of', ['predicate'], '走出/出自'],
  ['rings a bell', ['predicate'], '听起来耳熟'],
  ['ring a bell', ['predicate'], '听起来耳熟'],
  ['by all means', ['adverbial'], '当然可以/务必'],
  ['long story short', ['adverbial'], '长话短说'],
  ['no big deal', ['predicative'], '没什么大不了'],
  ['loud and clear', ['predicative'], '清清楚楚'],
  ['beside the point', ['predicative'], '偏题/无关紧要'],
  ['count me in', ['predicate'], '算我一个'],
  ['take a seat', ['predicate'], '请坐'],
  ['take it easy', ['predicate'], '放轻松/别紧张'],
  ['best of luck', ['interjection'], '祝你好运'],
  ['no hard feelings', ['interjection'], '别介意/不记仇'],
  ['home sweet home', ['interjection'], '回到家真温馨'],
  ['hit the nail', ['predicate'], '一针见血'],
  ['on the head', ['adverbial'], '正中要害'],
  ['blew my mind', ['predicate'], '令我大开眼界'],
  ['sleep on it', ['predicate'], '睡一觉再决定'],
  ['pulling your leg', ['predicate'], '开你玩笑'],
  ['on your mind', ['predicative'], '在你心里'],
  ['in your court', ['predicative'], '轮到你决定'],
  ['spilled the beans', ['predicate'], '说漏嘴泄密'],
  ['close to home', ['adverbial'], '直击痛处'],
  ['look forward to', ['predicate'], '期待'],
  ['in front of', ['adverbial'], '在……前面'],
  ['a lot of', ['attributive'], '许多'],
  ['no wonder', ['interjection'], '难怪'],
  ['no way', ['interjection'], '不可能/不会吧'],
  ['fair enough', ['interjection'], '说得有理'],
  ['hands down', ['adverbial'], '毫无疑问'],
  ['either way', ['subject'], '两种方式都可以'],
  ['so far', ['adverbial'], '到目前为止'],
  ['so good', ['predicative'], '还不错'],
  ['fingers crossed', ['object'], '祈祷好运'],
  ['double check', ['predicate'], '再次核对'],
  ['get going', ['predicate'], '动身出发'],
  ['catching up', ['predicate'], '叙旧聊近况'],
  ['running into', ['predicate'], '偶遇'],
  ['reach out', ['predicate'], '主动联系'],
  ['proud of', ['predicative'], '为……骄傲'],
  ['keep up', ['predicate'], '继续保持'],
  ['chin up', ['interjection'], '振作起来'],
  ['keep going', ['predicate'], '继续坚持'],
  ['helping out', ['predicate'], '搭把手帮忙'],
  ['at all', ['adverbial'], '根本/完全'],
  ['on board', ['predicative'], '赞成/加入'],
  ['silver lining', ['object'], '一线希望'],
  ['move forward', ['predicate'], '继续向前'],
  ['swamped with', ['predicative'], '忙得不可开交'],
  ['high time', ['predicative'], '早该/正是时候'],
  ['good night', ['interjection'], '晚安'],
  ['sleep tight', ['predicate'], '睡个好觉'],
  ['good morning', ['interjection'], '早上好'],
  ['wake up', ['predicate'], '醒来'],
  ['turn off', ['predicate'], '关掉'],
  ['turn on', ['predicate'], '打开(电器)'],
  ['turn down', ['predicate'], '调低'],
  ['put on', ['predicate'], '穿上'],
  ['kick off', ['predicate'], '脱掉/开启'],
  ['heat up', ['predicate'], '加热'],
  ['pull up', ['predicate'], '拉起/盖好'],
  ['take out', ['predicate'], '拿出/倒掉'],
  ['wipe down', ['predicate'], '擦拭干净'],
  ['work out', ['predicate'], '锻炼'],
  ['focus on', ['predicate'], '专注于'],
  ['check in', ['predicate'], '办理入住/值机'],
  ['check out', ['predicate'], '退房/查看'],
  ['follow up', ['predicate'], '跟进'],
  ['wrap up', ['predicate'], '收尾总结'],
  ['figure out', ['predicate'], '弄清楚'],
  ['break down', ['predicate'], '拆解'],
  ['carry out', ['predicate'], '执行'],
  ['have to', ['predicate'], '不得不'],
  ['out of', ['adverbial'], '从……出来/用光'],
  ['a little', ['attributive'], '一点儿'],
  ['a dozen', ['attributive'], '一打(12个)'],
  ['by card', ['adverbial'], '刷卡'],
  ['on time', ['adverbial'], '准时'],
  ['over there', ['adverbial'], '在那边'],
  ['right now', ['adverbial'], '立刻/现在'],
  ['how about', ['interjection'], '……怎么样'],
  ['how much', ['adverbial'], '多少钱'],
  ['not only', ['conjunction'], '不仅'],
  ['but also', ['conjunction'], '而且'],
];

const FIXED_PHRASES: FixedPhraseSpec[] = RAW_FIXED_PHRASES.map(([phrase, roles, meaning]) => ({
  words: phrase.toLowerCase().split(' '),
  roles,
  meaning,
})).sort((a, b) => b.words.length - a.words.length);

const SUBJECT_PRONOUNS = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'this', 'that', 'these', 'those', 'who', 'everyone', 'someone', 'everything', 'nothing',
]);

const OBJECT_PRONOUNS = new Set(['me', 'him', 'her', 'us', 'them', 'yourself', 'mine']);

const DETERMINERS = new Set([
  'a', 'an', 'the', 'my', 'your', 'his', 'her', 'our', 'their',
  'this', 'that', 'these', 'those', 'some', 'any', 'every', 'all', 'either', 'two', 'five', 'one',
]);

function lookupWordEntry(lower: string, isSentenceStartImperative: boolean): LexiconEntry {
  const direct = MERGED_LEXICON[lower];
  if (direct) return direct;

  // Morphological stem fallback for any future / custom words
  const candidates: Array<{ stem: string; posHint?: string }> = [];
  if (lower.endsWith('ies') && lower.length > 4) candidates.push({ stem: `${lower.slice(0, -3)}y` });
  if (lower.endsWith('es') && lower.length > 3) candidates.push({ stem: lower.slice(0, -2) });
  if (lower.endsWith('s') && lower.length > 3 && !lower.endsWith('ss')) candidates.push({ stem: lower.slice(0, -1) });
  if (lower.endsWith('ied') && lower.length > 4) candidates.push({ stem: `${lower.slice(0, -3)}y`, posHint: '动词' });
  if (lower.endsWith('ed') && lower.length > 3) {
    candidates.push({ stem: lower.slice(0, -2), posHint: '动词' });
    candidates.push({ stem: lower.slice(0, -1), posHint: '动词' });
  }
  if (lower.endsWith('ing') && lower.length > 4) {
    candidates.push({ stem: lower.slice(0, -3), posHint: '动词' });
    candidates.push({ stem: `${lower.slice(0, -3)}e`, posHint: '动词' });
  }
  if (lower.endsWith('ly') && lower.length > 4) {
    candidates.push({ stem: lower.slice(0, -2), posHint: '副词' });
  }

  for (const c of candidates) {
    const hit = MERGED_LEXICON[c.stem];
    if (hit) {
      return {
        pos: c.posHint || hit.pos,
        ipa: hit.ipa,
        cn: hit.cn,
      };
    }
  }

  let fallbackPos = '名词';
  if (lower.endsWith('ly')) fallbackPos = '副词';
  else if (lower.endsWith('ing') || lower.endsWith('ed')) fallbackPos = '动词';
  else if (lower.endsWith('ful') || lower.endsWith('ous') || lower.endsWith('ive') || lower.endsWith('able')) fallbackPos = '形容词';
  else if (isSentenceStartImperative) fallbackPos = '动词';

  return { pos: fallbackPos, ipa: `/${lower}/`, cn: lower };
}

export function compileCuratedSentence(
  id: string,
  en: string,
  cn: string,
  tip?: string
): SeedSentence {
  const normalizedEn = en.replace(/[’‘]/g, "'");
  const rawTokens = normalizedEn.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*|[.,!?;:]/g) || [];
  const wordAnalysis: WordTokenAnalysis[] = [];
  const phonetics: WordPhonetic[] = [];
  const fragments: GrammarFragment[] = [];

  // Extract word-only list with punctuation positions for clean lookahead
  interface TokenSlot {
    text: string;
    lower: string;
    isPunct: boolean;
  }
  const slots: TokenSlot[] = rawTokens.map((tok) => ({
    text: tok,
    lower: tok.toLowerCase(),
    isPunct: /^[.,!?;:]$/.test(tok),
  }));

  const firstWord = slots.find((s) => !s.isPunct)?.lower || '';
  const isQuestion = normalizedEn.trim().endsWith('?');
  const firstEntry = MERGED_LEXICON[firstWord];
  const isImperative =
    !isQuestion &&
    (firstWord === "don't" ||
      firstWord === "let's" ||
      firstWord === 'let' ||
      firstWord === 'please' ||
      firstEntry?.pos === '动词');

  let seenPredicate = false;

  const pushWordInfo = (tok: string, idx: number): LexiconEntry => {
    const lower = tok.toLowerCase();
    const entry = lookupWordEntry(lower, idx === 0 && isImperative);
    wordAnalysis.push({ word: tok, pos: entry.pos, ipa: entry.ipa, meaning: entry.cn });
    phonetics.push({ word: tok, us: entry.ipa, uk: entry.ipa });
    return entry;
  };

  let i = 0;
  while (i < slots.length) {
    const slot = slots[i];
    if (slot.isPunct) {
      wordAnalysis.push({ word: slot.text, pos: '标点', ipa: '', meaning: '', isPunctuation: true });
      i++;
      continue;
    }

    // 1. Greedy longest-first Fixed Phrase / Idiom / Phrasal Verb match
    let matchedPhrase: FixedPhraseSpec | null = null;
    for (const spec of FIXED_PHRASES) {
      if (i + spec.words.length > slots.length) continue;
      let ok = true;
      for (let k = 0; k < spec.words.length; k++) {
        if (slots[i + k].isPunct || slots[i + k].lower !== spec.words[k]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        matchedPhrase = spec;
        break;
      }
    }

    if (matchedPhrase) {
      const textParts: string[] = [];
      const ipaParts: string[] = [];
      for (let k = 0; k < matchedPhrase.words.length; k++) {
        const wTok = slots[i + k].text;
        const entry = pushWordInfo(wTok, i + k);
        textParts.push(wTok);
        ipaParts.push(entry.ipa);
      }
      fragments.push({
        text: textParts.join(' '),
        roles: matchedPhrase.roles,
        ipa: ipaParts.join(' '),
        meaning: matchedPhrase.meaning,
      });
      if (matchedPhrase.roles.includes('predicate')) seenPredicate = true;
      i += matchedPhrase.words.length;
      continue;
    }

    // 2. Contractions (it's, don't, let's, etc.)
    const contr = CONTRACTIONS[slot.lower];
    if (contr) {
      wordAnalysis.push({ word: contr.parts[0], pos: contr.parts[1], ipa: contr.ipa, meaning: contr.cn });
      wordAnalysis.push({
        word: contr.parts[2],
        pos: contr.parts[2] === "'t" ? '副词' : '动词',
        ipa: '',
        meaning: contr.parts[3],
      });
      phonetics.push({ word: slot.text, us: contr.ipa, uk: contr.ipa });
      fragments.push({ text: slot.text, roles: contr.roles, ipa: contr.ipa, meaning: contr.cn });
      if (contr.roles.includes('predicate')) seenPredicate = true;
      i++;
      continue;
    }

    // 3. Exclamatory "What a/an ..." -> What [感叹词: 多么] + noun phrase
    if (slot.lower === 'what' && i + 1 < slots.length && !slots[i + 1].isPunct && (slots[i + 1].lower === 'a' || slots[i + 1].lower === 'an')) {
      const entry = pushWordInfo(slot.text, i);
      fragments.push({ text: slot.text, roles: ['interjection'], ipa: entry.ipa, meaning: '多么' });
      i++;
      continue;
    }

    // 4. Noun Phrase chunking: (Determiner/Article/Possessive) + 0..2 Adjectives + Head Noun(s)
    const curEntry = lookupWordEntry(slot.lower, i === 0 && isImperative);
    const isDetStart =
      DETERMINERS.has(slot.lower) &&
      !(SUBJECT_PRONOUNS.has(slot.lower) && (i + 1 >= slots.length || slots[i + 1].isPunct || ['动词', '助动词', '副词', '介词', '连词'].includes(lookupWordEntry(slots[i + 1].lower, false).pos)));

    if (isDetStart || (curEntry.pos === '形容词' && i + 1 < slots.length && !slots[i + 1].isPunct && lookupWordEntry(slots[i + 1].lower, false).pos === '名词')) {
      let end = i;
      if (isDetStart) end++;
      while (
        end < slots.length &&
        !slots[end].isPunct &&
        end - i < 4 &&
        ['形容词', '数词', '名词'].includes(lookupWordEntry(slots[end].lower, false).pos)
      ) {
        const nextPos = lookupWordEntry(slots[end].lower, false).pos;
        end++;
        // Stop after consuming up to 2 nouns if the next token is not a noun
        if (nextPos === '名词' && (end >= slots.length || slots[end].isPunct || lookupWordEntry(slots[end].lower, false).pos !== '名词')) {
          break;
        }
      }
      const lastConsumedPos = end > i ? lookupWordEntry(slots[end - 1].lower, false).pos : '';
      if (end > i + 1 && lastConsumedPos === '名词') {
        const texts: string[] = [];
        const ipas: string[] = [];
        const meanings: string[] = [];
        for (let k = i; k < end; k++) {
          const e = pushWordInfo(slots[k].text, k);
          texts.push(slots[k].text);
          ipas.push(e.ipa);
          meanings.push(e.cn);
        }
        const role: SyntacticRole = !seenPredicate && !isImperative ? 'subject' : 'object';
        fragments.push({
          text: texts.join(' '),
          roles: [role],
          ipa: ipas.join(' '),
          meaning: meanings.join(' '),
        });
        i = end;
        continue;
      }
    }

    // 5. Standalone Subject/Object Pronoun (NEVER merged into adjacent verbs or nouns!)
    if (SUBJECT_PRONOUNS.has(slot.lower)) {
      const entry = pushWordInfo(slot.text, i);
      const role: SyntacticRole = !seenPredicate && !isImperative ? 'subject' : 'object';
      fragments.push({ text: slot.text, roles: [role], ipa: entry.ipa, meaning: entry.cn });
      i++;
      continue;
    }

    if (OBJECT_PRONOUNS.has(slot.lower)) {
      const entry = pushWordInfo(slot.text, i);
      fragments.push({ text: slot.text, roles: ['object'], ipa: entry.ipa, meaning: entry.cn });
      i++;
      continue;
    }

    // 6. Regular word token with clean role assignment
    const entry = pushWordInfo(slot.text, i);
    const pos = entry.pos;
    let role: SyntacticRole = 'object';
    if (pos === '动词' || pos === '助动词') {
      role = 'predicate';
      seenPredicate = true;
    } else if (pos === '连词') {
      role = 'conjunction';
    } else if (pos === '感叹词') {
      role = 'interjection';
    } else if (pos === '副词' || pos === '介词') {
      role = 'adverbial';
    } else if (pos === '冠词' || pos === '形容词' || pos === '限定词') {
      role = seenPredicate ? 'predicative' : 'attributive';
    } else if (!seenPredicate && !isImperative) {
      role = 'subject';
    } else {
      role = 'object';
    }

    // Only merge consecutive predicates (e.g. "might rain", "can see") or consecutive adverbials ("very well")
    const prev = fragments[fragments.length - 1];
    const canMergeWithPrev =
      prev &&
      prev.roles.length === 1 &&
      prev.roles[0] === role &&
      (role === 'predicate' || role === 'adverbial') &&
      prev.text.split(' ').length < 2;

    if (canMergeWithPrev) {
      prev.text = `${prev.text} ${slot.text}`;
      prev.ipa = `${prev.ipa} ${entry.ipa}`.trim();
      prev.meaning = prev.meaning === entry.cn ? prev.meaning : `${prev.meaning} ${entry.cn}`.trim();
    } else {
      fragments.push({ text: slot.text, roles: [role], ipa: entry.ipa, meaning: entry.cn });
    }
    i++;
  }

  const grammarNotes: GrammarNotes = {
    tense: /\b(did|was|were|got|brought|made|had|slipped|nailed|went|came|forgot|took|ran|said|heard|blew|spilled|missed|passed|failed|earned|handled|improved|transformed|reshaped)\b/i.test(
      normalizedEn
    )
      ? '一般过去时'
      : /\b(will|'ll|going to)\b/i.test(normalizedEn)
        ? '一般将来时'
        : /\b(am|is|are)\s+[a-z]+ing\b/i.test(normalizedEn)
          ? '现在进行时'
          : '一般现在时',
    structure: isQuestion
      ? '疑问句'
      : firstWord === "don't" || firstWord === 'do' && slots[1]?.lower === 'not'
        ? '否定祈使句'
        : isImperative
          ? '祈使句'
          : firstWord === 'what' && normalizedEn.endsWith('!')
            ? '感叹句'
            : '常用陈述句',
    points: tip ? [tip] : ['高频场景地道口语短句'],
  };

  return {
    id,
    originalText: en,
    translationCN: cn,
    fragments,
    wordAnalysis,
    phonetics,
    grammarNotes,
  };
}

// Massive curated scenario sentence banks appended cleanly to each lesson!
const BULK_PACKS: Record<string, Array<[string, string, string?]>> = {
  // === 课程1：日常生活零基础口语短句996句 (8大课节 -> 共 210+ 句!) ===
  'lesson-996-1': [
    ['Wake up, it is seven already.', '快起床，已经七点了。', 'wake up 醒来，get up 起床下地'],
    ['Open the curtains to let the sun in.', '拉开窗帘让阳光照进来。', 'let...in 表示“让……进来”'],
    ['Make your bed right after getting up.', '起床后马上整理床铺。', 'make one\'s bed 铺床叠被'],
    ['Put on your slippers first.', '先把拖鞋穿上。', 'put on 强调“穿的动作”'],
    ['The floor feels a bit cold today.', '今天地板踩着有点凉。', '感官动词 feel + 形容词'],
    ['Squeeze some toothpaste onto the brush.', '挤一点牙膏在牙刷上。', 'squeeze 表示“挤压”'],
    ['Use lukewarm water to wash your face.', '用温水洗脸。', 'lukewarm 意为“不冷不热的温水”'],
    ['Pat your face dry with a clean towel.', '用干净毛巾轻轻拍干脸上的水。', 'pat dry 轻轻拍干'],
    ['Hang the wet towel back on the rack.', '把湿毛巾挂回架子上。', 'towel rack 毛巾架'],
    ['Apply a little moisturizer before going out.', '出门前涂一点保湿霜。', 'apply 涂抹护肤品'],
    ['Comb your hair neatly in front of the mirror.', '在镜子前把头发梳整齐。', 'in front of 在……前面'],
    ['Wipe the steam off the bathroom mirror.', '把浴室镜子上的水雾擦掉。', 'wipe...off 把……擦干净'],
    ['Remember to turn off the bathroom light.', '记得关掉卫生间的灯。', 'remember to do 记得要做某事'],
    ['Let me splash some cold water on my face.', '让我往脸上泼点冷水清醒一下。', 'splash 泼洒水花'],
    ['Do not leave the faucet running.', '别让水龙头一直开着。', 'leave sth. doing 让某物保持某种状态'],
    ['Change out of your pajamas now.', '现在把睡衣换下来吧。', 'change out of 脱下换掉'],
    ['Check the weather before picking your outfit.', '挑衣服前先看一下天气预报。', 'outfit 一整套穿搭'],
    ['Grab a light jacket, it is breezy outside.', '拿件薄外套，外面有点起风。', 'breezy 微风习习的'],
    ['I need to shave before breakfast.', '我吃早饭前得刮一下胡子。', 'shave 刮胡子'],
    ['Tie your shoelaces tightly.', '把鞋带系紧。', 'shoelaces 鞋带'],
    ['Did you sleep well last night?', '你昨晚睡得好吗？', '日常晨间最自然问候'],
    ['I hit the snooze button twice this morning.', '我今早按了两次贪睡键。', 'snooze button 闹钟贪睡按钮'],
    ['Stretch your arms to wake your body up.', '伸伸胳膊把身体唤醒。', 'stretch 伸展拉伸'],
    ['Drink a glass of warm water first thing.', '起床第一件事先喝杯温水。', 'first thing 第一件事'],
    ['Are you ready to head downstairs?', '你准备好下楼了吗？', 'head downstairs 往楼下走'],
  ],
  'lesson-996-2': [
    ['Good morning, breakfast is almost ready.', '早上好，早饭快做好了。', 'almost ready 马上就好'],
    ['How do you like your eggs cooked?', '你鸡蛋喜欢怎么做？', '美式点早饭经典句'],
    ['I prefer scrambled eggs with toast.', '我更喜欢炒蛋配吐司。', 'scrambled eggs 炒蛋'],
    ['Would you like a cup of hot coffee?', '你想来杯热咖啡吗？', 'Would you like 礼貌询问'],
    ['Pour me a glass of orange juice, please.', '请给我倒一杯橙汁。', 'pour sb. sth. 给某人倒……'],
    ['The bread is still fresh and crispy.', '这面包还很新鲜酥脆。', 'crispy 酥脆的'],
    ['Spread some peanut butter on the toast.', '在吐司上抹点花生酱。', 'spread 涂抹果酱/黄油'],
    ['Be careful, the coffee is piping hot.', '小心，咖啡刚煮好很烫。', 'piping hot 滚烫的'],
    ['Could you heat up the milk for me?', '能帮我把牛奶热一下吗？', 'heat up 加热食物'],
    ['Add a spoonful of honey to your tea.', '往你的茶里加一勺蜂蜜。', 'a spoonful of 一勺'],
    ['Let me grab a couple of bowls and spoons.', '我去拿几个碗和勺子。', 'a couple of 几个'],
    ['Sit down and eat while it is warm.', '趁热坐下来吃吧。', 'while it is warm 趁热'],
    ['I usually eat oatmeal with fresh fruit.', '我平时早饭吃燕麦配新鲜水果。', 'oatmeal 燕麦粥'],
    ['We are almost out of milk.', '我们牛奶快喝完了。', 'be out of sth. 某物用光了'],
    ['Put the butter back in the fridge.', '把黄油放回冰箱里。', 'fridge = refrigerator'],
    ['Wipe the crumbs off the kitchen counter.', '把灶台上的面包屑擦掉。', 'crumbs 食物碎屑'],
    ['Rinse your cup and put it in the sink.', '把杯子冲一下放进水槽。', 'kitchen sink 厨房水槽'],
    ['Take a banana with you for the road.', '带上根香蕉在路上吃。', 'for the road 路上吃/带走'],
    ['I am full, that was a great breakfast.', '我吃饱了，这顿早饭真棒。', 'I am full 表示吃饱了'],
    ['Let us clear the table together.', '我们一起把餐桌收拾了吧。', 'clear the table 收拾碗筷'],
  ],
  'lesson-996-3': [
    ['Grab your keys and wallet before leaving.', '出门前拿好钥匙和钱包。', 'before leaving 出门前'],
    ['Do not forget to bring your charger.', '别忘了带充电器。', 'forget to do 忘记要做'],
    ['It looks like it might rain later.', '看这天一会儿可能要下雨。', 'It looks like... 看起来好像'],
    ['Let us leave ten minutes earlier today.', '我们今天提前十分钟出发吧。', 'leave early 提前出门'],
    ['The morning traffic is really heavy.', '早高峰交通特别堵。', 'heavy traffic 交通拥堵'],
    ['We just missed the early bus.', '我们刚好错过了早班公交。', 'miss the bus 错过公交'],
    ['The next subway arrives in three minutes.', '下一班地铁三分钟后到。', 'arrive in + 时间段 表示多久后到达'],
    ['Hold onto the handrail on the train.', '坐地铁时抓紧扶手。', 'handrail 扶手栏杆'],
    ['Mind the gap when stepping onto the platform.', '迈向站台时小心脚下缝隙。', '伦敦/国际地铁经典广播'],
    ['Excuse me, is this seat taken?', '打扰一下，这个座位有人吗？', 'is this seat taken 问座位是否有人'],
    ['I get off at the next station.', '我在下一站下车。', 'get off 下车，get on 上车'],
    ['Let me walk you to the bus stop.', '我送你走到公交站吧。', 'walk sb. to... 陪某人走到……'],
    ['Text me when you get to the office.', '到了公司给我发条微信/短信。', 'text sb. 给某人发消息'],
    ['Drive safely and watch the speed limit.', '小心开车，注意限速。', 'speed limit 限速'],
    ['Put on your seatbelt right away.', '马上系好安全带。', 'right away 立刻马上'],
    ['Can you drop me off at the corner?', '你能在前面路口放我下车吗？', 'drop sb. off 让某人顺路下车'],
    ['Parking downtown is always tricky.', '市中心停车一向很麻烦。', 'tricky 棘手麻烦的'],
    ['I prefer riding my bike on sunny days.', '晴天我更喜欢骑车通勤。', 'on sunny days 在晴天'],
    ['Have a smooth commute today!', '祝你今天通勤一路顺畅！', 'commute 通勤往返'],
    ['See you back home this evening.', '今晚回家见。', '温馨日常道别'],
  ],
  'lesson-996-4': [
    ['It feels so good to be home.', '回到家的感觉真舒服。', 'It feels good to... 做某事感觉真好'],
    ['Kick off your shoes and sit on the sofa.', '把鞋踢掉坐到沙发上歇会吧。', 'kick off 轻松脱鞋'],
    ['What a long and tiring day!', '真是漫长又累人的一天！', 'What a + 形容词 + 名词 感叹句'],
    ['Let me take a hot shower first.', '让我先洗个热水澡。', 'take a shower 洗淋浴'],
    ['Turn on the air conditioner, it is stuffy.', '把空调打开吧，屋里有点闷。', 'stuffy 空气闷热不流通'],
    ['Could you dim the living room lights?', '能把客厅灯光调暗一点吗？', 'dim 调暗灯光'],
    ['What should we watch on TV tonight?', '我们今晚看什么电视节目？', 'should 表征询建议'],
    ['Pass me the remote control, please.', '麻烦把遥控器递给我。', 'remote control 遥控器'],
    ['I want to read a few pages before sleep.', '我想睡前看几页书。', 'a few pages 几页'],
    ['Make sure the front door is locked.', '确认一下大门已经锁好了。', 'make sure 确保'],
    ['Set your alarm for tomorrow morning.', '把明早的闹钟定好。', 'set an alarm 定闹钟'],
    ['Put your phone on silent mode at night.', '晚上把手机调成静音模式。', 'silent mode 静音模式'],
    ['Let us brew a cup of chamomile tea.', '我们来泡杯洋甘菊茶放松一下。', 'brew tea 泡茶'],
    ['Fold the clean laundry when you have time.', '有空把洗干净的衣服叠一下。', 'fold laundry 叠衣服'],
    ['Take out the trash before going to bed.', '睡前把垃圾扔出去。', 'take out the trash 倒垃圾'],
    ['Turn off all the lights before sleeping.', '睡觉前把所有灯关掉。', 'all the lights 所有灯'],
    ['Pull up the blanket so you stay warm.', '把被子拉上来盖好别着凉。', 'pull up the blanket 拉高被子'],
    ['I am getting really sleepy now.', '我现在困得不行了。', 'get sleepy 犯困'],
    ['Do not stay up too late scrolling your phone.', '别熬夜刷手机太晚了。', 'stay up late 熬夜'],
    ['Good night, sleep tight and sweet dreams.', '晚安，睡个好觉做个美梦。', 'sleep tight 睡得香甜'],
  ],
  'lesson-996-5': [
    ['Do we need a shopping cart or a basket?', '我们需要购物车还是手提篮？', 'shopping cart 购物车'],
    ['Let us stick to our shopping list today.', '我们今天照着购物清单买，别乱买。', 'stick to 坚持遵循'],
    ['Pick out the freshest tomatoes you can find.', '挑你能找到最新鲜的西红柿。', 'pick out 挑选出'],
    ['How much are these strawberries per pound?', '这些草莓每磅多少钱？', 'per pound 每磅'],
    ['This brand is actually much cheaper.', '这个牌子其实便宜多了。', 'much + 比较级 加强程度'],
    ['Grab a dozen eggs from the cold shelf.', '从冷藏货架拿一打鸡蛋。', 'a dozen 一打（12个）'],
    ['Do they sell freshly baked bread here?', '这里卖现烤面包吗？', 'freshly baked 现烤的'],
    ['Check if there is a discount coupon.', '看看有没有优惠券可用。', 'discount coupon 折扣券'],
    ['The checkout line is moving pretty fast.', '结账队伍排得挺快的。', 'checkout line 结账排队'],
    ['Let us use the self-checkout machine.', '我们去用自助结账机吧。', 'self-checkout 自助收银'],
    ['Could I have a paper bag, please?', '请给我一个纸袋好吗？', 'paper bag 纸袋'],
    ['Keep the receipt just in case.', '留好小票以防万一需要退换。', 'receipt 中字母 p 不发音 /rɪˈsiːt/'],
    ['Does this price already include tax?', '这个价格已经含税了吗？', 'include tax 含税'],
    ['We forgot to buy dish soap.', '我们忘了买洗洁精了。', 'dish soap 洗洁精'],
    ['Help me carry these groceries upstairs.', '帮我把这些食材搬上楼。', 'groceries 日常食品杂货'],
  ],
  'lesson-996-6': [
    ['Wash the vegetables thoroughly under running water.', '在流动的水下把蔬菜彻底洗净。', 'under running water 流动自来水下'],
    ['Peel the potatoes before slicing them.', '切片前先把土豆去皮。', 'peel 削皮，slice 切片'],
    ['Heat a little olive oil in the pan.', '在平底锅里热一点橄榄油。', 'olive oil 橄榄油'],
    ['Stir the sauce gently so it does not burn.', '轻轻搅拌酱汁免得糊锅。', 'stir 搅拌'],
    ['Turn the heat down to a low simmer.', '把火调小慢慢炖。', 'simmer 小火慢炖'],
    ['Taste the soup and see if it needs salt.', '尝一下汤看看要不要加盐。', 'see if 看看是否'],
    ['Cover the pot with a lid for five minutes.', '盖上锅盖焖五分钟。', 'lid 锅盖'],
    ['Preheat the oven to two hundred degrees.', '把烤箱预热到两百度。', 'preheat 预热'],
    ['Flip the steak over after two minutes.', '两分钟后把牛排翻个面。', 'flip over 翻面'],
    ['Crack two eggs into a mixing bowl.', '往搅拌碗里打两个鸡蛋。', 'crack eggs 打鸡蛋'],
    ['Sprinkle some black pepper on top.', '在上面撒一点黑胡椒。', 'sprinkle 撒调料'],
    ['Dinner is served, come while it is hot!', '开饭啦，趁热过来吃吧！', 'Dinner is served 开饭了'],
    ['Store the leftovers in an airtight container.', '把剩菜放进密封保鲜盒里。', 'leftovers 剩饭菜'],
    ['Soak the pan in warm soapy water.', '把锅放温肥皂水里泡一会儿。', 'soak 浸泡'],
    ['Wipe down the stove after cooking.', '做完饭把灶台擦干净。', 'wipe down 擦拭干净'],
  ],
  'lesson-996-7': [
    ['Do not skip stretching after your workout.', '锻炼完可别跳过拉伸。', 'skip stretching 跳过拉伸'],
    ['Start with a five-minute brisk walk.', '先从五分钟快走开始热身。', 'brisk walk 快步走'],
    ['Keep your back straight during squats.', '做深蹲时背部保持挺直。', 'squats 深蹲'],
    ['Pace yourself and do not burn out early.', '控制好节奏，别一开始就耗尽体力。', 'pace yourself 控制配速'],
    ['I ran five kilometers in the park today.', '我今天在公园跑了五公里。', '一般过去时 ran'],
    ['My legs feel a little sore from yesterday.', '我腿因为昨天锻炼还有点酸。', 'sore 肌肉酸痛的'],
    ['Let us hit the gym after work.', '我们下班一起去健身房吧。', 'hit the gym 去健身房（超地道）'],
    ['Focus on your breathing with every rep.', '每一次重复动作都专注呼吸。', 'rep = repetition 动作次数'],
    ['Take a short break between sets.', '每组之间稍微休息一下。', 'between sets 组间休息'],
    ['Consistency matters more than intensity.', '持之以恒比单次强度更重要。', 'consistency 坚持一贯性'],
    ['I feel much more energetic after exercising.', '运动完我感觉精力充沛多了。', 'energetic 精力充沛的'],
    ['Track your daily steps on your watch.', '在手表上记录你的每日步数。', 'daily steps 每日步数'],
    ['Try yoga to improve your flexibility.', '试试瑜伽来提升身体柔韧度。', 'flexibility 柔韧性'],
    ['Cool down slowly until your heart rate drops.', '慢慢冷身直到心率降下来。', 'heart rate 心率'],
    ['Hydration and sleep help muscles recover.', '补水和睡眠有助于肌肉恢复。', 'recover 恢复'],
  ],
  'lesson-996-8': [
    ['Let us catch a movie this Saturday night.', '我们这周六晚上去看场电影吧。', 'catch a movie 看电影'],
    ['Shall we try that new bakery downtown?', '我们要不要去试试市中心那家新面包店？', 'Shall we 礼貌提议'],
    ['I love reading by the window on rainy days.', '我喜欢下雨天靠在窗边看书。', 'by the window 在窗边'],
    ['Let us take a short road trip out of town.', '我们自驾去郊外短途玩一趟吧。', 'road trip 自驾游'],
    ['How about meeting at the cafe around two?', '两点左右在咖啡馆碰面怎么样？', 'How about + doing 提议'],
    ['I spent the whole afternoon gardening.', '我整个下午都在打理花草。', 'spend time doing 花时间做某事'],
    ['It is nice to unplug from work on Sundays.', '周日彻底放下工作放空真舒服。', 'unplug 远离电子/工作放松'],
    ['Let us invite a few friends over for dinner.', '我们请几个朋友来家里吃晚饭吧。', 'invite sb. over 邀请来家做客'],
    ['This museum has free admission on weekends.', '这家博物馆周末免费入场。', 'free admission 免费入场'],
    ['Let us browse the bookstore for an hour.', '我们去书店逛一个小时吧。', 'browse 随意浏览翻阅'],
    ['Grab your camera, the sunset looks amazing.', '快拿相机，今晚日落太美了。', 'sunset 日落'],
    ['I need a quiet weekend to recharge.', '我需要一个安静的周末给自己充充电。', 'recharge 恢复精力'],
    ['Let us play a board game after lunch.', '午饭后我们玩一局桌游吧。', 'board game 桌游'],
    ['Sunday evenings always fly by so fast.', '周日晚上总是过得飞快。', 'fly by 时间飞逝'],
    ['Ready for a fresh start next week!', '准备好迎接下周的新开始！', 'fresh start 全新开始'],
  ],

  // === 课程2：日常口语精选 (4大课节 -> 共 125+ 句!) ===
  'lesson-select-1': [
    ['No way, you must be kidding me!', '不可能吧，你一定是在逗我！', 'No way 强烈惊讶'],
    ['I could not agree with you more.', '我完全同意你的看法。', '否定词 + 比较级表达最高级'],
    ['Sounds like a solid plan to me.', '听起来是个很靠谱的计划。', 'solid 靠谱扎实的'],
    ['Fair enough, let us do it your way.', '说得有理，就按你的办法来吧。', 'Fair enough 有道理/行吧'],
    ['Better late than never.', '亡羊补牢，为时不晚。', '经典高频谚语'],
    ['That is easier said than done.', '说起来容易做起来难。', '被动结构对比'],
    ['Good point, I had not thought of that.', '好观点，我之前没想到这点。', '过去完成时 had not thought'],
    ['Tell me about it, I totally get it.', '可不是嘛，我太懂这种感受了。', 'Tell me about it 口语表强烈共鸣'],
    ['It is not a big deal at all.', '这根本没什么大不了的。', 'not a big deal 没啥大事'],
    ['Wait a second, let me double check.', '等一下，让我再核实一遍。', 'double check 再次确认'],
    ['Hands down the best coffee in town.', '毫无疑问是全城最好喝的咖啡。', 'hands down 毫无疑问'],
    ['You read my mind!', '你简直说到我心坎里去了！', 'read one\'s mind 读懂心思'],
    ['I am on the fence about this.', '对这件事我还在犹豫观望。', 'on the fence 举棋不定'],
    ['That rings a bell, where did I hear it?', '这听着好耳熟，我在哪听过？', 'ring a bell 听起来耳熟'],
    ['Long story short, we made it in time.', '长话短说，我们及时赶到了。', 'Long story short 长话短说'],
    ['No wonder it took so long.', '难怪花了这么长时间。', 'No wonder 难怪'],
    ['Just say the word and I will be there.', '只要你一句话，我马上到。', 'say the word 开口发话'],
    ['By all means, go right ahead.', '当然可以，请便吧。', 'By all means 尽管/当然'],
    ['Honestly, I could go either way.', '老实说，我两种都可以。', 'either way 哪种都行'],
    ['What a small world!', '世界真小啊！', '偶遇熟人经典感叹'],
    ['So far, so good.', '到目前为止一切顺利。', '简洁高频汇报回应'],
    ['I hear you loud and clear.', '我听得清清楚楚/完全明白你的意思。', 'loud and clear 清晰明确'],
    ['That came out of nowhere.', '这也太突然、毫无征兆了吧。', 'out of nowhere 突然冒出来'],
    ['Give me a second to wrap this up.', '给我一秒钟把手头这点收尾。', 'wrap up 收尾结束'],
    ['Let us play it by ear.', '我们到时候看情况再定吧。', 'play it by ear 见机行事'],
    ['I owe you one!', '我欠你一个人情！', 'owe sb. one 欠人情'],
    ['Do not mention it, happy to help.', '别客气，很乐意帮忙。', '回应感谢的地道表达'],
    ['That is totally beside the point.', '那完全偏题了。', 'beside the point 离题'],
    ['Time flies when you are having fun.', '开心的时候时间过得真快。', '经典口语句'],
    ['Let us keep our fingers crossed.', '咱们一起祈祷好运吧。', 'keep fingers crossed 祈求好运'],
  ],
  'lesson-select-2': [
    ['Long time no see, how is life?', '好久不见，最近生活怎么样？', '朋友重逢经典开场'],
    ['It is so good to finally meet in person.', '终于能在线下见面太好了。', 'in person 亲自/线下'],
    ['Thanks so much for having me over.', '非常感谢邀请我来家里做客。', 'have sb. over 招待来家里'],
    ['What have you been up to lately?', '你最近都在忙些什么呢？', 'be up to 在忙什么'],
    ['You look great, did you get a haircut?', '你看起来气色真棒，刚剪头发了吗？', '自然破冰夸奖'],
    ['Sorry I am late, traffic was crazy.', '抱歉迟到了，路上堵疯了。', '迟到地道解释'],
    ['Please make yourself at home.', '别拘束，就像在自己家一样。', '待客礼貌经典句'],
    ['Can I get you something to drink?', '要不要喝点什么？', '热情招待用语'],
    ['How is your family doing these days?', '你家人最近都好吗？', '关心对方家人'],
    ['Give my best regards to your parents.', '代我向你父母问好。', 'best regards 诚挚问候'],
    ['I should probably get going soon.', '我差不多也该告辞了。', '礼貌准备离开'],
    ['It was really lovely catching up with you.', '今天和你叙旧聊得真开心。', '道别暖心表达'],
    ['Let us not be strangers, call me anytime.', '别太见外，随时给我打电话。', 'don\'t be a stranger 常联系'],
    ['Get home safe and text me later.', '回去路上注意安全，到家发消息。', '贴心道别'],
    ['Nice running into you here!', '真巧在这儿偶遇你！', 'run into sb. 偶遇某人'],
    ['Are you free to grab lunch this Friday?', '这周五有空一起吃个午饭吗？', 'grab lunch 约吃午饭'],
    ['I would love to, count me in!', '太乐意了，算我一个！', '热情接受邀请'],
    ['Do you mind if I join you?', '你介意我一起坐/加入吗？', 'Do you mind if... 礼貌征询'],
    ['Not at all, please take a seat.', '完全不介意，请坐吧。', '回答 Do you mind 用 Not at all'],
    ['Let me introduce you to my friend Alex.', '我把你介绍给我的朋友 Alex。', 'introduce A to B'],
    ['I have heard so much about you.', '久仰大名，常听人提起你。', '初次见面极高情商客套'],
    ['What do you do for a living?', '请问你是做什么工作的？', 'for a living 谋生/职业'],
    ['How did you two meet each other?', '你们俩是怎么认识的？', '社交聊天气氛句'],
    ['Feel free to reach out whenever you need.', '需要随时联系我，千万别客气。', 'reach out 主动联系'],
    ['Looking forward to seeing you again soon.', '期待很快再和你见面。', 'look forward to doing 期待'],
  ],
  'lesson-select-3': [
    ['I am so proud of what you achieved.', '我为你取得的成就感到无比骄傲。', 'be proud of 为……自豪'],
    ['You have a great eye for detail.', '你对细节的眼光真独到。', 'have an eye for 对……有眼光'],
    ['That was such a thoughtful gift!', '这份礼物真是太贴心了！', 'thoughtful 体贴周到的'],
    ['Your English is getting so much better.', '你的英语进步太大了。', 'get better 越来越好'],
    ['I really admire your positive attitude.', '我真的很佩服你积极的心态。', 'admire 钦佩'],
    ['Keep up the amazing work!', '继续保持这么棒的表现！', 'keep up the good work 继续加油'],
    ['I am thrilled to hear your good news!', '听到你的好消息我太激动了！', 'thrilled 极其兴奋的'],
    ['You deserve all the credit for this.', '这件事的功劳完全属于你。', 'deserve the credit 值得赞誉'],
    ['Do not worry, we all make mistakes.', '别担心，谁都会犯错的。', '温柔安慰'],
    ['Take it easy, tomorrow is a brand new day.', '放轻松，明天又是全新的一天。', 'Take it easy 放轻松'],
    ['I am always here if you need to talk.', '如果你想找人聊聊，我随时都在。', '温暖陪伴'],
    ['Chin up, better days are right around the corner.', '振作起来，好日子就在前头。', 'around the corner 即将到来'],
    ['That must have been really frustrating.', '那肯定让你特别郁闷难受。', '共情安慰高频句'],
    ['Thank you for always having my back.', '谢谢你一直默默支持我。', 'have one\'s back 罩着/支持某人'],
    ['I cannot thank you enough for your kindness.', '你的善意我真是感激不尽。', 'cannot...enough 再怎么……也不为过'],
    ['That outfit looks fantastic on you.', '你穿这身衣服太好看了。', 'look great on sb. 穿在某人身上好看'],
    ['What a pleasant surprise!', '真是意外之喜！', 'pleasant surprise 惊喜'],
    ['I am genuinely happy for both of you.', '我发自内心为你们俩感到高兴。', 'genuinely 真诚地'],
    ['You handled that tricky situation like a pro.', '你把那个棘手局面处理得太专业了。', 'like a pro 像专家一样'],
    ['Sending you the best of luck today!', '祝你今天一切顺利好运！', '考前/面试前祝福'],
  ],
  'lesson-select-4': [
    ['Could you possibly spare a few minutes?', '不知你方不方便抽出几分钟？', 'possibly 让请求更委婉客气'],
    ['Would you mind holding the door for me?', '能麻烦帮我扶一下门吗？', 'Would you mind + doing'],
    ['I hate to bother you, but I need advice.', '真不好意思打扰你，但我想请教个建议。', 'I hate to bother you 礼貌开场'],
    ['Could you help me lift this heavy box?', '你能帮我一起搬一下这个重箱子吗？', 'help sb. do sth.'],
    ['Do you happen to know the way to the station?', '请问你碰巧知道去车站怎么走吗？', 'happen to 碰巧'],
    ['Thank you for going out of your way to help.', '谢谢你特意抽空跑一趟帮忙。', 'go out of one\'s way 特意费心'],
    ['I am sorry, my schedule is packed today.', '很抱歉，我今天日程全排满了。', 'packed 排得满满当当'],
    ['Thanks for asking, but I will have to pass.', '谢谢邀请，不过这次我就先不去了。', 'have to pass 委婉谢绝'],
    ['I wish I could, but I already made plans.', '真希望能去，但我已经有别的安排了。', '虚拟语气 I wish I could'],
    ['Let me get back to you on that tomorrow.', '这事我明天再给你答复吧。', 'get back to sb. 回复某人'],
    ['I appreciate the offer, though I am good for now.', '谢谢你的好意，目前我这边没问题。', 'I am good 表示不需要/够了'],
    ['Could we reschedule for sometime next week?', '我们能改约到下周某个时间吗？', 'reschedule 重新安排时间'],
    ['Sorry to put you on the spot like this.', '抱歉让你这么为难。', 'put sb. on the spot 让某人难堪/为难'],
    ['No pressure at all, take your time deciding.', '完全没压力，你慢慢考虑决定。', 'No pressure 别有压力'],
    ['If it is not too much trouble, please check this.', '如果不太麻烦的话，请帮我看看这个。', '客气职场/生活过渡句'],
  ],

  // === 课程3：高频职场办公与会议口语 ===
  'lesson-biz-1': [
    ['Can everyone hear me clearly on the call?', '线上大家都能听清我说话吗？', '远程会议必背第一句'],
    ['You are on mute, please unmute yourself.', '你开了静音，请打开麦克风。', 'on mute 静音中'],
    ['Let us quickly walk through today\'s agenda.', '我们快速过一下今天的会议议程。', 'walk through 逐项梳理'],
    ['Does anyone have questions before we move on?', '继续下一项前大家有问题吗？', 'move on 继续推进'],
    ['Let us stay focused on the key objective.', '我们把注意力集中在核心目标上。', 'key objective 核心目标'],
    ['I would like to build on what Sarah just said.', '我想在 Sarah 刚才说的基础上补充一点。', 'build on 顺势补充'],
    ['Could you clarify that last requirement?', '能再澄清一下刚才最后那个需求吗？', 'clarify 澄清说明'],
    ['Let us take this detailed discussion offline.', '这个细节问题我们私下单独聊吧。', 'take it offline 会后私聊'],
    ['We are running short on time, let us wrap up.', '时间快到了，咱们收个尾吧。', 'run short on time 时间不够'],
    ['Who is taking ownership of this action item?', '这项待办行动项由谁来负责跟进？', 'take ownership 担责推进'],
    ['Let us set a clear deadline for Friday.', '我们把周五定为明确的截止日期。', 'clear deadline 明确死线'],
    ['Could you drop that link in the chat?', '能把那个链接发在聊天框里吗？', 'drop in the chat 发聊天框'],
    ['That is a really constructive suggestion.', '这是一个非常有建设性的建议。', 'constructive 建设性的'],
    ['Let us make sure we are on the same page.', '我们确保一下大家理解是一致的。', 'on the same page 达成共识'],
    ['Thank you all for joining today\'s sync.', '感谢各位参加今天的同步会。', 'sync 进度同步会'],
  ],
  'lesson-biz-2': [
    ['Here is a quick update on our progress.', '这里快速同步一下我们的最新进展。', 'quick update 简短汇报'],
    ['We hit a minor blocker with the API.', '我们在接口这边遇到了一个小阻塞点。', 'blocker 阻塞问题'],
    ['Let us prioritize the high-impact tasks first.', '我们优先处理高价值任务。', 'high-impact 高影响力'],
    ['Can we push the launch back by two days?', '我们能把上线日期往后推两天吗？', 'push back 推迟延期'],
    ['Let us double check the figures before presenting.', '演示汇报前我们再复核一遍数据。', 'figures 报表数据'],
    ['I have attached the latest deck for your review.', '附件里是我最新的演示文稿供你审阅。', 'deck 商业 PPT 文稿'],
    ['Please feel free to leave comments directly.', '欢迎直接在文档里批注留言。', 'leave comments 留言批注'],
    ['I will follow up with the design team today.', '我今天去跟设计团队跟进一下。', 'follow up with 跟进'],
    ['We successfully shipped the new feature on time.', '我们如期成功上线了新功能。', 'ship a feature 发布功能'],
    ['Let us schedule a quick retrospective next week.', '下周我们约个简短的复盘会吧。', 'retrospective 项目复盘'],
    ['Could you give me a rough estimate of the effort?', '能给我一个大概的工作量预估吗？', 'rough estimate 粗略评估'],
    ['Everything is documented in our shared folder.', '所有内容都整理记录在共享文件夹里了。', 'documented 形成文档'],
    ['I really appreciate your flexibility on this.', '非常感谢你在这件事上的灵活配合。', 'flexibility 灵活性'],
    ['Let us touch base again on Wednesday morning.', '我们周三上午再碰一下头。', 'touch base 简短沟通'],
    ['Great teamwork everyone, well done!', '大家团队配合太棒了，干得漂亮！', '团队激励'],
  ],

  // === 课程4：出国旅行必备生存英语 ===
  'lesson-travel-1': [
    ['Here is my passport and flight confirmation.', '这是我的护照和航班确认单。', '值机柜台常用'],
    ['How many bags can I check in for free?', '我可以免费托运几件行李？', 'check in bags 托运行李'],
    ['Is this flight boarding on time today?', '今天这班飞机准点登机吗？', 'board 登机'],
    ['Which gate does my flight depart from?', '我的航班在哪个登机口起飞？', 'depart from 从……出发'],
    ['Could I swap seats with you if possible?', '如果方便的话我能和你换个座位吗？', 'swap seats 换座位'],
    ['I have a connecting flight in two hours.', '我两小时后有一班转机航班。', 'connecting flight 中转航班'],
    ['My suitcase did not arrive on the belt.', '我的行李箱没有出现在行李转盘上。', 'baggage belt 行李转盘'],
    ['I have a hotel reservation under my name.', '我在酒店以我的名字预订了房间。', 'reservation 预订'],
    ['Is breakfast included in the room rate?', '房费里包含早餐吗？', 'room rate 房价'],
    ['Could we request a quiet room on a high floor?', '能给我们安排一间高楼层安静的房间吗？', 'high floor 高楼层'],
    ['Can I store my luggage here after checkout?', '退房后我可以把行李寄存在这里吗？', 'store luggage 寄存行李'],
    ['Could you call a taxi to the airport for me?', '能帮我叫一辆去机场的出租车吗？', '酒店前台高频句'],
    ['My room key card is not working.', '我的房卡刷不开了。', 'key card 房卡'],
    ['Could I get an extra pillow and blanket?', '能给我多拿一个枕头和一条毯子吗？', 'extra 额外的'],
    ['Where is the nearest currency exchange counter?', '最近的货币兑换柜台在哪里？', 'currency exchange 换汇'],
  ],
  'lesson-travel-2': [
    ['A table for two near the window, please.', '请给我们安排一张靠窗两人桌。', '餐厅进门必背'],
    ['Could we see the menu in English, please?', '请问可以给我们看下英文菜单吗？', '餐厅常用'],
    ['I am allergic to peanuts and shellfish.', '我对花生和贝壳类海鲜过敏。', 'be allergic to 对……过敏'],
    ['Could you make this dish less spicy?', '这道菜能做得不那么辣吗？', 'less spicy 少辣'],
    ['Just tap water with no ice, please.', '来杯不加冰的普通水就好。', 'no ice 去冰'],
    ['Everything tastes wonderful, compliments to the chef.', '每道菜都太好吃了，请转达对大厨的赞美。', '地道礼貌夸奖'],
    ['Could we pack the rest to go?', '剩下的能帮我们打包带走吗？', 'to go 打包'],
    ['Can we split the bill separately?', '我们可以分开付账吗？', 'split the bill AA制结账'],
    ['Excuse me, how do I get to the city center?', '打扰一下，去市中心怎么走？', '问路标准句'],
    ['Go straight two blocks and turn left.', '直走两个街区然后左转。', 'block 街区'],
    ['Which subway line goes to the museum?', '哪条地铁线能到博物馆？', '交通问路'],
    ['How much is a single ticket downtown?', '去市中心的单程票多少钱？', 'single ticket 单程票'],
    ['Could you show me where we are on the map?', '能在地图上指给我看我们现在在哪吗？', '超实用救急句'],
    ['Is there a pharmacy open nearby?', '附近有开着的药店吗？', 'pharmacy 药房'],
    ['Thank you so much, you have been very helpful.', '太感谢你了，你帮了大忙！', '问路后致谢'],
  ],

  // === 课程5：雅思托福高频核心句型 ===
  'lesson-ielts-1': [
    ['Education plays a vital role in shaping society.', '教育在塑造社会方面起着至关重要的作用。', 'play a vital role in 起关键作用'],
    ['Remote work offers greater flexibility for employees.', '远程办公为员工提供了更大的灵活性。', '高频职场/社会话题'],
    ['Public transport helps reduce urban air pollution.', '公共交通有助于减少城市空气污染。', 'help do sth. 有助于'],
    ['Digital devices have changed how people communicate.', '数字设备改变了人们的沟通方式。', 'how 引导宾语从句'],
    ['Governments should invest more in renewable energy.', '政府应当在可再生能源上加大投入。', 'renewable energy 可再生能源'],
    ['Cultural exchange broadens our horizons significantly.', '文化交流极大地拓宽了我们的视野。', 'broaden one\'s horizons 拓宽视野'],
    ['Reading regularly enhances critical thinking skills.', '经常阅读能提升批判性思维能力。', '动名词作主语'],
    ['Preventing problems is more effective than fixing them.', '预防问题比事后补救更有效。', '高分对比论证'],
    ['Social media brings both opportunities and challenges.', '社交媒体既带来机遇也带来挑战。', 'both...and 平衡观点'],
    ['Access to clean water is a basic human right.', '获得洁净饮用水是一项基本人权。', 'access to 获得……的途径'],
    ['Early childhood experiences strongly influence adult habits.', '童年早期经历深刻影响成年后的习惯。', '学术精准副词 strongly'],
    ['Urbanization creates economic growth at an environmental cost.', '城市化在带来经济增长的同时也付出了环境代价。', 'at a cost 以……为代价'],
  ],
  'lesson-ielts-2': [
    ['Not only does it save time, but it reduces costs.', '这不仅节省时间，还能降低成本。', 'Not only 置于句首部分倒装'],
    ['There is no doubt that practice builds confidence.', '毫无疑问，练习能够建立自信。', 'There is no doubt that 同位语从句'],
    ['While convenience is valuable, privacy must come first.', '尽管便利很宝贵，但隐私必须放在首位。', 'While 引导让步状语从句'],
    ['Compared with the past, information spreads instantly.', '与过去相比，如今信息瞬间传播。', 'Compared with 过去分词状语'],
    ['The more we collaborate, the faster we innovate.', '我们合作越多，创新就越快。', 'The + 比较级，the + 比较级'],
    ['It is worth noting that quality outweighs quantity.', '值得注意的是，质量胜过数量。', 'It is worth noting that 学术衔接'],
    ['Ultimately, sustainable growth requires long-term vision.', '归根结底，可持续发展需要长远眼光。', 'Ultimately 总结段落高分词'],
    ['Without adequate sleep, productivity drops sharply.', '没有充足睡眠，工作效率会急剧下降。', 'Without 含蓄条件状语'],
    ['A growing number of young adults prioritize mental health.', '越来越多的年轻人将心理健康放在首位。', 'a growing number of 越来越多'],
    ['In conclusion, thoughtful policies benefit every generation.', '总之，深思熟虑的政策惠及每一代人。', 'In conclusion 结尾总结'],
  ],

  // === 课程6：美剧地道连读与口语习语精选 ===
  'lesson-idiom-1': [
    ['You hit the nail right on the head.', '你真是一针见血说中要害了。', 'hit the nail on the head 一针见血'],
    ['Speak of the devil, here he comes!', '说曹操曹操到，他来了！', 'Speak of the devil 经典美剧台词'],
    ['Do not jump to conclusions too quickly.', '别太快妄下结论。', 'jump to conclusions 草率定论'],
    ['It costs an arm and a leg nowadays.', '现在这东西贵得离谱。', 'cost an arm and a leg 极其昂贵'],
    ['Let us cut to the chase right now.', '咱们直接开门见山说重点吧。', 'cut to the chase 直奔主题'],
    ['I am totally on board with that idea.', '我完全赞成并加入那个想法。', 'on board 支持/参与'],
    ['Better safe than sorry, bring a coat.', '小心驶得万年船，带件外套吧。', 'Better safe than sorry 有备无患'],
    ['She went the extra mile for her clients.', '她为客户付出了超乎预期的努力。', 'go the extra mile 精益求精'],
    ['That completely blew my mind.', '那简直彻底颠覆了我的认知。', 'blow one\'s mind 令人震撼'],
    ['Keep an eye on my bag for a minute.', '帮我照看一下包，一分钟就好。', 'keep an eye on 照看留意'],
    ['I will sleep on it and tell you tomorrow.', '我今晚再仔细考虑一下，明天告诉你。', 'sleep on it 留待明晚思考决定'],
    ['Pull yourself together, you can handle this.', '振作起来，你能搞定的。', 'pull oneself together 重新振作'],
    ['It is completely out of my hands now.', '这事现在完全超出我的掌控了。', 'out of one\'s hands 无法控制'],
    ['You are preaching to the choir here.', '你跟我说这个我早就是同道中人了。', 'preach to the choir 劝说本已赞同的人'],
    ['Every cloud has a silver lining.', '黑暗中总有一线光明。', 'silver lining 一线希望'],
  ],
  'lesson-idiom-2': [
    ['Give me a break, that cannot be true.', '饶了我吧，那绝不可能是真的。', 'Give me a break 省省吧/别逗了'],
    ['I am just pulling your leg!', '我只是在跟你开玩笑逗你呢！', 'pull one\'s leg 开玩笑捉弄'],
    ['What is on your mind today?', '你今天在想什么心事呢？', 'on one\'s mind 心里挂念'],
    ['Let us agree to disagree on this topic.', '在这个话题上咱们求同存异吧。', 'agree to disagree 各自保留意见'],
    ['Take it with a grain of salt.', '对这种话半信半疑就好，别全信。', 'with a grain of salt 持保留态度'],
    ['I barely made it by the skin of my teeth.', '我差一点点就赶不上了，惊险过关。', 'by the skin of one\'s teeth 勉强惊险'],
    ['The ball is in your court now.', '现在决定权轮到你手里了。', 'ball is in your court 轮到你表态'],
    ['Let bygones be bygones and move forward.', '过去的就让它过去，咱们向前看。', 'let bygones be bygones 既往不咎'],
    ['He spilled the beans about the surprise party.', '他把惊喜派对的秘密给说漏嘴了。', 'spill the beans 泄密说漏嘴'],
    ['I am swamped with work this entire week.', '我这整整一周忙得不可开交。', 'be swamped with 忙得喘不过气'],
    ['That was a blessing in disguise.', '那真是塞翁失马，焉知非福。', 'blessing in disguise 因祸得福'],
    ['Let us wrap our heads around this problem.', '咱们静下心来好好理清这个问题。', 'wrap one\'s head around 彻底理解'],
    ['No hard feelings, we are still good friends.', '别往心里去，咱们还是好朋友。', 'No hard feelings 别介意不记仇'],
    ['It is high time we took a real vacation.', '我们真该好好休一次假了。', 'It is high time + 过去式 早就该'],
    ['That hits way too close to home.', '这话太扎心、太戳中现实了。', 'hit close to home 戳中痛处'],
  ],
};

export function getBulkSentencesForLesson(lessonId: string): SeedSentence[] {
  const pack = BULK_PACKS[lessonId];
  if (!pack) return [];
  return pack.map(([en, cn, tip], idx) =>
    compileCuratedSentence(`s-bulk-${lessonId}-${idx + 1}`, en, cn, tip)
  );
}
