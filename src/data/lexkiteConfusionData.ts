// Auto-compiled from Lexkite Editorial Team's "Commonly Confused English Words" open dataset
// Source: https://github.com/lexkiteapp/confused-words-dataset (v1.1.0, 2026-10-26)
// License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
// DOI: https://doi.org/10.5281/zenodo.23662626

import type { GrammarConfusionGroup, GrammarMistakeExample, GrammarWordProfile } from './grammarConfusionData';

export interface LexkiteGroupEnrichment {
  posPattern?: string;
  wordProfiles?: GrammarWordProfile[];
  mistakes?: GrammarMistakeExample[];
  memoryTipEn?: string;
  relatedLesson?: string;
}

export const LEXKITE_DATASET_META = {
  name: 'Commonly Confused English Words (Lexkite)',
  version: '1.1.0 (2026-10-26)',
  creator: 'Lexkite Editorial Team',
  license: 'CC BY 4.0',
  githubUrl: 'https://github.com/lexkiteapp/confused-words-dataset',
  sourceUrl: 'https://lexkite.com/en/research/confused-words/',
  doiUrl: 'https://doi.org/10.5281/zenodo.23662626',
  totalOriginalGroups: 82,
  enrichedOverlapCount: 14,
  chapter4NewCount: 68,
} as const;

/** Enrichments from Lexkite for the 14 groups already covered in Chapters 1–3 */
export const LEXKITE_OVERLAP_ENRICHMENTS: Record<string, LexkiteGroupEnrichment> = {
  "do|make": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "make",
        "pos": "v",
        "defEn": "create or produce"
      },
      {
        "word": "do",
        "pos": "v",
        "defEn": "perform an activity or task"
      }
    ],
    "mistakes": [
      {
        "wrong": "I made my homework.",
        "right": "I did my homework.",
        "note": "do homework.",
        "noteCn": "做作业固定用 do homework，不用 make。"
      },
      {
        "wrong": "She did a mistake.",
        "right": "She made a mistake.",
        "note": "make a mistake.",
        "noteCn": "犯错固定用 make a mistake，不用 do。"
      }
    ],
    "memoryTipEn": "make = create (a decision, a mistake, money, progress); do = activities (homework, research, your best)."
  },
  "lay|lie": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "lie",
        "pos": "v",
        "defEn": "be in a flat position"
      },
      {
        "word": "lay",
        "pos": "v",
        "defEn": "put something down"
      }
    ],
    "mistakes": [
      {
        "wrong": "Yesterday I laid on the sofa all afternoon.",
        "right": "Yesterday I lay on the sofa all afternoon.",
        "note": "No object → lie – lay – lain; laid is the past of lay (put down).",
        "noteCn": "「躺下」是不及物动词 lie down，lay 是及物动词「放置/下蛋」。"
      }
    ],
    "memoryTipEn": "Trap: the past of lie is lay. lie (tell a lie) – lied – lied."
  },
  "raise|rise": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "rise",
        "pos": "v",
        "defEn": "go up by itself"
      },
      {
        "word": "raise",
        "pos": "v",
        "defEn": "lift or increase something"
      }
    ],
    "mistakes": [
      {
        "wrong": "The price of petrol has raised a lot.",
        "right": "The price of petrol has risen a lot.",
        "note": "No object → rise – rose – risen.",
        "noteCn": "太阳自己升起（无宾语）用不及物动词 rises；raise 后面必须接宾语。"
      }
    ],
    "memoryTipEn": "Raise always takes an object (raise something); rise never does: prices rise, a shop raises prices."
  },
  "look|see|watch": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "see",
        "pos": "v",
        "defEn": "notice with your eyes"
      },
      {
        "word": "look",
        "pos": "v",
        "defEn": "turn your eyes on purpose"
      },
      {
        "word": "watch",
        "pos": "v",
        "defEn": "look at something for a time"
      }
    ],
    "mistakes": [
      {
        "wrong": "I like seeing football on TV.",
        "right": "I like watching football on TV.",
        "note": "Following something for a time → watch.",
        "noteCn": "看电视/比赛等动态画面用 watch；look at 后面必须带介词 at。"
      }
    ],
    "memoryTipEn": "See just happens; look at is on purpose (often still things); watch is for a while, usually something moving (TV, a match)."
  },
  "beat|win": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "win",
        "pos": "v",
        "defEn": "be first in a game"
      },
      {
        "word": "beat",
        "pos": "v",
        "defEn": "defeat an opponent"
      }
    ],
    "mistakes": [
      {
        "wrong": "We won them.",
        "right": "We beat them.",
        "note": "win a game/prize; beat an opponent.",
        "noteCn": "宾语是对手（人/队伍）时必须用 beat，win 后面接比赛或奖品。"
      }
    ],
    "memoryTipEn": "Win + a game, prize or medal; beat + the opponent."
  },
  "among|between": {
    "posPattern": "prep ↔ prep",
    "wordProfiles": [
      {
        "word": "between",
        "pos": "prep",
        "defEn": "in the middle of two"
      },
      {
        "word": "among",
        "pos": "prep",
        "defEn": "surrounded by a group"
      }
    ],
    "mistakes": [
      {
        "wrong": "The house is among the river and the forest.",
        "right": "The house is between the river and the forest.",
        "note": "Two clear points → between.",
        "noteCn": "两者之间固定用 between，三者及以上才用 among。"
      }
    ],
    "memoryTipEn": "Between = separate, clear items (often two); among = inside a group or crowd."
  },
  "alone|lonely": {
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "alone",
        "pos": "adj",
        "defEn": "without other people"
      },
      {
        "word": "lonely",
        "pos": "adj",
        "defEn": "sad because you are alone"
      }
    ],
    "mistakes": [
      {
        "wrong": "I like living lonely.",
        "right": "I like living alone.",
        "note": "Just 'by yourself' → alone.",
        "noteCn": "「独自居住」只是客观状态，应用 alone；lonely 指内心感到孤独寂寞。"
      }
    ],
    "memoryTipEn": "Alone = without other people (a fact); lonely = sad about it (a feeling). You can be alone without being lonely."
  },
  "interested|interesting": {
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "interested",
        "pos": "adj",
        "defEn": "wanting to know more"
      },
      {
        "word": "interesting",
        "pos": "adj",
        "defEn": "catching your attention"
      }
    ],
    "mistakes": [
      {
        "wrong": "I am interesting in music.",
        "right": "I am interested in music.",
        "note": "How you feel → interested in.",
        "noteCn": "表达「我对……感兴趣」是人的主观感受，应用 interested in。"
      }
    ],
    "memoryTipEn": "-ed = how you feel (interested in); -ing = what makes you feel it (an interesting book).",
    "relatedLesson": "-ed/-ing 形容词与介词 (ing-ed-adjectives-prepositions)"
  },
  "job|work": {
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "job",
        "pos": "n",
        "defEn": "a paid position"
      },
      {
        "word": "work",
        "pos": "n",
        "defEn": "activity; the place you work"
      }
    ],
    "mistakes": [
      {
        "wrong": "I'm looking for a work.",
        "right": "I'm looking for a job. / I'm looking for work.",
        "note": "work is uncountable – no a work.",
        "noteCn": "work 作「工作」解时为不可数名词，不能说 a good work，应改用 a good job。"
      }
    ],
    "memoryTipEn": "Job is countable (a job, two jobs); work is uncountable and general (a lot of work, go to work)."
  },
  "hope|wish": {
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "hope",
        "pos": "v",
        "defEn": "want something possible"
      },
      {
        "word": "wish",
        "pos": "v",
        "defEn": "want something unreal"
      }
    ],
    "mistakes": [
      {
        "wrong": "I wish you will pass the exam.",
        "right": "I hope you pass the exam.",
        "note": "Something possible → hope.",
        "noteCn": "对有可能实现的事表示希望（如明天好天气）用 hope，wish 多用于与事实相反的愿望。"
      }
    ],
    "memoryTipEn": "Hope = something possible (hope + present/future); wish = something unreal (wish + past: I wish I were…).",
    "relatedLesson": "mixed-conditionals-wish (mixed-conditionals-wish)"
  },
  "at the end|in the end": {
    "posPattern": "phrase ↔ phrase",
    "wordProfiles": [
      {
        "word": "at the end",
        "pos": "phrase",
        "defEn": "at the final point of"
      },
      {
        "word": "in the end",
        "pos": "phrase",
        "defEn": "finally, after a long time"
      }
    ],
    "mistakes": [
      {
        "wrong": "In the end of the film, they get married.",
        "right": "At the end of the film, they get married.",
        "note": "Followed by of → at the end of.",
        "noteCn": "表示「电影结尾处」这个具体位置，应用 at the end of the film。"
      }
    ],
    "memoryTipEn": "At the end of sth = the final point of it; in the end = finally, after everything (stands alone)."
  },
  "in time|on time": {
    "posPattern": "phrase ↔ phrase",
    "wordProfiles": [
      {
        "word": "on time",
        "pos": "phrase",
        "defEn": "at the planned time"
      },
      {
        "word": "in time",
        "pos": "phrase",
        "defEn": "early enough"
      }
    ],
    "mistakes": [
      {
        "wrong": "We arrived on time to catch the last bus.",
        "right": "We arrived in time to catch the last bus.",
        "note": "Early enough to do something → in time to.",
        "noteCn": "表示「准点不晚点」应用 on time，in time 指「及时赶上」。"
      }
    ],
    "memoryTipEn": "On time = at the planned time; in time = early enough (in time for sth / to do)."
  },
  "as|like": {
    "posPattern": "prep ↔ prep",
    "wordProfiles": [
      {
        "word": "like",
        "pos": "prep",
        "defEn": "similar to"
      },
      {
        "word": "as",
        "pos": "prep",
        "defEn": "in the role of"
      }
    ],
    "mistakes": [
      {
        "wrong": "She works like a teacher.",
        "right": "She works as a teacher.",
        "note": "A real job or role → as.",
        "noteCn": "表示「作为教师」这个真实身份/职业，必须用 as（like 仅表示「像……一样」）。"
      }
    ],
    "memoryTipEn": "Like = similar to (not really); as = in the role of (really)."
  },
  "may be|maybe": {
    "posPattern": "adv ↔ modal + be",
    "wordProfiles": [
      {
        "word": "maybe",
        "pos": "adv",
        "defEn": "perhaps"
      },
      {
        "word": "may be",
        "pos": "modal + be",
        "defEn": "might be"
      }
    ],
    "mistakes": [
      {
        "wrong": "He maybe late today.",
        "right": "He may be late today.",
        "note": "The sentence needs a verb → may be.",
        "noteCn": "句中缺少谓语动词，必须用分开写的「情态动词 + 动词原形」may be。"
      }
    ],
    "memoryTipEn": "Maybe (one word) = perhaps, usually at the start; may be is a verb – if might be works, write two words."
  }
};

/** 68 brand-new non-duplicate groups from Lexkite for Chapter 4 */
export const CHAPTER_4_LEXKITE_GROUPS: GrammarConfusionGroup[] = [
  {
    "id": "ch4-affect-effect",
    "chapterId": "ch4",
    "orderIndex": 1,
    "contrastWords": [
      "affect",
      "effect"
    ],
    "options": [
      "affect",
      "effect"
    ],
    "mnemonic": "动词「影响」➡️ affect　｜　名词「效果/结果」➡️ effect",
    "memoryTipEn": "Affect = Action (verb), Effect = End result (noun).",
    "posPattern": "n ↔ v",
    "wordProfiles": [
      {
        "word": "affect",
        "pos": "v",
        "defEn": "to change or influence"
      },
      {
        "word": "effect",
        "pos": "n",
        "defEn": "a change caused by something"
      }
    ],
    "mistakes": [
      {
        "wrong": "It has a big affect on me.",
        "right": "It has a big effect on me.",
        "note": "After a/the/big you need the noun effect.",
        "noteCn": "a/the/big 后面需要接名词 effect，而非动词 affect。"
      }
    ],
    "relatedLesson": "词性构词 (word-formation)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近词性",
    "sentences": [
      {
        "id": "ch4-affect-effect-s1",
        "template": "Lack of sleep can ___ your memory.",
        "answer": "affect",
        "fullSentence": "Lack of sleep can affect your memory.",
        "translationCn": "睡眠不足会影响你的记忆力。",
        "contextLabel": "动词影响",
        "explanation": "情态动词 can 后接动词原形，表示「影响、改变」用 affect。"
      },
      {
        "id": "ch4-affect-effect-s2",
        "template": "Music has a calming ___ on babies.",
        "answer": "effect",
        "fullSentence": "Music has a calming effect on babies.",
        "translationCn": "音乐对婴儿有安抚效果。",
        "contextLabel": "名词结果",
        "explanation": "冠词 a + 形容词 calming 后接名词，表示「产生的效果」用 effect。"
      }
    ]
  },
  {
    "id": "ch4-say-tell",
    "chapterId": "ch4",
    "orderIndex": 2,
    "contrastWords": [
      "say",
      "tell"
    ],
    "options": [
      "said",
      "told"
    ],
    "mnemonic": "强调说的内容 ➡️ say　｜　直接接人（sb） ➡️ tell",
    "memoryTipEn": "tell + person; say + words (or say to sb). Fixed: tell a story/the truth/a lie, say sorry.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "say",
        "pos": "v",
        "defEn": "speak words"
      },
      {
        "word": "tell",
        "pos": "v",
        "defEn": "give information to a person"
      }
    ],
    "mistakes": [
      {
        "wrong": "He said me that…",
        "right": "He told me that…",
        "note": "A listener right after the verb → tell.",
        "noteCn": "动词后紧跟听话人（me）时必须用 tell，不能直接用 say me。"
      }
    ],
    "relatedLesson": "间接引语 (reported-speech)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "动词辨析",
    "sentences": [
      {
        "id": "ch4-say-tell-s1",
        "template": "She ___ that she was tired.",
        "answer": "said",
        "fullSentence": "She said that she was tired.",
        "translationCn": "她说她累了。",
        "contextLabel": "接说话内容",
        "explanation": "直接引出所说内容（that 从句）且不直接跟听话人，用 say（过去式 said）。"
      },
      {
        "id": "ch4-say-tell-s2",
        "template": "She ___ me the truth.",
        "answer": "told",
        "fullSentence": "She told me the truth.",
        "translationCn": "她把真相告诉了我。",
        "contextLabel": "直接接听话人",
        "explanation": "动词后直接跟听话对象 me，且搭配 tell the truth，用 tell（过去式 told）。"
      }
    ]
  },
  {
    "id": "ch4-borrow-lend",
    "chapterId": "ch4",
    "orderIndex": 3,
    "contrastWords": [
      "borrow",
      "lend"
    ],
    "options": [
      "borrow",
      "lend"
    ],
    "mnemonic": "借进来（from） ➡️ borrow　｜　借出去（to/sb） ➡️ lend",
    "memoryTipEn": "Borrow brings it to you (borrow from sb); lend sends it away (lend to sb).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "borrow",
        "pos": "v",
        "defEn": "take and use, then return"
      },
      {
        "word": "lend",
        "pos": "v",
        "defEn": "give for a short time"
      }
    ],
    "mistakes": [
      {
        "wrong": "Can you borrow me your pen?",
        "right": "Can you lend me your pen?",
        "note": "You receive → borrow; you give → lend.",
        "noteCn": "借进来用 borrow，借出去给别人用 lend（不能说 borrow me）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "方向动词",
    "sentences": [
      {
        "id": "ch4-borrow-lend-s1",
        "template": "Can I ___ your charger?",
        "answer": "borrow",
        "fullSentence": "Can I borrow your charger?",
        "translationCn": "我能借用一下你的充电器吗？",
        "contextLabel": "主语借入",
        "explanation": "主语 I 是「借进来用」的一方，表示向别人借入用 borrow。"
      },
      {
        "id": "ch4-borrow-lend-s2",
        "template": "Could you ___ me ten dollars?",
        "answer": "lend",
        "fullSentence": "Could you lend me ten dollars?",
        "translationCn": "你能借给我十美元吗？",
        "contextLabel": "主语借出",
        "explanation": "主语 you 是「借给别人」的一方，lend sb sth 表示借出给某人。"
      }
    ]
  },
  {
    "id": "ch4-bring-take",
    "chapterId": "ch4",
    "orderIndex": 4,
    "contrastWords": [
      "bring",
      "take"
    ],
    "options": [
      "bring",
      "take"
    ],
    "mnemonic": "朝说话人方向带来 ➡️ bring　｜　远离说话人带走 ➡️ take",
    "memoryTipEn": "Bring = towards the speaker (here); take = away from the speaker (there).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "bring",
        "pos": "v",
        "defEn": "carry towards the speaker"
      },
      {
        "word": "take",
        "pos": "v",
        "defEn": "carry away from the speaker"
      }
    ],
    "mistakes": [
      {
        "wrong": "I'll bring the kids to school before I go to work.",
        "right": "I'll take the kids to school before I go to work.",
        "note": "Carrying away from where you are → take.",
        "noteCn": "把东西/人从当前地点带去别处（远离说话人）要用 take。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "方向动词",
    "sentences": [
      {
        "id": "ch4-bring-take-s1",
        "template": "Please ___ your laptop when you come here.",
        "answer": "bring",
        "fullSentence": "Please bring your laptop when you come here.",
        "translationCn": "你来这里的时候请带上你的笔记本电脑。",
        "contextLabel": "带来这里",
        "explanation": "句中有 come here，动作方向朝说话人所在位置，用 bring。"
      },
      {
        "id": "ch4-bring-take-s2",
        "template": "Don't forget to ___ an umbrella when you go out.",
        "answer": "take",
        "fullSentence": "Don't forget to take an umbrella when you go out.",
        "translationCn": "出门时别忘了带把伞。",
        "contextLabel": "带出去",
        "explanation": "句中有 go out，动作方向远离当前所在位置，用 take。"
      }
    ]
  },
  {
    "id": "ch4-hear-listen",
    "chapterId": "ch4",
    "orderIndex": 5,
    "contrastWords": [
      "hear",
      "listen"
    ],
    "options": [
      "hear",
      "Listen"
    ],
    "mnemonic": "无意听见结果 ➡️ hear　｜　有意识倾听（+ to） ➡️ listen",
    "memoryTipEn": "Hear just happens; listen is on purpose. With an object it is always listen to.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "hear",
        "pos": "v",
        "defEn": "notice a sound"
      },
      {
        "word": "listen",
        "pos": "v",
        "defEn": "pay attention to a sound"
      }
    ],
    "mistakes": [
      {
        "wrong": "I listen music every day.",
        "right": "I listen to music every day.",
        "note": "With an object → listen to.",
        "noteCn": "listen 是不及物动词，接宾语时必须加介词 to（listen to music）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "感官动词",
    "sentences": [
      {
        "id": "ch4-hear-listen-s1",
        "template": "Can you ___ that noise?",
        "answer": "hear",
        "fullSentence": "Can you hear that noise?",
        "translationCn": "你能听到那个声音吗？",
        "contextLabel": "听见结果",
        "explanation": "强调耳朵自然接收到声音的结果，直接接宾语 that noise，用 hear。"
      },
      {
        "id": "ch4-hear-listen-s2",
        "template": "___ to me carefully.",
        "answer": "Listen",
        "fullSentence": "Listen to me carefully.",
        "translationCn": "仔细听我说。",
        "contextLabel": "专注倾听",
        "explanation": "强调有意识地集中注意力去听，且后接介词 to，用 listen。"
      }
    ]
  },
  {
    "id": "ch4-speak-talk",
    "chapterId": "ch4",
    "orderIndex": 6,
    "contrastWords": [
      "speak",
      "talk"
    ],
    "options": [
      "speak",
      "talked"
    ],
    "mnemonic": "说某门语言/正式发言 ➡️ speak　｜　日常交谈（talk about/to） ➡️ talk",
    "memoryTipEn": "Speak + a language (speak English) or formal speech; talk = have a conversation (talk to/with sb, about sth).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "speak",
        "pos": "v",
        "defEn": "use a language; talk formally"
      },
      {
        "word": "talk",
        "pos": "v",
        "defEn": "have a conversation"
      }
    ],
    "mistakes": [
      {
        "wrong": "She can talk three languages.",
        "right": "She can speak three languages.",
        "note": "Languages → speak.",
        "noteCn": "表示「说某种语言」固定用 speak，不用 talk。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "交流动词",
    "sentences": [
      {
        "id": "ch4-speak-talk-s1",
        "template": "Do you ___ Japanese?",
        "answer": "speak",
        "fullSentence": "Do you speak Japanese?",
        "translationCn": "你会说日语吗？",
        "contextLabel": "说某种语言",
        "explanation": "表示会讲某种语言（Japanese）必须用 speak。"
      },
      {
        "id": "ch4-speak-talk-s2",
        "template": "We ___ about our plans for hours.",
        "answer": "talked",
        "fullSentence": "We talked about our plans for hours.",
        "translationCn": "我们就计划聊了好几个小时。",
        "contextLabel": "双向交谈",
        "explanation": "表示围绕某话题聊天交流（talk about），用 talk（过去式 talked）。"
      }
    ]
  },
  {
    "id": "ch4-learn-study",
    "chapterId": "ch4",
    "orderIndex": 7,
    "contrastWords": [
      "learn",
      "study"
    ],
    "options": [
      "learnt",
      "studying"
    ],
    "mnemonic": "学会结果/技能（learn to do） ➡️ learn　｜　钻研过程/专业 ➡️ study",
    "memoryTipEn": "Study is the effort (study for an exam); learn is the result – now you know it (learn to swim).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "learn",
        "pos": "v",
        "defEn": "gain knowledge or a skill"
      },
      {
        "word": "study",
        "pos": "v",
        "defEn": "spend time learning a subject"
      }
    ],
    "mistakes": [
      {
        "wrong": "I studied to ride a bike when I was six.",
        "right": "I learned to ride a bike when I was six.",
        "note": "Gaining a skill → learn to + verb.",
        "noteCn": "掌握某项技能（骑车、游泳）强调结果，用 learn to + 动词原形。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "学习动词",
    "sentences": [
      {
        "id": "ch4-learn-study-s1",
        "template": "I ___ to swim last summer.",
        "answer": "learnt",
        "fullSentence": "I learnt to swim last summer.",
        "translationCn": "我去年夏天学会了游泳。",
        "contextLabel": "掌握技能",
        "explanation": "强调掌握某项技能的结果，固定搭配 learn to do（过去式 learnt）。"
      },
      {
        "id": "ch4-learn-study-s2",
        "template": "She is ___ medicine at university.",
        "answer": "studying",
        "fullSentence": "She is studying medicine at university.",
        "translationCn": "她正在大学攻读医学。",
        "contextLabel": "攻读学科",
        "explanation": "强调投入时间攻读某门学科/专业（medicine），用 study（studying）。"
      }
    ]
  },
  {
    "id": "ch4-remember-remind",
    "chapterId": "ch4",
    "orderIndex": 8,
    "contrastWords": [
      "remember",
      "remind"
    ],
    "options": [
      "remember",
      "remind"
    ],
    "mnemonic": "自己记得 ➡️ remember　｜　提醒别人（remind sb） ➡️ remind",
    "memoryTipEn": "Remind needs another person: remind sb to do / of sth; remember happens in your own head.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "remember",
        "pos": "v",
        "defEn": "keep in your memory"
      },
      {
        "word": "remind",
        "pos": "v",
        "defEn": "make someone remember"
      }
    ],
    "mistakes": [
      {
        "wrong": "Remember me to call her.",
        "right": "Remind me to call her.",
        "note": "Make someone remember → remind sb.",
        "noteCn": "「提醒某人做某事」必须用 remind sb to do，不能用 remember sb to do。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "动词辨析",
    "sentences": [
      {
        "id": "ch4-remember-remind-s1",
        "template": "I can't ___ his name.",
        "answer": "remember",
        "fullSentence": "I can't remember his name.",
        "translationCn": "我记不起他的名字了。",
        "contextLabel": "自己回忆",
        "explanation": "主语自己去记/回忆，直接接事物 his name，用 remember。"
      },
      {
        "id": "ch4-remember-remind-s2",
        "template": "Please ___ me to call Mum.",
        "answer": "remind",
        "fullSentence": "Please remind me to call Mum.",
        "translationCn": "请提醒我给妈妈打电话。",
        "contextLabel": "提醒他人",
        "explanation": "让别人记起某事，结构 remind sb to do sth，用 remind。"
      }
    ]
  },
  {
    "id": "ch4-rob-steal",
    "chapterId": "ch4",
    "orderIndex": 9,
    "contrastWords": [
      "rob",
      "steal"
    ],
    "options": [
      "robbed",
      "stole"
    ],
    "mnemonic": "抢劫人或地点（rob sb/place） ➡️ rob　｜　偷走具体财物（steal sth） ➡️ steal",
    "memoryTipEn": "You rob a person or place (rob a bank); you steal a thing (steal a bike from sb).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "rob",
        "pos": "v",
        "defEn": "take from a person or place"
      },
      {
        "word": "steal",
        "pos": "v",
        "defEn": "take a thing illegally"
      }
    ],
    "mistakes": [
      {
        "wrong": "Someone robbed my phone on the bus.",
        "right": "Someone stole my phone on the bus.",
        "note": "The object is a thing → steal.",
        "noteCn": "宾语是具体物品（phone）时必须用 steal，rob 后面只能接人或地点。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "动词宾语",
    "sentences": [
      {
        "id": "ch4-rob-steal-s1",
        "template": "Two men ___ the bank.",
        "answer": "robbed",
        "fullSentence": "Two men robbed the bank.",
        "translationCn": "两名男子抢劫了这家银行。",
        "contextLabel": "宾语是地点",
        "explanation": "宾语是地点 the bank，抢劫某人或场所用 rob（过去式 robbed）。"
      },
      {
        "id": "ch4-rob-steal-s2",
        "template": "Someone ___ my bike.",
        "answer": "stole",
        "fullSentence": "Someone stole my bike.",
        "translationCn": "有人偷了我的自行车。",
        "contextLabel": "宾语是财物",
        "explanation": "宾语是被盗的具体物品 my bike，偷窃财物用 steal（过去式 stole）。"
      }
    ]
  },
  {
    "id": "ch4-fun-funny",
    "chapterId": "ch4",
    "orderIndex": 10,
    "contrastWords": [
      "fun",
      "funny"
    ],
    "options": [
      "fun",
      "funny"
    ],
    "mnemonic": "好玩/令人愉快的 ➡️ fun　｜　滑稽/让人发笑的 ➡️ funny",
    "memoryTipEn": "Fun = enjoyable (a fun day); funny = makes you laugh (a funny joke).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "fun",
        "pos": "adj",
        "defEn": "enjoyable"
      },
      {
        "word": "funny",
        "pos": "adj",
        "defEn": "making you laugh"
      }
    ],
    "mistakes": [
      {
        "wrong": "The trip was funny – we enjoyed every minute.",
        "right": "The trip was fun – we enjoyed every minute.",
        "note": "Enjoyable, not laugh-out-loud → fun.",
        "noteCn": "旅行令人愉快享受要用 fun，funny 指「滑稽好笑的」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形容词辨析",
    "sentences": [
      {
        "id": "ch4-fun-funny-s1",
        "template": "The party was really ___.",
        "answer": "fun",
        "fullSentence": "The party was really fun.",
        "translationCn": "这场派对真的很好玩。",
        "contextLabel": "愉快好玩",
        "explanation": "描述活动令人开心享受（enjoyable），用 fun。"
      },
      {
        "id": "ch4-fun-funny-s2",
        "template": "He told a ___ joke.",
        "answer": "funny",
        "fullSentence": "He told a funny joke.",
        "translationCn": "他讲了一个很搞笑的笑话。",
        "contextLabel": "搞笑发笑",
        "explanation": "描述让人忍不住发笑（makes you laugh），用 funny。"
      }
    ]
  },
  {
    "id": "ch4-economic-economical",
    "chapterId": "ch4",
    "orderIndex": 11,
    "contrastWords": [
      "economic",
      "economical"
    ],
    "options": [
      "economic",
      "economical"
    ],
    "mnemonic": "与「经济」相关的 ➡️ economic　｜　省钱/节俭高效的 ➡️ economical",
    "memoryTipEn": "Economic = about the economy (economic growth); economical = saves money (an economical car).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "economic",
        "pos": "adj",
        "defEn": "related to the economy"
      },
      {
        "word": "economical",
        "pos": "adj",
        "defEn": "not wasting money or fuel"
      }
    ],
    "mistakes": [
      {
        "wrong": "This heater is very economic to run.",
        "right": "This heater is very economical to run.",
        "note": "Saves money or fuel → economical.",
        "noteCn": "表示「省电/省钱/划算」应用 economical，economic 仅指「经济学的、经济上的」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-economic-economical-s1",
        "template": "The country faces serious ___ problems.",
        "answer": "economic",
        "fullSentence": "The country faces serious economic problems.",
        "translationCn": "这个国家正面临严峻的经济问题。",
        "contextLabel": "经济领域",
        "explanation": "表示与宏观经济相关的（economic problems），用 economic。"
      },
      {
        "id": "ch4-economic-economical-s2",
        "template": "This car is very ___ to run.",
        "answer": "economical",
        "fullSentence": "This car is very economical to run.",
        "translationCn": "这辆车开起来非常省油省钱。",
        "contextLabel": "节俭实惠",
        "explanation": "表示不浪费钱或燃料、经济实惠的，用 economical。"
      }
    ]
  },
  {
    "id": "ch4-historic-historical",
    "chapterId": "ch4",
    "orderIndex": 12,
    "contrastWords": [
      "historic",
      "historical"
    ],
    "options": [
      "historic",
      "historical"
    ],
    "mnemonic": "具有历史意义的（里程碑） ➡️ historic　｜　与历史/过去有关的 ➡️ historical",
    "memoryTipEn": "Historic = important in history (a historic day); historical = about the past (historical records).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "historic",
        "pos": "adj",
        "defEn": "important in history"
      },
      {
        "word": "historical",
        "pos": "adj",
        "defEn": "related to the past"
      }
    ],
    "mistakes": [
      {
        "wrong": "I enjoy historic films about ancient China.",
        "right": "I enjoy historical films about ancient China.",
        "note": "Set in the past (films, novels) → historical.",
        "noteCn": "以古代/过去为背景的电影或小说属于历史题材，应用 historical。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-historic-historical-s1",
        "template": "It was a ___ victory.",
        "answer": "historic",
        "fullSentence": "It was a historic victory.",
        "translationCn": "这是一场载入史册的历史性胜利。",
        "contextLabel": "历史里程碑",
        "explanation": "强调在历史上具有重要意义、值得铭记的事件，用 historic。"
      },
      {
        "id": "ch4-historic-historical-s2",
        "template": "She writes ___ novels.",
        "answer": "historical",
        "fullSentence": "She writes historical novels.",
        "translationCn": "她写历史题材的小说。",
        "contextLabel": "历史题材",
        "explanation": "泛指以过去历史为背景或与历史相关的（小说、电影、史料），用 historical。"
      }
    ]
  },
  {
    "id": "ch4-classic-classical",
    "chapterId": "ch4",
    "orderIndex": 13,
    "contrastWords": [
      "classic",
      "classical"
    ],
    "options": [
      "classic",
      "classical"
    ],
    "mnemonic": "经典代表作/典型的 ➡️ classic　｜　古典的/古希腊罗马的 ➡️ classical",
    "memoryTipEn": "Classical = the classical tradition or ancient Greece/Rome (classical music); classic = a top, typical example (a classic film, a classic mistake).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "classic",
        "pos": "adj",
        "defEn": "of high quality, typical"
      },
      {
        "word": "classical",
        "pos": "adj",
        "defEn": "traditional; of ancient Greece/Rome"
      }
    ],
    "mistakes": [
      {
        "wrong": "She plays classic music on the piano.",
        "right": "She plays classical music on the piano.",
        "note": "Music like Mozart's → classical music.",
        "noteCn": "莫扎特、贝多芬这类古典音乐固定说 classical music。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-classic-classical-s1",
        "template": "Casablanca is a ___ film.",
        "answer": "classic",
        "fullSentence": "Casablanca is a classic film.",
        "translationCn": "《卡萨布兰卡》是一部经典电影。",
        "contextLabel": "公认经典",
        "explanation": "表示公认一流、经久不衰的典范之作（a classic film），用 classic。"
      },
      {
        "id": "ch4-classic-classical-s2",
        "template": "I listen to ___ music.",
        "answer": "classical",
        "fullSentence": "I listen to classical music.",
        "translationCn": "我喜欢听古典音乐。",
        "contextLabel": "古典传统",
        "explanation": "指古典主义传统或古希腊罗马风格（如古典音乐、古典建筑），用 classical。"
      }
    ]
  },
  {
    "id": "ch4-sensible-sensitive",
    "chapterId": "ch4",
    "orderIndex": 14,
    "contrastWords": [
      "sensible",
      "sensitive"
    ],
    "options": [
      "sensible",
      "sensitive"
    ],
    "mnemonic": "明智理智的（有判断力） ➡️ sensible　｜　敏感/易受影响的 ➡️ sensitive",
    "memoryTipEn": "Sensible = showing good sense (not 'sensitive'); sensitive = easily hurt or affected.",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "sensible",
        "pos": "adj",
        "defEn": "showing good judgement"
      },
      {
        "word": "sensitive",
        "pos": "adj",
        "defEn": "easily upset or affected"
      }
    ],
    "mistakes": [
      {
        "wrong": "My skin is very sensible to the sun.",
        "right": "My skin is very sensitive to the sun.",
        "note": "Easily affected → sensitive to.",
        "noteCn": "皮肤对阳光敏感、易受刺激要用 sensitive to，sensible 是「明智的」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-sensible-sensitive-s1",
        "template": "That's a ___ decision.",
        "answer": "sensible",
        "fullSentence": "That's a sensible decision.",
        "translationCn": "这是一个明智的决定。",
        "contextLabel": "理智判断",
        "explanation": "表示合情合理、有良好判断力的（good judgement），用 sensible。"
      },
      {
        "id": "ch4-sensible-sensitive-s2",
        "template": "She is very ___ to criticism.",
        "answer": "sensitive",
        "fullSentence": "She is very sensitive to criticism.",
        "translationCn": "她对批评非常敏感。",
        "contextLabel": "敏感易受触动",
        "explanation": "表示容易受伤、情绪或生理上易受外界刺激的，搭配 sensitive to，用 sensitive。"
      }
    ]
  },
  {
    "id": "ch4-especially-specially",
    "chapterId": "ch4",
    "orderIndex": 15,
    "contrastWords": [
      "especially",
      "specially"
    ],
    "options": [
      "especially",
      "specially"
    ],
    "mnemonic": "尤其是/特别（above all） ➡️ especially　｜　专门为了某目的 ➡️ specially",
    "memoryTipEn": "Especially = above all; specially = for one purpose (made specially for you).",
    "posPattern": "adv ↔ adv",
    "wordProfiles": [
      {
        "word": "especially",
        "pos": "adv",
        "defEn": "above all; particularly"
      },
      {
        "word": "specially",
        "pos": "adv",
        "defEn": "for a particular purpose"
      }
    ],
    "mistakes": [
      {
        "wrong": "I like sports, specially football.",
        "right": "I like sports, especially football.",
        "note": "'Above all' → especially.",
        "noteCn": "表示「尤其是、特别是」应用 especially，specially 强调「专门地」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "副词辨析",
    "sentences": [
      {
        "id": "ch4-especially-specially-s1",
        "template": "I love fruit, ___ mangoes.",
        "answer": "especially",
        "fullSentence": "I love fruit, especially mangoes.",
        "translationCn": "我爱吃水果，尤其是芒果。",
        "contextLabel": "尤其特别",
        "explanation": "在同类事物中突出强调某一项（above all），用 especially。"
      },
      {
        "id": "ch4-especially-specially-s2",
        "template": "This cake was made ___ for you.",
        "answer": "specially",
        "fullSentence": "This cake was made specially for you.",
        "translationCn": "这个蛋糕是专门为你做的。",
        "contextLabel": "专门定制",
        "explanation": "强调为了特定目的或特定人而专门制作（made specially for），用 specially。"
      }
    ]
  },
  {
    "id": "ch4-beside-besides",
    "chapterId": "ch4",
    "orderIndex": 16,
    "contrastWords": [
      "beside",
      "besides"
    ],
    "options": [
      "beside",
      "Besides"
    ],
    "mnemonic": "在……旁边（位置） ➡️ beside　｜　除……之外还有/此外（多一个 s） ➡️ besides",
    "memoryTipEn": "Beside = next to; add an s for 'in addition' → besides.",
    "posPattern": "prep ↔ prep",
    "wordProfiles": [
      {
        "word": "beside",
        "pos": "prep",
        "defEn": "next to"
      },
      {
        "word": "besides",
        "pos": "prep",
        "defEn": "in addition (to)"
      }
    ],
    "mistakes": [
      {
        "wrong": "Beside, the hotel is close to the beach.",
        "right": "Besides, the hotel is close to the beach.",
        "note": "'In addition' at the start of a sentence → Besides.",
        "noteCn": "放在句首表「此外、而且」必须用带 s 的 Besides。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近介词",
    "sentences": [
      {
        "id": "ch4-beside-besides-s1",
        "template": "Come and sit ___ me.",
        "answer": "beside",
        "fullSentence": "Come and sit beside me.",
        "translationCn": "过来坐我旁边吧。",
        "contextLabel": "空间位置",
        "explanation": "表示物理位置「在……旁边」（next to），用 beside。"
      },
      {
        "id": "ch4-beside-besides-s2",
        "template": "___ English, she speaks French.",
        "answer": "Besides",
        "fullSentence": "Besides English, she speaks French.",
        "translationCn": "除了英语，她还会说法语。",
        "contextLabel": "补充累加",
        "explanation": "表示「除此之外还有」（in addition to），多加一个 s 用 besides。"
      }
    ]
  },
  {
    "id": "ch4-since-for",
    "chapterId": "ch4",
    "orderIndex": 17,
    "contrastWords": [
      "for",
      "since"
    ],
    "options": [
      "for",
      "since"
    ],
    "mnemonic": "持续一段时间（how long） ➡️ for　｜　自某个时间起点 ➡️ since",
    "memoryTipEn": "For + a period (for three years); since + a starting point (since 2015, since Monday).",
    "posPattern": "prep ↔ prep",
    "wordProfiles": [
      {
        "word": "for",
        "pos": "prep",
        "defEn": "over a period of"
      },
      {
        "word": "since",
        "pos": "prep",
        "defEn": "from a point in time"
      }
    ],
    "mistakes": [
      {
        "wrong": "I have studied English since 5 years.",
        "right": "I have studied English for 5 years.",
        "note": "A period → for.",
        "noteCn": "5 years 是时间段，完成时态里接时间段必须用 for，不能用 since。"
      }
    ],
    "relatedLesson": "现在完成时 (present-perfect)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "完成时介词",
    "sentences": [
      {
        "id": "ch4-since-for-s1",
        "template": "I've lived here ___ ten years.",
        "answer": "for",
        "fullSentence": "I've lived here for ten years.",
        "translationCn": "我在这里住了十年了。",
        "contextLabel": "时间长度",
        "explanation": "ten years 是一段持续的时间长度，用 for。"
      },
      {
        "id": "ch4-since-for-s2",
        "template": "I've lived here ___ 2015.",
        "answer": "since",
        "fullSentence": "I've lived here since 2015.",
        "translationCn": "我从 2015 年起就住在这里。",
        "contextLabel": "时间起点",
        "explanation": "2015 是一个具体的起始时间点，用 since。"
      }
    ]
  },
  {
    "id": "ch4-during-for",
    "chapterId": "ch4",
    "orderIndex": 18,
    "contrastWords": [
      "during",
      "for"
    ],
    "options": [
      "during",
      "for"
    ],
    "mnemonic": "在某事件/期间内（+ 名词） ➡️ during　｜　持续多长时间（+ 时长） ➡️ for",
    "memoryTipEn": "During + an event or period (when?); for + a length of time (how long?).",
    "posPattern": "prep ↔ prep",
    "wordProfiles": [
      {
        "word": "during",
        "pos": "prep",
        "defEn": "at some time in"
      },
      {
        "word": "for",
        "pos": "prep",
        "defEn": "how long"
      }
    ],
    "mistakes": [
      {
        "wrong": "I stayed in Da Nang during three days.",
        "right": "I stayed in Da Nang for three days.",
        "note": "How long → for.",
        "noteCn": "three days 是具体持续时长（how long），必须用 for，不用 during。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "时间介词",
    "sentences": [
      {
        "id": "ch4-during-for-s1",
        "template": "I fell asleep ___ the film.",
        "answer": "during",
        "fullSentence": "I fell asleep during the film.",
        "translationCn": "我看电影期间睡着了。",
        "contextLabel": "某活动期间",
        "explanation": "后接表示事件或时段的名词 the film，说明「什么时候发生的」，用 during。"
      },
      {
        "id": "ch4-during-for-s2",
        "template": "I slept ___ two hours.",
        "answer": "for",
        "fullSentence": "I slept for two hours.",
        "translationCn": "我睡了两个小时。",
        "contextLabel": "持续时长",
        "explanation": "后接具体时长 two hours，说明「持续了多久」，用 for。"
      }
    ]
  },
  {
    "id": "ch4-ago-before",
    "chapterId": "ch4",
    "orderIndex": 19,
    "contrastWords": [
      "ago",
      "before"
    ],
    "options": [
      "ago",
      "before"
    ],
    "mnemonic": "从「现在」往回推（+ 一般过去时） ➡️ ago　｜　从「过去某刻」往回推 ➡️ before",
    "memoryTipEn": "Ago counts back from now, with the past simple (two days ago); before counts back from another past time (two days before the trip).",
    "posPattern": "adv ↔ adv",
    "wordProfiles": [
      {
        "word": "ago",
        "pos": "adv",
        "defEn": "before now"
      },
      {
        "word": "before",
        "pos": "adv",
        "defEn": "earlier than; at any time in the past"
      }
    ],
    "mistakes": [
      {
        "wrong": "I met him three years before, at university.",
        "right": "I met him three years ago, at university.",
        "note": "Counting back from now → ago.",
        "noteCn": "以「现在」为起点往前数时间（三年前）要用 ago，不能用 before。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "时间副词",
    "sentences": [
      {
        "id": "ch4-ago-before-s1",
        "template": "We met three years ___.",
        "answer": "ago",
        "fullSentence": "We met three years ago.",
        "translationCn": "我们三年前认识的。",
        "contextLabel": "距今往回推",
        "explanation": "以现在为基准往前推三年，且句子是一般过去时，用 ago。"
      },
      {
        "id": "ch4-ago-before-s2",
        "template": "I had met her two years ___ the wedding.",
        "answer": "before",
        "fullSentence": "I had met her two years before the wedding.",
        "translationCn": "我在婚礼前两年就见过她了。",
        "contextLabel": "距过去某刻",
        "explanation": "以过去的「婚礼」为基准往前推两年，搭配过去完成时，用 before。"
      }
    ]
  },
  {
    "id": "ch4-already-yet",
    "chapterId": "ch4",
    "orderIndex": 20,
    "contrastWords": [
      "already",
      "yet"
    ],
    "options": [
      "already",
      "yet"
    ],
    "mnemonic": "肯定句表「已经」（句中） ➡️ already　｜　否定/疑问句表「还/尚未」（句末） ➡️ yet",
    "memoryTipEn": "Already = sooner than expected, in positive sentences, mid-sentence; yet = in negatives and questions, usually at the end.",
    "posPattern": "adv ↔ adv",
    "wordProfiles": [
      {
        "word": "already",
        "pos": "adv",
        "defEn": "before now"
      },
      {
        "word": "yet",
        "pos": "adv",
        "defEn": "until now"
      }
    ],
    "mistakes": [
      {
        "wrong": "I haven't already finished.",
        "right": "I haven't finished yet.",
        "note": "Negative → yet at the end.",
        "noteCn": "否定句表示「尚未完成」应用 yet 并置于句末，不用 already。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "完成时副词",
    "sentences": [
      {
        "id": "ch4-already-yet-s1",
        "template": "I've ___ finished.",
        "answer": "already",
        "fullSentence": "I've already finished.",
        "translationCn": "我已经完成了。",
        "contextLabel": "肯定句已做",
        "explanation": "肯定句中表示比预期更早完成，位于助动词与过去分词之间，用 already。"
      },
      {
        "id": "ch4-already-yet-s2",
        "template": "I haven't finished ___.",
        "answer": "yet",
        "fullSentence": "I haven't finished yet.",
        "translationCn": "我还没完成呢。",
        "contextLabel": "否定句未做",
        "explanation": "否定句末尾表示「到目前为止还没」，用 yet。"
      }
    ]
  },
  {
    "id": "ch4-still-yet",
    "chapterId": "ch4",
    "orderIndex": 21,
    "contrastWords": [
      "still",
      "yet"
    ],
    "options": [
      "still",
      "yet"
    ],
    "mnemonic": "动作仍在持续（实义动词前） ➡️ still　｜　否定句中尚未发生（句末） ➡️ yet",
    "memoryTipEn": "Still = something continues (before the main verb); yet in negatives = it hasn't happened (at the end).",
    "posPattern": "adv ↔ adv",
    "wordProfiles": [
      {
        "word": "still",
        "pos": "adv",
        "defEn": "continuing"
      },
      {
        "word": "yet",
        "pos": "adv",
        "defEn": "until now (negative)"
      }
    ],
    "mistakes": [
      {
        "wrong": "It's yet raining.",
        "right": "It's still raining.",
        "note": "Something continuing → still.",
        "noteCn": "表示状态仍在持续要用 still，不能用 yet 放在肯定句中间。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "副词辨析",
    "sentences": [
      {
        "id": "ch4-still-yet-s1",
        "template": "It's ___ raining.",
        "answer": "still",
        "fullSentence": "It's still raining.",
        "translationCn": "雨还在下着。",
        "contextLabel": "持续进行",
        "explanation": "表示某种状态依然在持续，放在 be 动词之后、实义动词之前，用 still。"
      },
      {
        "id": "ch4-still-yet-s2",
        "template": "It hasn't stopped ___.",
        "answer": "yet",
        "fullSentence": "It hasn't stopped yet.",
        "translationCn": "雨还没有停。",
        "contextLabel": "否定未发生",
        "explanation": "否定句末尾表示「到现在还没停」，用 yet。"
      }
    ]
  },
  {
    "id": "ch4-each-every",
    "chapterId": "ch4",
    "orderIndex": 22,
    "contrastWords": [
      "every",
      "each"
    ],
    "options": [
      "Every",
      "each"
    ],
    "mnemonic": "整体全部（三者及以上） ➡️ every　｜　逐个分别（两者可用） ➡️ each",
    "memoryTipEn": "Each = one by one, separately (works for two); every = all as a group (three or more). Both take a singular noun.",
    "posPattern": "det ↔ det",
    "wordProfiles": [
      {
        "word": "every",
        "pos": "det",
        "defEn": "all members of a group"
      },
      {
        "word": "each",
        "pos": "det",
        "defEn": "every one, separately"
      }
    ],
    "mistakes": [
      {
        "wrong": "She wore a ring on every hand.",
        "right": "She wore a ring on each hand.",
        "note": "Only two → each.",
        "noteCn": "只有两只手（二者中的每一个）必须用 each，every 仅用于三者及以上。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "限定词辨析",
    "sentences": [
      {
        "id": "ch4-each-every-s1",
        "template": "___ student in the school wears a uniform.",
        "answer": "Every",
        "fullSentence": "Every student in the school wears a uniform.",
        "translationCn": "学校里的每个学生都穿校服。",
        "contextLabel": "群体整体",
        "explanation": "强调全校学生整体无一例外（三者及以上），用 Every。"
      },
      {
        "id": "ch4-each-every-s2",
        "template": "She had a bag in ___ hand.",
        "answer": "each",
        "fullSentence": "She had a bag in each hand.",
        "translationCn": "她两只手各提着一个包。",
        "contextLabel": "两者逐一",
        "explanation": "人只有两只手，强调两者中的「每一只」，必须用 each。"
      }
    ]
  },
  {
    "id": "ch4-few-a-few",
    "chapterId": "ch4",
    "orderIndex": 23,
    "contrastWords": [
      "a few",
      "few"
    ],
    "options": [
      "a few",
      "Few"
    ],
    "mnemonic": "有几个（肯定够用） ➡️ a few　｜　几乎没有（否定稀少） ➡️ few",
    "memoryTipEn": "A few = some, enough (positive); few = almost none (negative). Both + plural countable nouns.",
    "posPattern": "det ↔ det",
    "wordProfiles": [
      {
        "word": "a few",
        "pos": "det",
        "defEn": "some, a small number"
      },
      {
        "word": "few",
        "pos": "det",
        "defEn": "not many"
      }
    ],
    "mistakes": [
      {
        "wrong": "Don't worry, I have few friends here who can help.",
        "right": "Don't worry, I have a few friends here who can help.",
        "note": "Positive 'some' → a few.",
        "noteCn": "表达积极含义「还有几个朋友能帮忙」必须用 a few，少了 a 就变成「几乎没朋友」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "数量限定词",
    "sentences": [
      {
        "id": "ch4-few-a-few-s1",
        "template": "I have ___ friends here, so I'm not lonely.",
        "answer": "a few",
        "fullSentence": "I have a few friends here, so I'm not lonely.",
        "translationCn": "我在这里有几个朋友，所以不孤单。",
        "contextLabel": "肯定有几个",
        "explanation": "后半句「不孤单」说明是积极肯定含义，修饰可数复数 friends 用 a few。"
      },
      {
        "id": "ch4-few-a-few-s2",
        "template": "___ people understood the lecture, so it was a failure.",
        "answer": "Few",
        "fullSentence": "Few people understood the lecture, so it was a failure.",
        "translationCn": "几乎没人听懂那场讲座，所以办得很失败。",
        "contextLabel": "否定几乎无",
        "explanation": "后半句「失败」说明是消极否定含义，表「几乎没有」用 Few。"
      }
    ]
  },
  {
    "id": "ch4-little-a-little",
    "chapterId": "ch4",
    "orderIndex": 24,
    "contrastWords": [
      "a little",
      "little"
    ],
    "options": [
      "a little",
      "little"
    ],
    "mnemonic": "还有一点（肯定够用） ➡️ a little　｜　几乎没有（否定匮乏） ➡️ little",
    "memoryTipEn": "A little = some, enough (positive); little = almost none (negative). Both + uncountable nouns.",
    "posPattern": "det ↔ det",
    "wordProfiles": [
      {
        "word": "a little",
        "pos": "det",
        "defEn": "some, a small amount"
      },
      {
        "word": "little",
        "pos": "det",
        "defEn": "not much"
      }
    ],
    "mistakes": [
      {
        "wrong": "Hurry up! We have a little time left.",
        "right": "Hurry up! We have little time left.",
        "note": "Almost none → little.",
        "noteCn": "催人快点说明时间「所剩无几（几乎没有）」，应用否定意义的 little。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "数量限定词",
    "sentences": [
      {
        "id": "ch4-little-a-little-s1",
        "template": "There's ___ milk left – enough for your tea.",
        "answer": "a little",
        "fullSentence": "There's a little milk left – enough for your tea.",
        "translationCn": "还剩一点牛奶，够你泡茶了。",
        "contextLabel": "肯定还有点",
        "explanation": "后文「够泡茶」说明是肯定含义，修饰不可数名词 milk 用 a little。"
      },
      {
        "id": "ch4-little-a-little-s2",
        "template": "There's ___ hope of finding them now.",
        "answer": "little",
        "fullSentence": "There's little hope of finding them now.",
        "translationCn": "现在几乎没有找到他们的希望了。",
        "contextLabel": "否定几乎无",
        "explanation": "表达消极否定「几乎没有希望」，修饰不可数名词 hope 用 little。"
      }
    ]
  },
  {
    "id": "ch4-fewer-less",
    "chapterId": "ch4",
    "orderIndex": 25,
    "contrastWords": [
      "fewer",
      "less"
    ],
    "options": [
      "fewer",
      "less"
    ],
    "mnemonic": "可数复数（能数个头） ➡️ fewer　｜　不可数（靠度量） ➡️ less",
    "memoryTipEn": "Things you count (cars, people) → fewer; things you measure (sugar, time) → less.",
    "posPattern": "det ↔ det",
    "wordProfiles": [
      {
        "word": "fewer",
        "pos": "det",
        "defEn": "a smaller number of"
      },
      {
        "word": "less",
        "pos": "det",
        "defEn": "a smaller amount of"
      }
    ],
    "mistakes": [
      {
        "wrong": "There were less people than last year.",
        "right": "There were fewer people than last year.",
        "note": "people is countable → fewer.",
        "noteCn": "people 是可数复数名词，标准语法中表示「更少的人」应用 fewer。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "比较级限定词",
    "sentences": [
      {
        "id": "ch4-fewer-less-s1",
        "template": "There were ___ cars on the road.",
        "answer": "fewer",
        "fullSentence": "There were fewer cars on the road.",
        "translationCn": "路上的车比平时少了。",
        "contextLabel": "修饰可数复数",
        "explanation": "cars 是可数名词复数，「更少数量」必须用 fewer。"
      },
      {
        "id": "ch4-fewer-less-s2",
        "template": "You should eat ___ sugar.",
        "answer": "less",
        "fullSentence": "You should eat less sugar.",
        "translationCn": "你应该少吃点糖。",
        "contextLabel": "修饰不可数",
        "explanation": "sugar 是不可数名词，「更少量」用 less。"
      }
    ]
  },
  {
    "id": "ch4-much-many",
    "chapterId": "ch4",
    "orderIndex": 26,
    "contrastWords": [
      "many",
      "much"
    ],
    "options": [
      "many",
      "much"
    ],
    "mnemonic": "可数名词复数 ➡️ many　｜　不可数名词 ➡️ much",
    "memoryTipEn": "Many + plural countable nouns; much + uncountable nouns. In positive sentences a lot of sounds more natural.",
    "posPattern": "det ↔ det",
    "wordProfiles": [
      {
        "word": "many",
        "pos": "det",
        "defEn": "a large number of"
      },
      {
        "word": "much",
        "pos": "det",
        "defEn": "a large amount of"
      }
    ],
    "mistakes": [
      {
        "wrong": "I don't have much friends.",
        "right": "I don't have many friends.",
        "note": "friends is countable → many.",
        "noteCn": "friends 是可数名词复数，必须用 many 修饰，不能用 much。"
      }
    ],
    "relatedLesson": "可数与不可数名词 (countable-uncountable)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "可数不可数",
    "sentences": [
      {
        "id": "ch4-much-many-s1",
        "template": "How ___ books do you have?",
        "answer": "many",
        "fullSentence": "How many books do you have?",
        "translationCn": "你有多少本书？",
        "contextLabel": "可数复数",
        "explanation": "books 是可数名词复数，提问数量用 many。"
      },
      {
        "id": "ch4-much-many-s2",
        "template": "How ___ water do you drink?",
        "answer": "much",
        "fullSentence": "How much water do you drink?",
        "translationCn": "你喝多少水？",
        "contextLabel": "不可数名词",
        "explanation": "water 是不可数名词，提问水量用 much。"
      }
    ]
  },
  {
    "id": "ch4-bored-boring",
    "chapterId": "ch4",
    "orderIndex": 27,
    "contrastWords": [
      "bored",
      "boring"
    ],
    "options": [
      "bored",
      "boring"
    ],
    "mnemonic": "人的主观感受（感到无聊） ➡️ bored　｜　事物令人无聊的性质 ➡️ boring",
    "memoryTipEn": "General rule: -ed = how you feel; -ing = what causes the feeling.",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "bored",
        "pos": "adj",
        "defEn": "feeling no interest"
      },
      {
        "word": "boring",
        "pos": "adj",
        "defEn": "not interesting"
      }
    ],
    "mistakes": [
      {
        "wrong": "I'm boring in this class.",
        "right": "I'm bored in this class.",
        "note": "How a person feels → bored.",
        "noteCn": "说自己「感到无聊」用 bored；说 I'm boring 意思是「我这个人很无趣」。"
      }
    ],
    "relatedLesson": "-ed/-ing 形容词与介词 (ing-ed-adjectives-prepositions)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "-ed/-ing 形容词",
    "sentences": [
      {
        "id": "ch4-bored-boring-s1",
        "template": "I was ___ during the lesson.",
        "answer": "bored",
        "fullSentence": "I was bored during the lesson.",
        "translationCn": "我上课的时候觉得很无聊。",
        "contextLabel": "人的感受",
        "explanation": "描述主语 I 的内心感受，用 -ed 结尾的 bored。"
      },
      {
        "id": "ch4-bored-boring-s2",
        "template": "The lesson was ___.",
        "answer": "boring",
        "fullSentence": "The lesson was boring.",
        "translationCn": "这节课太枯燥无聊了。",
        "contextLabel": "事物的属性",
        "explanation": "描述课程本身令人无聊的特征，用 -ing 结尾的 boring。"
      }
    ]
  },
  {
    "id": "ch4-excited-exciting",
    "chapterId": "ch4",
    "orderIndex": 28,
    "contrastWords": [
      "excited",
      "exciting"
    ],
    "options": [
      "excited",
      "exciting"
    ],
    "mnemonic": "人感到兴奋 ➡️ excited　｜　事物令人兴奋 ➡️ exciting",
    "memoryTipEn": "Excited = how a person feels (excited about); exciting = what causes it (an exciting trip).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "excited",
        "pos": "adj",
        "defEn": "very happy and eager"
      },
      {
        "word": "exciting",
        "pos": "adj",
        "defEn": "making you excited"
      }
    ],
    "mistakes": [
      {
        "wrong": "I'm so exciting about the trip.",
        "right": "I'm so excited about the trip.",
        "note": "How you feel → excited.",
        "noteCn": "描述「我感到很兴奋」必须用 excited，exciting 用来修饰事物。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "-ed/-ing 形容词",
    "sentences": [
      {
        "id": "ch4-excited-exciting-s1",
        "template": "The children are ___ about Tet.",
        "answer": "excited",
        "fullSentence": "The children are excited about Tet.",
        "translationCn": "孩子们对春节感到很兴奋。",
        "contextLabel": "人的感受",
        "explanation": "描述孩子们感到兴奋，常用搭配 excited about，用 excited。"
      },
      {
        "id": "ch4-excited-exciting-s2",
        "template": "It was an ___ match.",
        "answer": "exciting",
        "fullSentence": "It was an exciting match.",
        "translationCn": "这是一场激动人心的比赛。",
        "contextLabel": "事物令人兴奋",
        "explanation": "修饰令人热血沸腾的比赛，用 -ing 结尾的 exciting。"
      }
    ]
  },
  {
    "id": "ch4-travel-trip-journey",
    "chapterId": "ch4",
    "orderIndex": 29,
    "contrastWords": [
      "travel",
      "trip",
      "journey"
    ],
    "options": [
      "travel",
      "trip",
      "journey"
    ],
    "mnemonic": "泛指旅行（不可数） ➡️ travel　｜　往返短途出行 ➡️ trip　｜　从 A 到 B 的路程 ➡️ journey",
    "memoryTipEn": "Travel = travelling in general (usually uncountable); trip = a visit there and back (a business trip); journey = getting from A to B.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "travel",
        "pos": "n",
        "defEn": "going to places in general"
      },
      {
        "word": "trip",
        "pos": "n",
        "defEn": "a short visit somewhere"
      },
      {
        "word": "journey",
        "pos": "n",
        "defEn": "the act of travelling from one place to another"
      }
    ],
    "mistakes": [
      {
        "wrong": "I had a nice travel.",
        "right": "I had a nice trip.",
        "note": "travel as a noun is usually uncountable.",
        "noteCn": "travel 作名词通常不可数，不能说 a nice travel，表示一次出行应用 a nice trip。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "名词辨析",
    "sentences": [
      {
        "id": "ch4-travel-trip-journey-s1",
        "template": "Air ___ is getting cheaper.",
        "answer": "travel",
        "fullSentence": "Air travel is getting cheaper.",
        "translationCn": "乘飞机旅行正变得越来越便宜。",
        "contextLabel": "泛指旅行",
        "explanation": "泛指航空旅行这一概念（air travel），作不可数名词用 travel。"
      },
      {
        "id": "ch4-travel-trip-journey-s2",
        "template": "We went on a day ___ to Ha Long.",
        "answer": "trip",
        "fullSentence": "We went on a day trip to Ha Long.",
        "translationCn": "我们去下龙湾进行了一日游。",
        "contextLabel": "短途往返游",
        "explanation": "指往返一次的短途出行（a day trip），可数名词用 trip。"
      },
      {
        "id": "ch4-travel-trip-journey-s3",
        "template": "The ___ from Hanoi to Hue takes 12 hours.",
        "answer": "journey",
        "fullSentence": "The journey from Hanoi to Hue takes 12 hours.",
        "translationCn": "从河内到顺化的路程需要 12 个小时。",
        "contextLabel": "A到B的路程",
        "explanation": "强调从起点到终点的具体移动路程与耗时，用 journey。"
      }
    ]
  },
  {
    "id": "ch4-advice-advise",
    "chapterId": "ch4",
    "orderIndex": 30,
    "contrastWords": [
      "advice",
      "advise"
    ],
    "options": [
      "advice",
      "advise"
    ],
    "mnemonic": "名词「建议」（c 读 /s/，不可数） ➡️ advice　｜　动词「劝告」（s 读 /z/） ➡️ advise",
    "memoryTipEn": "Advice (with c, said /s/) is the noun; advise (with s, said /z/) is the verb.",
    "posPattern": "n ↔ v",
    "wordProfiles": [
      {
        "word": "advice",
        "pos": "n",
        "defEn": "an opinion about what to do"
      },
      {
        "word": "advise",
        "pos": "v",
        "defEn": "tell someone what to do"
      }
    ],
    "mistakes": [
      {
        "wrong": "She gave me many advices.",
        "right": "She gave me a lot of advice.",
        "note": "Uncountable: a piece of advice.",
        "noteCn": "advice 是不可数名词，没有复数 advices，应说 a lot of advice 或 a piece of advice。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近词性",
    "sentences": [
      {
        "id": "ch4-advice-advise-s1",
        "template": "Can you give me some ___?",
        "answer": "advice",
        "fullSentence": "Can you give me some advice?",
        "translationCn": "你能给我一些建议吗？",
        "contextLabel": "名词建议",
        "explanation": "some 后接不可数名词，表示「建议」用带 c 的 advice。"
      },
      {
        "id": "ch4-advice-advise-s2",
        "template": "I ___ you to rest.",
        "answer": "advise",
        "fullSentence": "I advise you to rest.",
        "translationCn": "我建议你休息一下。",
        "contextLabel": "动词劝告",
        "explanation": "句中缺谓语动词，搭配 advise sb to do sth，用带 s 的 advise。"
      }
    ]
  },
  {
    "id": "ch4-practice-practise",
    "chapterId": "ch4",
    "orderIndex": 31,
    "contrastWords": [
      "practice",
      "practise"
    ],
    "options": [
      "practice",
      "practise"
    ],
    "mnemonic": "名词「训练/练习」（英美通用） ➡️ practice　｜　英式动词「练习」 ➡️ practise",
    "memoryTipEn": "American English uses practice for both.",
    "posPattern": "n ↔ v",
    "wordProfiles": [
      {
        "word": "practice",
        "pos": "n",
        "defEn": "regular training"
      },
      {
        "word": "practise",
        "pos": "v",
        "defEn": "do regularly to improve"
      }
    ],
    "mistakes": [
      {
        "wrong": "We have football practise on Monday.",
        "right": "We have football practice on Monday.",
        "note": "The noun is always practice (UK and US).",
        "noteCn": "作名词时无论英式还是美式都必须拼作 practice。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "英美词性拼写",
    "sentences": [
      {
        "id": "ch4-practice-practise-s1",
        "template": "Football ___ is on Monday.",
        "answer": "practice",
        "fullSentence": "Football practice is on Monday.",
        "translationCn": "足球训练在星期一。",
        "contextLabel": "名词训练",
        "explanation": "在句中作主语名词（Football practice），英式美式均拼作 practice。"
      },
      {
        "id": "ch4-practice-practise-s2",
        "template": "You need to ___ every day.",
        "answer": "practise",
        "fullSentence": "You need to practise every day.",
        "translationCn": "你需要每天练习。",
        "contextLabel": "英式动词",
        "explanation": "need to 后接动词原形，英式拼写中动词用带 s 的 practise（美式全用 practice）。"
      }
    ]
  },
  {
    "id": "ch4-principal-principle",
    "chapterId": "ch4",
    "orderIndex": 32,
    "contrastWords": [
      "principal",
      "principle"
    ],
    "options": [
      "principal",
      "principles"
    ],
    "mnemonic": "校长/主要的（末尾 pal=伙伴） ➡️ principal　｜　原则/原理（末尾 le=rule） ➡️ principle",
    "memoryTipEn": "The principal is your pal (head of a school; main); a principle is a rule (both end in -le).",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "principal",
        "pos": "n",
        "defEn": "head of a school; main"
      },
      {
        "word": "principle",
        "pos": "n",
        "defEn": "a basic rule or belief"
      }
    ],
    "mistakes": [
      {
        "wrong": "It's a matter of principal.",
        "right": "It's a matter of principle.",
        "note": "A rule or belief → principle.",
        "noteCn": "「原则问题」中的原则是 rule/belief，必须拼作 principle。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "同音形近",
    "sentences": [
      {
        "id": "ch4-principal-principle-s1",
        "template": "The ___ gave a speech.",
        "answer": "principal",
        "fullSentence": "The principal gave a speech.",
        "translationCn": "校长发表了讲话。",
        "contextLabel": "学校校长",
        "explanation": "指「校长」（也可作形容词表「主要的」），用 -al 结尾的 principal。"
      },
      {
        "id": "ch4-principal-principle-s2",
        "template": "It's against my ___.",
        "answer": "principles",
        "fullSentence": "It's against my principles.",
        "translationCn": "这违背了我的原则。",
        "contextLabel": "原则信念",
        "explanation": "指基本准则或信念（可数），用 -le 结尾的 principle（复数 principles）。"
      }
    ]
  },
  {
    "id": "ch4-compliment-complement",
    "chapterId": "ch4",
    "orderIndex": 33,
    "contrastWords": [
      "compliment",
      "complement"
    ],
    "options": [
      "compliment",
      "complement"
    ],
    "mnemonic": "赞美夸奖（含 i：I like it） ➡️ compliment　｜　补充相配（含 e：complete） ➡️ complement",
    "memoryTipEn": "Compliment = praise (I like it!); complement = makes something complete.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "compliment",
        "pos": "n",
        "defEn": "an expression of praise"
      },
      {
        "word": "complement",
        "pos": "n",
        "defEn": "something that goes well with"
      }
    ],
    "mistakes": [
      {
        "wrong": "She complemented me on my English.",
        "right": "She complimented me on my English.",
        "note": "Praise → compliment.",
        "noteCn": "夸奖某人的英语好要用带 i 的 compliment（complimented）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "同音形近",
    "sentences": [
      {
        "id": "ch4-compliment-complement-s1",
        "template": "Thanks for the ___!",
        "answer": "compliment",
        "fullSentence": "Thanks for the compliment!",
        "translationCn": "谢谢你的夸奖！",
        "contextLabel": "赞美夸奖",
        "explanation": "表达赞美与恭维，用带 i 的 compliment。"
      },
      {
        "id": "ch4-compliment-complement-s2",
        "template": "The wine is a perfect ___ to the meal.",
        "answer": "complement",
        "fullSentence": "The wine is a perfect complement to the meal.",
        "translationCn": "这款红酒与这顿饭堪称绝配。",
        "contextLabel": "补充搭配",
        "explanation": "指使之更完整、相得益彰的搭配物，用带 e 的 complement。"
      }
    ]
  },
  {
    "id": "ch4-stationary-stationery",
    "chapterId": "ch4",
    "orderIndex": 34,
    "contrastWords": [
      "stationary",
      "stationery"
    ],
    "options": [
      "stationary",
      "stationery"
    ],
    "mnemonic": "静止不动的（a=stand） ➡️ stationary　｜　文具纸笔（e=envelope/pen） ➡️ stationery",
    "memoryTipEn": "Stationary = standing still; stationery = envelopes, paper and pens.",
    "posPattern": "adj ↔ n",
    "wordProfiles": [
      {
        "word": "stationary",
        "pos": "adj",
        "defEn": "not moving"
      },
      {
        "word": "stationery",
        "pos": "n",
        "defEn": "paper, pens, etc."
      }
    ],
    "mistakes": [
      {
        "wrong": "I bought some stationary for school.",
        "right": "I bought some stationery for school.",
        "note": "Paper and pens → stationery.",
        "noteCn": "买上学用的文具（纸、笔）是带 e 的 stationery，stationary 是「静止的」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "同音形近",
    "sentences": [
      {
        "id": "ch4-stationary-stationery-s1",
        "template": "The traffic was ___ for an hour.",
        "answer": "stationary",
        "fullSentence": "The traffic was stationary for an hour.",
        "translationCn": "交通拥堵停滞了一个小时。",
        "contextLabel": "静止不动",
        "explanation": "作形容词表示「停滞不动的」，用 -ary 结尾的 stationary。"
      },
      {
        "id": "ch4-stationary-stationery-s2",
        "template": "We sell ___ and books.",
        "answer": "stationery",
        "fullSentence": "We sell stationery and books.",
        "translationCn": "我们出售文具和书籍。",
        "contextLabel": "纸笔文具",
        "explanation": "作不可数名词表示信纸、笔等文具用品，用 -ery 结尾的 stationery。"
      }
    ]
  },
  {
    "id": "ch4-lose-loose",
    "chapterId": "ch4",
    "orderIndex": 35,
    "contrastWords": [
      "lose",
      "loose"
    ],
    "options": [
      "lose",
      "loose"
    ],
    "mnemonic": "动词「丢失/输掉」（少个 o，读 /luːz/） ➡️ lose　｜　形容词「宽松的」（两个 o，读 /luːs/） ➡️ loose",
    "memoryTipEn": "Lose /luːz/ is the verb and has lost an o; loose /luːs/ is the adjective, with room for two.",
    "posPattern": "adj ↔ v",
    "wordProfiles": [
      {
        "word": "lose",
        "pos": "v",
        "defEn": "stop having; fail to win"
      },
      {
        "word": "loose",
        "pos": "adj",
        "defEn": "not tight"
      }
    ],
    "mistakes": [
      {
        "wrong": "I don't want to loose my job.",
        "right": "I don't want to lose my job.",
        "note": "The verb → lose.",
        "noteCn": "want to 后需要动词「失去（工作）」，应写单 o 的 lose。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近词性",
    "sentences": [
      {
        "id": "ch4-lose-loose-s1",
        "template": "Don't ___ your passport.",
        "answer": "lose",
        "fullSentence": "Don't lose your passport.",
        "translationCn": "别把你的护照弄丢了。",
        "contextLabel": "动词丢失",
        "explanation": "Don't 后接动词原形，表「丢失」用单 o 的 lose。"
      },
      {
        "id": "ch4-lose-loose-s2",
        "template": "These jeans are too ___.",
        "answer": "loose",
        "fullSentence": "These jeans are too loose.",
        "translationCn": "这条牛仔裤太宽松了。",
        "contextLabel": "形容词宽松",
        "explanation": "too 后接形容词作表语，表「松垮不紧」用双 o 的 loose。"
      }
    ]
  },
  {
    "id": "ch4-quiet-quite",
    "chapterId": "ch4",
    "orderIndex": 36,
    "contrastWords": [
      "quiet",
      "quite"
    ],
    "options": [
      "quiet",
      "quite"
    ],
    "mnemonic": "形容词「安静的」（e 在 t 前，两音节） ➡️ quiet　｜　副词「相当」（e 在末尾，一音节） ➡️ quite",
    "memoryTipEn": "Quiet /ˈkwaɪət/ has two syllables = silent; quite /kwaɪt/ has one = fairly.",
    "posPattern": "adj ↔ adv",
    "wordProfiles": [
      {
        "word": "quiet",
        "pos": "adj",
        "defEn": "making little noise"
      },
      {
        "word": "quite",
        "pos": "adv",
        "defEn": "fairly"
      }
    ],
    "mistakes": [
      {
        "wrong": "Please be quite in the library.",
        "right": "Please be quiet in the library.",
        "note": "No noise → quiet.",
        "noteCn": "「请保持安静」要用形容词 quiet，不要误拼成副词 quite。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近易错",
    "sentences": [
      {
        "id": "ch4-quiet-quite-s1",
        "template": "The library is very ___.",
        "answer": "quiet",
        "fullSentence": "The library is very quiet.",
        "translationCn": "图书馆非常安静。",
        "contextLabel": "形容词安静",
        "explanation": "is very 后接形容词作表语，表示「寂静无声」用 quiet。"
      },
      {
        "id": "ch4-quiet-quite-s2",
        "template": "The test was ___ hard.",
        "answer": "quite",
        "fullSentence": "The test was quite hard.",
        "translationCn": "这场考试相当难。",
        "contextLabel": "副词相当",
        "explanation": "修饰形容词 hard，表示「相当、颇为」用 quite。"
      }
    ]
  },
  {
    "id": "ch4-than-then",
    "chapterId": "ch4",
    "orderIndex": 37,
    "contrastWords": [
      "than",
      "then"
    ],
    "options": [
      "than",
      "then"
    ],
    "mnemonic": "比较级「比」（含 a） ➡️ than　｜　时间「然后/那时」（含 e，同 when） ➡️ then",
    "memoryTipEn": "Than is for comparing; then is for when and next.",
    "posPattern": "adv ↔ conj",
    "wordProfiles": [
      {
        "word": "than",
        "pos": "conj",
        "defEn": "used in comparisons"
      },
      {
        "word": "then",
        "pos": "adv",
        "defEn": "next; at that time"
      }
    ],
    "mistakes": [
      {
        "wrong": "My sister is older then me.",
        "right": "My sister is older than me.",
        "note": "Comparison → than.",
        "noteCn": "比较级 older 后引出比较对象必须用 than，不能误写成 then。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近功能词",
    "sentences": [
      {
        "id": "ch4-than-then-s1",
        "template": "She is taller ___ me.",
        "answer": "than",
        "fullSentence": "She is taller than me.",
        "translationCn": "她比我高。",
        "contextLabel": "比较级连接",
        "explanation": "比较级 taller 后面引出比较对象，必须用 than。"
      },
      {
        "id": "ch4-than-then-s2",
        "template": "We had lunch and ___ went shopping.",
        "answer": "then",
        "fullSentence": "We had lunch and then went shopping.",
        "translationCn": "我们吃了午饭，然后去逛街了。",
        "contextLabel": "时间顺承",
        "explanation": "表示先后顺序「接着、然后」，用 then。"
      }
    ]
  },
  {
    "id": "ch4-its-it-s",
    "chapterId": "ch4",
    "orderIndex": 38,
    "contrastWords": [
      "its",
      "it's"
    ],
    "options": [
      "its",
      "It's"
    ],
    "mnemonic": "它的（物主限定词，无撇号） ➡️ its　｜　it is / it has 缩写（有撇号） ➡️ it's",
    "memoryTipEn": "Test: replace it with it is or it has. If that works, write it's; if not, write its (possessive, like his).",
    "posPattern": "contraction ↔ det",
    "wordProfiles": [
      {
        "word": "its",
        "pos": "det",
        "defEn": "belonging to it"
      },
      {
        "word": "it's",
        "pos": "contraction",
        "defEn": "it is; it has"
      }
    ],
    "mistakes": [
      {
        "wrong": "The company changed it's name.",
        "right": "The company changed its name.",
        "note": "Possessive → its, no apostrophe.",
        "noteCn": "表示「它的（名字）」是所有格，必须写无撇号的 its。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "撇号陷阱",
    "sentences": [
      {
        "id": "ch4-its-it-s-s1",
        "template": "The dog wagged ___ tail.",
        "answer": "its",
        "fullSentence": "The dog wagged its tail.",
        "translationCn": "小狗摇了摇它的尾巴。",
        "contextLabel": "所属关系",
        "explanation": "修饰名词 tail 表示「它的」，物主限定词绝不加撇号，用 its。"
      },
      {
        "id": "ch4-its-it-s-s2",
        "template": "___ raining again.",
        "answer": "It's",
        "fullSentence": "It's raining again.",
        "translationCn": "又下雨了。",
        "contextLabel": "it is 缩写",
        "explanation": "可还原为 It is raining again，缩写形式必须加撇号，用 It's。"
      }
    ]
  },
  {
    "id": "ch4-their-there",
    "chapterId": "ch4",
    "orderIndex": 39,
    "contrastWords": [
      "their",
      "there",
      "they're"
    ],
    "options": [
      "their",
      "There",
      "They're"
    ],
    "mnemonic": "他们的（含 heir 继承人） ➡️ their　｜　那里/存在（含 here） ➡️ there　｜　they are 缩写 ➡️ they're",
    "memoryTipEn": "Their contains heir (ownership); there contains here (place, there is); they're = they are.",
    "posPattern": "adv ↔ contraction ↔ det",
    "wordProfiles": [
      {
        "word": "their",
        "pos": "det",
        "defEn": "belonging to them"
      },
      {
        "word": "there",
        "pos": "adv",
        "defEn": "in that place"
      },
      {
        "word": "they're",
        "pos": "contraction",
        "defEn": "they are"
      }
    ],
    "mistakes": [
      {
        "wrong": "Their are many problems.",
        "right": "There are many problems.",
        "note": "Saying something exists → There is/are.",
        "noteCn": "表示「存在许多问题」必须用 There are，不能误写成物主代词 Their are。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "同音三词",
    "sentences": [
      {
        "id": "ch4-their-there-s1",
        "template": "The students left ___ bags here.",
        "answer": "their",
        "fullSentence": "The students left their bags here.",
        "translationCn": "学生们把他们的书包留在这里了。",
        "contextLabel": "物主代词",
        "explanation": "修饰名词 bags 表示「他们的」，用 their。"
      },
      {
        "id": "ch4-their-there-s2",
        "template": "___ are three reasons.",
        "answer": "There",
        "fullSentence": "There are three reasons.",
        "translationCn": "有三个原因。",
        "contextLabel": "存在句型",
        "explanation": "There be 句型表示「某处有/存在」，用 There。"
      },
      {
        "id": "ch4-their-there-s3",
        "template": "___ coming tomorrow.",
        "answer": "They're",
        "fullSentence": "They're coming tomorrow.",
        "translationCn": "他们明天就来。",
        "contextLabel": "they are 缩写",
        "explanation": "可还原为 They are coming tomorrow，用缩写 They're。"
      }
    ]
  },
  {
    "id": "ch4-whose-who-s",
    "chapterId": "ch4",
    "orderIndex": 40,
    "contrastWords": [
      "whose",
      "who's"
    ],
    "options": [
      "Whose",
      "Who's"
    ],
    "mnemonic": "谁的（表所属，无撇号） ➡️ whose　｜　who is / who has 缩写 ➡️ who's",
    "memoryTipEn": "Test: replace it with who is or who has. If that works, who's; if it means 'belonging to whom', whose.",
    "posPattern": "contraction ↔ det",
    "wordProfiles": [
      {
        "word": "whose",
        "pos": "det",
        "defEn": "belonging to which person"
      },
      {
        "word": "who's",
        "pos": "contraction",
        "defEn": "who is; who has"
      }
    ],
    "mistakes": [
      {
        "wrong": "Who's bag is this?",
        "right": "Whose bag is this?",
        "note": "Ownership → whose.",
        "noteCn": "询问「谁的包」表示归属关系，应用 Whose，不能写成 Who's。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "撇号陷阱",
    "sentences": [
      {
        "id": "ch4-whose-who-s-s1",
        "template": "___ phone is this?",
        "answer": "Whose",
        "fullSentence": "Whose phone is this?",
        "translationCn": "这是谁的手机？",
        "contextLabel": "询问归属",
        "explanation": "修饰名词 phone 询问「属于谁的」，用 Whose。"
      },
      {
        "id": "ch4-whose-who-s-s2",
        "template": "___ coming to the party?",
        "answer": "Who's",
        "fullSentence": "Who's coming to the party?",
        "translationCn": "谁会来参加派对？",
        "contextLabel": "who is 缩写",
        "explanation": "可还原为 Who is coming to the party，用缩写 Who's。"
      }
    ]
  },
  {
    "id": "ch4-your-you-re",
    "chapterId": "ch4",
    "orderIndex": 41,
    "contrastWords": [
      "your",
      "you're"
    ],
    "options": [
      "your",
      "You're"
    ],
    "mnemonic": "你的（物主限定词） ➡️ your　｜　you are 缩写 ➡️ you're",
    "memoryTipEn": "Test: replace it with you are. If that works, you're; if not, your (belonging to you).",
    "posPattern": "contraction ↔ det",
    "wordProfiles": [
      {
        "word": "your",
        "pos": "det",
        "defEn": "belonging to you"
      },
      {
        "word": "you're",
        "pos": "contraction",
        "defEn": "you are"
      }
    ],
    "mistakes": [
      {
        "wrong": "Your welcome!",
        "right": "You're welcome!",
        "note": "You're welcome = you are welcome.",
        "noteCn": "You're welcome 是 You are welcome 的缩写，绝不能漏掉撇号写成 Your welcome。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "撇号陷阱",
    "sentences": [
      {
        "id": "ch4-your-you-re-s1",
        "template": "Is this ___ coat?",
        "answer": "your",
        "fullSentence": "Is this your coat?",
        "translationCn": "这是你的外套吗？",
        "contextLabel": "所属关系",
        "explanation": "修饰名词 coat 表示「你的」，用 your。"
      },
      {
        "id": "ch4-your-you-re-s2",
        "template": "___ welcome!",
        "answer": "You're",
        "fullSentence": "You're welcome!",
        "translationCn": "不客气！",
        "contextLabel": "you are 缩写",
        "explanation": "完整形式是 You are welcome，必须用缩写 You're。"
      }
    ]
  },
  {
    "id": "ch4-accept-except",
    "chapterId": "ch4",
    "orderIndex": 42,
    "contrastWords": [
      "accept",
      "except"
    ],
    "options": [
      "accept",
      "except"
    ],
    "mnemonic": "动词「接受/同意」 ➡️ accept　｜　介词「除……之外」（ex-=向外排除） ➡️ except",
    "memoryTipEn": "Accept (verb) = take or agree to; except (preposition) = not including – ex- means 'out'.",
    "posPattern": "prep ↔ v",
    "wordProfiles": [
      {
        "word": "accept",
        "pos": "v",
        "defEn": "agree to take"
      },
      {
        "word": "except",
        "pos": "prep",
        "defEn": "not including"
      }
    ],
    "mistakes": [
      {
        "wrong": "I except your invitation.",
        "right": "I accept your invitation.",
        "note": "Agree to take → accept.",
        "noteCn": "「接受邀请」需要动词 accept，except 是介词「除……之外」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近词性",
    "sentences": [
      {
        "id": "ch4-accept-except-s1",
        "template": "Please ___ my apology.",
        "answer": "accept",
        "fullSentence": "Please accept my apology.",
        "translationCn": "请接受我的道歉。",
        "contextLabel": "动词接受",
        "explanation": "Please 后接动词原形，表「接受（道歉）」用 accept。"
      },
      {
        "id": "ch4-accept-except-s2",
        "template": "Everyone came ___ Tom.",
        "answer": "except",
        "fullSentence": "Everyone came except Tom.",
        "translationCn": "除了汤姆，大家都来了。",
        "contextLabel": "介词排除",
        "explanation": "表示将某人排除在外（not including），用介词 except。"
      }
    ]
  },
  {
    "id": "ch4-adapt-adopt",
    "chapterId": "ch4",
    "orderIndex": 43,
    "contrastWords": [
      "adapt",
      "adopt"
    ],
    "options": [
      "adapt",
      "adopted"
    ],
    "mnemonic": "适应/调整（a=adjust，+ to） ➡️ adapt　｜　采纳/收养（o=own 变为己有） ➡️ adopt",
    "memoryTipEn": "Adapt = change to fit (adapt to); adopt = take as your own (adopt a child, adopt a policy).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "adapt",
        "pos": "v",
        "defEn": "change to fit"
      },
      {
        "word": "adopt",
        "pos": "v",
        "defEn": "take as your own"
      }
    ],
    "mistakes": [
      {
        "wrong": "It took me months to adopt to life in London.",
        "right": "It took me months to adapt to life in London.",
        "note": "Change to fit → adapt to.",
        "noteCn": "「适应伦敦的生活」是改变自己去适应，必须用 adapt to。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "一字之差",
    "sentences": [
      {
        "id": "ch4-adapt-adopt-s1",
        "template": "Animals ___ to their environment.",
        "answer": "adapt",
        "fullSentence": "Animals adapt to their environment.",
        "translationCn": "动物会适应它们的环境。",
        "contextLabel": "改变适应",
        "explanation": "表示调整自身以适应环境，固定搭配 adapt to，用 adapt。"
      },
      {
        "id": "ch4-adapt-adopt-s2",
        "template": "The school ___ a new policy.",
        "answer": "adopted",
        "fullSentence": "The school adopted a new policy.",
        "translationCn": "学校采纳了一项新政策。",
        "contextLabel": "采纳采用",
        "explanation": "表示正式采纳政策或收养孩子，直接接宾语，用 adopt（过去式 adopted）。"
      }
    ]
  },
  {
    "id": "ch4-emigrate-immigrate",
    "chapterId": "ch4",
    "orderIndex": 44,
    "contrastWords": [
      "emigrate",
      "immigrate"
    ],
    "options": [
      "emigrated",
      "immigrate"
    ],
    "mnemonic": "移居出国（e-=exit 离开 + from） ➡️ emigrate　｜　移居入境（im-=in 进入 + to） ➡️ immigrate",
    "memoryTipEn": "Emigrate = exit your country (from); immigrate = come in to a new one (to). Same move, different point of view.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "emigrate",
        "pos": "v",
        "defEn": "leave your country to live elsewhere"
      },
      {
        "word": "immigrate",
        "pos": "v",
        "defEn": "come into a country to live"
      }
    ],
    "mistakes": [
      {
        "wrong": "His family immigrated from Vietnam in 1990.",
        "right": "His family emigrated from Vietnam in 1990.",
        "note": "",
        "noteCn": "搭配 from（离开原籍国）用 emigrate，搭配 to（迁入目的国）用 immigrate。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "词根方向",
    "sentences": [
      {
        "id": "ch4-emigrate-immigrate-s1",
        "template": "His family ___ from Vietnam in 1990.",
        "answer": "emigrated",
        "fullSentence": "His family emigrated from Vietnam in 1990.",
        "translationCn": "他一家 1990 年从越南移居国外。",
        "contextLabel": "离开原国",
        "explanation": "句中有 from Vietnam，强调「离开原籍国」，用 emigrate（过去式 emigrated）。"
      },
      {
        "id": "ch4-emigrate-immigrate-s2",
        "template": "Many people ___ to Canada every year.",
        "answer": "immigrate",
        "fullSentence": "Many people immigrate to Canada every year.",
        "translationCn": "每年有许多人移民到加拿大。",
        "contextLabel": "迁入新国",
        "explanation": "句中有 to Canada，强调「迁入目的国」，用 immigrate。"
      }
    ]
  },
  {
    "id": "ch4-prevent-avoid",
    "chapterId": "ch4",
    "orderIndex": 45,
    "contrastWords": [
      "prevent",
      "avoid"
    ],
    "options": [
      "prevent",
      "avoid"
    ],
    "mnemonic": "阻止某事发生（prevent sb from） ➡️ prevent　｜　主动避开（avoid + doing） ➡️ avoid",
    "memoryTipEn": "Prevent = stop something happening (prevent sb from doing); avoid = keep yourself away (avoid + -ing).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "prevent",
        "pos": "v",
        "defEn": "stop something happening"
      },
      {
        "word": "avoid",
        "pos": "v",
        "defEn": "keep away from"
      }
    ],
    "mistakes": [
      {
        "wrong": "The rain avoided us from going out.",
        "right": "The rain prevented us from going out.",
        "note": "Stopping someone → prevent sb from + -ing.",
        "noteCn": "表示「阻止某人做某事」固定句型是 prevent sb from doing，不能用 avoid sb from。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "动词搭配",
    "sentences": [
      {
        "id": "ch4-prevent-avoid-s1",
        "template": "Vaccines ___ disease.",
        "answer": "prevent",
        "fullSentence": "Vaccines prevent disease.",
        "translationCn": "疫苗可以预防疾病。",
        "contextLabel": "阻止发生",
        "explanation": "表示采取措施阻止某事发生，用 prevent。"
      },
      {
        "id": "ch4-prevent-avoid-s2",
        "template": "I ___ eating fried food.",
        "answer": "avoid",
        "fullSentence": "I avoid eating fried food.",
        "translationCn": "我尽量避免吃油炸食品。",
        "contextLabel": "自身避开",
        "explanation": "表示自己主动远离某物或某行为，固定搭配 avoid + doing，用 avoid。"
      }
    ]
  },
  {
    "id": "ch4-fit-suit-match",
    "chapterId": "ch4",
    "orderIndex": 46,
    "contrastWords": [
      "fit",
      "suit",
      "match"
    ],
    "options": [
      "fit",
      "suits",
      "matches"
    ],
    "mnemonic": "尺码合身 ➡️ fit　｜　款式/颜色衬人或时间合适 ➡️ suit　｜　两样东西相配 ➡️ match",
    "memoryTipEn": "Fit = the right size; suit = looks good on a person, or is convenient; match = two things go together.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "fit",
        "pos": "v",
        "defEn": "be the right size"
      },
      {
        "word": "suit",
        "pos": "v",
        "defEn": "look good on; be convenient"
      },
      {
        "word": "match",
        "pos": "v",
        "defEn": "go well together"
      }
    ],
    "mistakes": [
      {
        "wrong": "This dress doesn't suit me – it's too tight.",
        "right": "This dress doesn't fit me – it's too tight.",
        "note": "Size → fit.",
        "noteCn": "说衣服「太紧了不合身」涉及尺码大小，应该用 fit 而非 suit。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "穿搭动词",
    "sentences": [
      {
        "id": "ch4-fit-suit-match-s1",
        "template": "These shoes don't ___ me – they're too small.",
        "answer": "fit",
        "fullSentence": "These shoes don't fit me – they're too small.",
        "translationCn": "这双鞋我不合脚——太小了。",
        "contextLabel": "尺码大小",
        "explanation": "后文提示 too small，强调尺码大小是否合适，用 fit。"
      },
      {
        "id": "ch4-fit-suit-match-s2",
        "template": "Red really ___ you.",
        "answer": "suits",
        "fullSentence": "Red really suits you.",
        "translationCn": "红色真的很衬你。",
        "contextLabel": "衬托气质",
        "explanation": "强调颜色或款式很适合某人（you），用 suit（三单 suits）。"
      },
      {
        "id": "ch4-fit-suit-match-s3",
        "template": "Your bag ___ your shoes.",
        "answer": "matches",
        "fullSentence": "Your bag matches your shoes.",
        "translationCn": "你的包和鞋子很搭。",
        "contextLabel": "两物搭配",
        "explanation": "强调两件物品在风格/颜色上彼此协调，用 match（三单 matches）。"
      }
    ]
  },
  {
    "id": "ch4-expect-wait-look-forward",
    "chapterId": "ch4",
    "orderIndex": 47,
    "contrastWords": [
      "expect",
      "wait",
      "look forward to"
    ],
    "options": [
      "expect",
      "waiting",
      "looking forward to"
    ],
    "mnemonic": "预料会发生 ➡️ expect　｜　花时间等待（+ for） ➡️ wait　｜　满心盼望（+ to doing/n.） ➡️ look forward to",
    "memoryTipEn": "Expect = think it will happen; wait for = spend time until it happens; look forward to + -ing = feel happy about it.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "expect",
        "pos": "v",
        "defEn": "think something will happen"
      },
      {
        "word": "wait",
        "pos": "v",
        "defEn": "stay until something happens"
      },
      {
        "word": "look forward to",
        "pos": "v",
        "defEn": "feel happy about something coming"
      }
    ],
    "mistakes": [
      {
        "wrong": "I look forward to see you.",
        "right": "I look forward to seeing you.",
        "note": "to is a preposition here → -ing.",
        "noteCn": "look forward to 里的 to 是介词，后面接动词必须用动名词 -ing（seeing）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "期待动词",
    "sentences": [
      {
        "id": "ch4-expect-wait-look-forward-s1",
        "template": "I ___ it will rain later.",
        "answer": "expect",
        "fullSentence": "I expect it will rain later.",
        "translationCn": "我预计晚些时候会下雨。",
        "contextLabel": "理性预料",
        "explanation": "表示心里认为/预计某事会发生（后接从句），用 expect。"
      },
      {
        "id": "ch4-expect-wait-look-forward-s2",
        "template": "I'm ___ for the bus.",
        "answer": "waiting",
        "fullSentence": "I'm waiting for the bus.",
        "translationCn": "我正在等公交车。",
        "contextLabel": "原地等待",
        "explanation": "表示停留在某处花时间等待，搭配 wait for，用 wait（waiting）。"
      },
      {
        "id": "ch4-expect-wait-look-forward-s3",
        "template": "I'm ___ the holiday.",
        "answer": "looking forward to",
        "fullSentence": "I'm looking forward to the holiday.",
        "translationCn": "我很期待这个假期。",
        "contextLabel": "开心盼望",
        "explanation": "表示满怀喜悦地期盼即将到来的事物，用 look forward to（looking forward to）。"
      }
    ]
  },
  {
    "id": "ch4-chance-opportunity-possibility",
    "chapterId": "ch4",
    "orderIndex": 48,
    "contrastWords": [
      "opportunity",
      "possibility",
      "chance"
    ],
    "options": [
      "opportunity",
      "possibility",
      "chance"
    ],
    "mnemonic": "做某事的好时机（+ to do） ➡️ opportunity　｜　发生的可能性（+ of） ➡️ possibility　｜　机会/概率（口语通用） ➡️ chance",
    "memoryTipEn": "Opportunity = a good moment to do something (to do); possibility = something might happen (of); chance can mean both and is less formal.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "opportunity",
        "pos": "n",
        "defEn": "a good time to do something"
      },
      {
        "word": "possibility",
        "pos": "n",
        "defEn": "something that might happen"
      },
      {
        "word": "chance",
        "pos": "n",
        "defEn": "opportunity; likelihood"
      }
    ],
    "mistakes": [
      {
        "wrong": "This job gives me the possibility to travel.",
        "right": "This job gives me the opportunity to travel.",
        "note": "A chance to do something → opportunity to.",
        "noteCn": "表示「旅行的好机会（+ to do）」要用 opportunity to，possibility 仅指客观可能性。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "名词辨析",
    "sentences": [
      {
        "id": "ch4-chance-opportunity-possibility-s1",
        "template": "The job is a great ___ to learn.",
        "answer": "opportunity",
        "fullSentence": "The job is a great opportunity to learn.",
        "translationCn": "这份工作是一次极好的学习机会。",
        "contextLabel": "良机+to do",
        "explanation": "表示有利于做成某事的「好时机」，常搭配 opportunity to do，用 opportunity。"
      },
      {
        "id": "ch4-chance-opportunity-possibility-s2",
        "template": "There is a ___ of rain.",
        "answer": "possibility",
        "fullSentence": "There is a possibility of rain.",
        "translationCn": "有下雨的可能性。",
        "contextLabel": "概率可能",
        "explanation": "表示某事客观上可能发生，搭配 possibility of，用 possibility。"
      },
      {
        "id": "ch4-chance-opportunity-possibility-s3",
        "template": "Is there any ___ you could help me?",
        "answer": "chance",
        "fullSentence": "Is there any chance you could help me?",
        "translationCn": "请问你有没有可能帮我一下？",
        "contextLabel": "口语机会",
        "explanation": "口语固定句型 Is there any chance (that)...，用 chance。"
      }
    ]
  },
  {
    "id": "ch4-cost-price",
    "chapterId": "ch4",
    "orderIndex": 49,
    "contrastWords": [
      "price",
      "cost"
    ],
    "options": [
      "prices",
      "cost"
    ],
    "mnemonic": "商品标价/售价 ➡️ price　｜　生活/做事所需开销成本 ➡️ cost",
    "memoryTipEn": "Price = what the seller asks; cost = what you must spend to do or get something (the cost of living).",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "price",
        "pos": "n",
        "defEn": "the money asked for something"
      },
      {
        "word": "cost",
        "pos": "n",
        "defEn": "money needed to do or get something"
      }
    ],
    "mistakes": [
      {
        "wrong": "The price of living in Hanoi is rising.",
        "right": "The cost of living in Hanoi is rising.",
        "note": "Fixed phrase: the cost of living.",
        "noteCn": "「生活成本」是固定搭配 the cost of living，不说 price of living。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "金钱名词",
    "sentences": [
      {
        "id": "ch4-cost-price-s1",
        "template": "The shop cut its ___ for the sale.",
        "answer": "prices",
        "fullSentence": "The shop cut its prices for the sale.",
        "translationCn": "商店为了促销降低了售价。",
        "contextLabel": "商品售价",
        "explanation": "指商家给商品标出的卖价，用 price（复数 prices）。"
      },
      {
        "id": "ch4-cost-price-s2",
        "template": "The ___ of living in cities is high.",
        "answer": "cost",
        "fullSentence": "The cost of living in cities is high.",
        "translationCn": "城市里的生活成本很高。",
        "contextLabel": "生活开销",
        "explanation": "固定搭配 the cost of living（生活成本），指完成某事所需花费，用 cost。"
      }
    ]
  },
  {
    "id": "ch4-salary-wage",
    "chapterId": "ch4",
    "orderIndex": 50,
    "contrastWords": [
      "salary",
      "wage"
    ],
    "options": [
      "salaries",
      "wage"
    ],
    "mnemonic": "按月/年发的固定薪水 ➡️ salary　｜　按小时/周算的工钱（minimum wage） ➡️ wage",
    "memoryTipEn": "Salary = fixed monthly or yearly pay; wage = paid by the hour or week (the minimum wage).",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "salary",
        "pos": "n",
        "defEn": "fixed yearly or monthly pay"
      },
      {
        "word": "wage",
        "pos": "n",
        "defEn": "pay per hour or week"
      }
    ],
    "mistakes": [
      {
        "wrong": "The minimum salary rose this year.",
        "right": "The minimum wage rose this year.",
        "note": "Fixed phrase: minimum wage.",
        "noteCn": "「最低工资」是固定表达 minimum wage，不用 minimum salary。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "薪酬名词",
    "sentences": [
      {
        "id": "ch4-salary-wage-s1",
        "template": "Teachers' ___ are paid monthly.",
        "answer": "salaries",
        "fullSentence": "Teachers' salaries are paid monthly.",
        "translationCn": "教师的薪水按月发放。",
        "contextLabel": "月薪年薪",
        "explanation": "白领或专业岗位按月/年发放的固定薪水用 salary（复数 salaries）。"
      },
      {
        "id": "ch4-salary-wage-s2",
        "template": "The minimum ___ rose this year.",
        "answer": "wage",
        "fullSentence": "The minimum wage rose this year.",
        "translationCn": "今年最低工资上涨了。",
        "contextLabel": "时薪/最低工资",
        "explanation": "按小时或按周计算的工钱及固定短语 minimum wage，用 wage。"
      }
    ]
  },
  {
    "id": "ch4-house-home",
    "chapterId": "ch4",
    "orderIndex": 51,
    "contrastWords": [
      "house",
      "home"
    ],
    "options": [
      "house",
      "home"
    ],
    "mnemonic": "房屋建筑本身 ➡️ house　｜　居住归属的家（go home 不加 to） ➡️ home",
    "memoryTipEn": "House = the building; home = where you live and belong. go/come/get home – no to.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "house",
        "pos": "n",
        "defEn": "a building to live in"
      },
      {
        "word": "home",
        "pos": "n",
        "defEn": "the place where you live"
      }
    ],
    "mistakes": [
      {
        "wrong": "I go to home after school.",
        "right": "I go home after school.",
        "note": "No to before home after verbs of movement.",
        "noteCn": "go/come/get 后直接接 home，中间绝对不加介词 to。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "名词搭配",
    "sentences": [
      {
        "id": "ch4-house-home-s1",
        "template": "They bought a big ___ by the sea.",
        "answer": "house",
        "fullSentence": "They bought a big house by the sea.",
        "translationCn": "他们在海边买了一栋大房子。",
        "contextLabel": "实体建筑",
        "explanation": "指作为实体建筑的「房屋」，用 house。"
      },
      {
        "id": "ch4-house-home-s2",
        "template": "I want to go ___.",
        "answer": "home",
        "fullSentence": "I want to go home.",
        "translationCn": "我想回家。",
        "contextLabel": "家/归属地",
        "explanation": "表示情感归属的「家」，且 go home 中 home 作副词前不加 to，用 home。"
      }
    ]
  },
  {
    "id": "ch4-ensure-insure-assure",
    "chapterId": "ch4",
    "orderIndex": 52,
    "contrastWords": [
      "ensure",
      "insure",
      "assure"
    ],
    "options": [
      "ensure",
      "insure",
      "assure"
    ],
    "mnemonic": "确保某事发生 ➡️ ensure　｜　买保险 ➡️ insure　｜　向某人保证（+ sb） ➡️ assure",
    "memoryTipEn": "Ensure = make sure it happens; insure = buy insurance; assure = tell a person confidently (assure sb that…).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "ensure",
        "pos": "v",
        "defEn": "make certain something happens"
      },
      {
        "word": "insure",
        "pos": "v",
        "defEn": "buy insurance for"
      },
      {
        "word": "assure",
        "pos": "v",
        "defEn": "tell someone confidently"
      }
    ],
    "mistakes": [
      {
        "wrong": "I ensure you that it's safe.",
        "right": "I assure you that it's safe.",
        "note": "Promising a person → assure sb.",
        "noteCn": "直接接人（you）表示「向某人打包票让其放心」必须用 assure sb。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近三动词",
    "sentences": [
      {
        "id": "ch4-ensure-insure-assure-s1",
        "template": "Please ___ that all doors are locked.",
        "answer": "ensure",
        "fullSentence": "Please ensure that all doors are locked.",
        "translationCn": "请确保所有门都已锁好。",
        "contextLabel": "确保达成",
        "explanation": "后接 that 从句，强调保证某件事一定落实，用 ensure。"
      },
      {
        "id": "ch4-ensure-insure-assure-s2",
        "template": "You should ___ your car.",
        "answer": "insure",
        "fullSentence": "You should insure your car.",
        "translationCn": "你应该给你的车买保险。",
        "contextLabel": "投保上险",
        "explanation": "指为财产、车辆或人身购买保险，用 insure。"
      },
      {
        "id": "ch4-ensure-insure-assure-s3",
        "template": "I can ___ you that it's safe.",
        "answer": "assure",
        "fullSentence": "I can assure you that it's safe.",
        "translationCn": "我可以向你保证这很安全。",
        "contextLabel": "安抚某人",
        "explanation": "动词后直接跟人 you（assure sb that），让对方放心，用 assure。"
      }
    ]
  },
  {
    "id": "ch4-convince-persuade",
    "chapterId": "ch4",
    "orderIndex": 53,
    "contrastWords": [
      "convince",
      "persuade"
    ],
    "options": [
      "convinced",
      "persuaded"
    ],
    "mnemonic": "让某人信服（思想认同，+ sb that） ➡️ convince　｜　劝说某人去做（采取行动，+ sb to do） ➡️ persuade",
    "memoryTipEn": "convince sb to V is common now; convince sb that is the core use.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "convince",
        "pos": "v",
        "defEn": "make someone believe"
      },
      {
        "word": "persuade",
        "pos": "v",
        "defEn": "make someone do"
      }
    ],
    "mistakes": [
      {
        "wrong": "He convinced that me to join.",
        "right": "He persuaded me to join.",
        "note": "",
        "noteCn": "劝说某人去做某事应用 persuade sb to do（不可把 that 错插在动词和宾语之间）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "说服动词",
    "sentences": [
      {
        "id": "ch4-convince-persuade-s1",
        "template": "She ___ me that she was right.",
        "answer": "convinced",
        "fullSentence": "She convinced me that she was right.",
        "translationCn": "她说服我让我相信她是对的。",
        "contextLabel": "使其信服",
        "explanation": "结构 convince sb that...，侧重改变对方想法使其相信，用 convince（过去式 convinced）。"
      },
      {
        "id": "ch4-convince-persuade-s2",
        "template": "He ___ me to join.",
        "answer": "persuaded",
        "fullSentence": "He persuaded me to join.",
        "translationCn": "他劝动了我去参加。",
        "contextLabel": "劝其行动",
        "explanation": "结构 persuade sb to do sth，侧重劝说对方采取具体行动，用 persuade（过去式 persuaded）。"
      }
    ]
  },
  {
    "id": "ch4-discover-invent",
    "chapterId": "ch4",
    "orderIndex": 54,
    "contrastWords": [
      "discover",
      "invent"
    ],
    "options": [
      "discovered",
      "invented"
    ],
    "mnemonic": "发现原本就存在的事物 ➡️ discover　｜　发明创造前所未有的事物 ➡️ invent",
    "memoryTipEn": "Discover = find something that already existed (a planet, a law of nature); invent = create something new (a machine).",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "discover",
        "pos": "v",
        "defEn": "find something that existed"
      },
      {
        "word": "invent",
        "pos": "v",
        "defEn": "create something new"
      }
    ],
    "mistakes": [
      {
        "wrong": "Who discovered the telephone?",
        "right": "Who invented the telephone?",
        "note": "A new device → invent.",
        "noteCn": "电话是全新造出来的设备，必须用 invent，discover 只用于原本就存在的东西。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "动词辨析",
    "sentences": [
      {
        "id": "ch4-discover-invent-s1",
        "template": "Fleming ___ penicillin.",
        "answer": "discovered",
        "fullSentence": "Fleming discovered penicillin.",
        "translationCn": "弗莱明发现了青霉素。",
        "contextLabel": "发现自然存在",
        "explanation": "青霉素原本就存在于自然界中，首次找到它用 discover（过去式 discovered）。"
      },
      {
        "id": "ch4-discover-invent-s2",
        "template": "Who ___ the telephone?",
        "answer": "invented",
        "fullSentence": "Who invented the telephone?",
        "translationCn": "是谁发明了电话？",
        "contextLabel": "发明新造物",
        "explanation": "电话是人类从无到有设计制造的新设备，用 invent（过去式 invented）。"
      }
    ]
  },
  {
    "id": "ch4-sometime-sometimes",
    "chapterId": "ch4",
    "orderIndex": 55,
    "contrastWords": [
      "sometimes",
      "sometime"
    ],
    "options": [
      "sometimes",
      "sometime"
    ],
    "mnemonic": "有时/偶尔（带 s 表多次） ➡️ sometimes　｜　某个未定时间（无 s 表某一次） ➡️ sometime",
    "memoryTipEn": "With -s = several times → sometimes; without → sometime (at some point).",
    "posPattern": "adv ↔ adv",
    "wordProfiles": [
      {
        "word": "sometimes",
        "pos": "adv",
        "defEn": "on some occasions"
      },
      {
        "word": "sometime",
        "pos": "adv",
        "defEn": "at an unknown time"
      }
    ],
    "mistakes": [
      {
        "wrong": "Let's have dinner together sometimes next week.",
        "right": "Let's have dinner together sometime next week.",
        "note": "One unknown time → sometime.",
        "noteCn": "约下周「某个时间」是一次未定时刻，必须用不带 s 的 sometime。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近副词",
    "sentences": [
      {
        "id": "ch4-sometime-sometimes-s1",
        "template": "I ___ cook dinner.",
        "answer": "sometimes",
        "fullSentence": "I sometimes cook dinner.",
        "translationCn": "我有时会自己做晚饭。",
        "contextLabel": "频率有时",
        "explanation": "表示不定期的频率「有时、偶尔」，用带 s 的 sometimes。"
      },
      {
        "id": "ch4-sometime-sometimes-s2",
        "template": "Let's meet ___ next week.",
        "answer": "sometime",
        "fullSentence": "Let's meet sometime next week.",
        "translationCn": "咱们下周找个时间见一面吧。",
        "contextLabel": "某未定时刻",
        "explanation": "指未来或过去某一个不确定的时间点，用不带 s 的 sometime。"
      }
    ]
  },
  {
    "id": "ch4-everyday-every-day",
    "chapterId": "ch4",
    "orderIndex": 56,
    "contrastWords": [
      "every day",
      "everyday"
    ],
    "options": [
      "every day",
      "everyday"
    ],
    "mnemonic": "每天（分开写，副词短语） ➡️ every day　｜　日常的（连写，形容词修饰名词） ➡️ everyday",
    "memoryTipEn": "Everyday (one word) is an adjective before a noun; every day = each day. If every single day works, write two words.",
    "posPattern": "adj ↔ phrase",
    "wordProfiles": [
      {
        "word": "every day",
        "pos": "phrase",
        "defEn": "each day"
      },
      {
        "word": "everyday",
        "pos": "adj",
        "defEn": "ordinary, daily"
      }
    ],
    "mistakes": [
      {
        "wrong": "I go jogging everyday.",
        "right": "I go jogging every day.",
        "note": "'Each day' → every day.",
        "noteCn": "作时间状语表示「每天去慢跑」必须分开写成 every day。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "连写分写",
    "sentences": [
      {
        "id": "ch4-everyday-every-day-s1",
        "template": "I exercise ___.",
        "answer": "every day",
        "fullSentence": "I exercise every day.",
        "translationCn": "我每天都锻炼身体。",
        "contextLabel": "时间状语",
        "explanation": "在句尾作时间状语表示「每一天」，必须分开写 every day。"
      },
      {
        "id": "ch4-everyday-every-day-s2",
        "template": "Smartphones are part of ___ life.",
        "answer": "everyday",
        "fullSentence": "Smartphones are part of everyday life.",
        "translationCn": "智能手机是日常生活的一部分。",
        "contextLabel": "前置定语",
        "explanation": "放在名词 life 前作定语表示「日常的、普通的」，连写为 everyday。"
      }
    ]
  },
  {
    "id": "ch4-farther-further",
    "chapterId": "ch4",
    "orderIndex": 57,
    "contrastWords": [
      "farther",
      "further"
    ],
    "options": [
      "farther",
      "further"
    ],
    "mnemonic": "物理距离更远 ➡️ farther　｜　程度/信息上「进一步」 ➡️ further",
    "memoryTipEn": "Physical distance: farther or further; 'more, additional' is only further (further information). Never more far.",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "farther",
        "pos": "adj",
        "defEn": "at a greater distance"
      },
      {
        "word": "further",
        "pos": "adj",
        "defEn": "additional; more"
      }
    ],
    "mistakes": [
      {
        "wrong": "The beach is more far than I thought.",
        "right": "The beach is farther than I thought.",
        "note": "Comparative of far → farther/further.",
        "noteCn": "far 的比较级是 farther / further，英语中绝不能说 more far。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "比较级辨析",
    "sentences": [
      {
        "id": "ch4-farther-further-s1",
        "template": "The station is ___ than I thought.",
        "answer": "farther",
        "fullSentence": "The station is farther than I thought.",
        "translationCn": "车站比我想象的更远。",
        "contextLabel": "实际距离",
        "explanation": "指地理上的物理距离更远，用 farther。"
      },
      {
        "id": "ch4-farther-further-s2",
        "template": "For ___ information, call us.",
        "answer": "further",
        "fullSentence": "For further information, call us.",
        "translationCn": "如需进一步信息，请致电我们。",
        "contextLabel": "抽象深入",
        "explanation": "修饰 information 表示「更多的、进一步的」，只能用 further。"
      }
    ]
  },
  {
    "id": "ch4-older-elder",
    "chapterId": "ch4",
    "orderIndex": 58,
    "contrastWords": [
      "older",
      "elder"
    ],
    "options": [
      "older",
      "elder"
    ],
    "mnemonic": "比较年龄（与 than 连用必用） ➡️ older　｜　家庭长幼（仅置于名词前） ➡️ elder",
    "memoryTipEn": "Elder is for family members, before a noun (my elder sister); with than always use older.",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "older",
        "pos": "adj",
        "defEn": "of greater age"
      },
      {
        "word": "elder",
        "pos": "adj",
        "defEn": "older (family, before a noun)"
      }
    ],
    "mistakes": [
      {
        "wrong": "My brother is two years elder than me.",
        "right": "My brother is two years older than me.",
        "note": "With than → older.",
        "noteCn": "与 than 连用作表语比较年龄时必须用 older，elder 不能接 than。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "比较级辨析",
    "sentences": [
      {
        "id": "ch4-older-elder-s1",
        "template": "My brother is ___ than me.",
        "answer": "older",
        "fullSentence": "My brother is older than me.",
        "translationCn": "我哥哥比我大。",
        "contextLabel": "与 than 连用",
        "explanation": "句中有比较连词 than，比较年龄大小必须用 older。"
      },
      {
        "id": "ch4-older-elder-s2",
        "template": "My ___ sister lives in Paris.",
        "answer": "elder",
        "fullSentence": "My elder sister lives in Paris.",
        "translationCn": "我姐姐住在巴黎。",
        "contextLabel": "家庭长幼定语",
        "explanation": "置于家庭成员名词 sister 前表示「年长的」，用 elder。"
      }
    ]
  },
  {
    "id": "ch4-continual-continuous",
    "chapterId": "ch4",
    "orderIndex": 59,
    "contrastWords": [
      "continuous",
      "continual"
    ],
    "options": [
      "continuous",
      "continual"
    ],
    "mnemonic": "持续不断（完全不间断） ➡️ continuous　｜　频繁反复（断续重复） ➡️ continual",
    "memoryTipEn": "Continuous = without a break (one unbroken line); continual = again and again, with breaks (often annoying).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "continuous",
        "pos": "adj",
        "defEn": "without a break"
      },
      {
        "word": "continual",
        "pos": "adj",
        "defEn": "happening again and again"
      }
    ],
    "mistakes": [
      {
        "wrong": "We had continual rain for 48 hours without stopping.",
        "right": "We had continuous rain for 48 hours without stopping.",
        "note": "Never stopping → continuous.",
        "noteCn": "48 小时「一直未停」的雨是毫无中断的，应用 continuous。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-continual-continuous-s1",
        "template": "There was ___ rain for three days.",
        "answer": "continuous",
        "fullSentence": "There was continuous rain for three days.",
        "translationCn": "连续下了三天不间断的雨。",
        "contextLabel": "连续不停",
        "explanation": "强调像一条不断开的线那样毫无停歇，用 continuous。"
      },
      {
        "id": "ch4-continual-continuous-s2",
        "template": "I'm tired of your ___ complaints.",
        "answer": "continual",
        "fullSentence": "I'm tired of your continual complaints.",
        "translationCn": "我受够了你没完没了的抱怨。",
        "contextLabel": "反复频繁",
        "explanation": "强调隔三岔五一再发生（常带厌烦感），用 continual。"
      }
    ]
  },
  {
    "id": "ch4-effective-efficient",
    "chapterId": "ch4",
    "orderIndex": 60,
    "contrastWords": [
      "effective",
      "efficient"
    ],
    "options": [
      "effective",
      "efficient"
    ],
    "mnemonic": "有效果的（达成目标） ➡️ effective　｜　高效率的（省时省资源） ➡️ efficient",
    "memoryTipEn": "Effective = gets the result you want; efficient = does it without wasting time, money or energy.",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "effective",
        "pos": "adj",
        "defEn": "producing the result you want"
      },
      {
        "word": "efficient",
        "pos": "adj",
        "defEn": "working well without waste"
      }
    ],
    "mistakes": [
      {
        "wrong": "This engine is very effective – it uses little fuel.",
        "right": "This engine is very efficient – it uses little fuel.",
        "note": "Little waste → efficient.",
        "noteCn": "强调耗油少、资源利用率高要用 efficient，effective 侧重「有效果」。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "形近形容词",
    "sentences": [
      {
        "id": "ch4-effective-efficient-s1",
        "template": "This medicine is very ___.",
        "answer": "effective",
        "fullSentence": "This medicine is very effective.",
        "translationCn": "这种药非常有效。",
        "contextLabel": "产生疗效",
        "explanation": "强调能达到预期效果、管用，用 effective。"
      },
      {
        "id": "ch4-effective-efficient-s2",
        "template": "An ___ engine uses less fuel.",
        "answer": "efficient",
        "fullSentence": "An efficient engine uses less fuel.",
        "translationCn": "高效的发动机耗油更少。",
        "contextLabel": "节能高效",
        "explanation": "强调投入少、不浪费燃料或时间的高效能，用 efficient。"
      }
    ]
  },
  {
    "id": "ch4-imply-infer",
    "chapterId": "ch4",
    "orderIndex": 61,
    "contrastWords": [
      "imply",
      "infer"
    ],
    "options": [
      "implying",
      "inferred"
    ],
    "mnemonic": "说话人「暗指/暗示」 ➡️ imply　｜　听话人「推断/听出」 ➡️ infer",
    "memoryTipEn": "The speaker implies; the listener infers. Meaning goes out of the speaker and into the listener.",
    "posPattern": "v ↔ v",
    "wordProfiles": [
      {
        "word": "imply",
        "pos": "v",
        "defEn": "suggest without saying directly"
      },
      {
        "word": "infer",
        "pos": "v",
        "defEn": "reach a conclusion"
      }
    ],
    "mistakes": [
      {
        "wrong": "Are you inferring that I'm lying?",
        "right": "Are you implying that I'm lying?",
        "note": "The speaker suggests → imply.",
        "noteCn": "说话人言外之意去「暗示」要用 imply，听话人去「推测」才用 infer。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "视角动词",
    "sentences": [
      {
        "id": "ch4-imply-infer-s1",
        "template": "Are you ___ that I'm lying?",
        "answer": "implying",
        "fullSentence": "Are you implying that I'm lying?",
        "translationCn": "你是在暗示我撒谎吗？",
        "contextLabel": "说者暗示",
        "explanation": "主语 you 是说话人，话里有话地暗指，用 imply（implying）。"
      },
      {
        "id": "ch4-imply-infer-s2",
        "template": "From his tone, I ___ that he was angry.",
        "answer": "inferred",
        "fullSentence": "From his tone, I inferred that he was angry.",
        "translationCn": "从他的语气里，我推断出他生气了。",
        "contextLabel": "听者推断",
        "explanation": "主语 I 根据对方语气推理得出结论，用 infer（过去式 inferred）。"
      }
    ]
  },
  {
    "id": "ch4-altogether-all-together",
    "chapterId": "ch4",
    "orderIndex": 62,
    "contrastWords": [
      "altogether",
      "all together"
    ],
    "options": [
      "altogether",
      "all together"
    ],
    "mnemonic": "总共/完全（副词连写） ➡️ altogether　｜　所有人一起（可拆开） ➡️ all together",
    "memoryTipEn": "Altogether = in total; completely; all together = everyone at once (you can split it: we all went together).",
    "posPattern": "adv ↔ phrase",
    "wordProfiles": [
      {
        "word": "altogether",
        "pos": "adv",
        "defEn": "in total; completely"
      },
      {
        "word": "all together",
        "pos": "phrase",
        "defEn": "everyone at once"
      }
    ],
    "mistakes": [
      {
        "wrong": "That will be 30 dollars all together.",
        "right": "That will be 30 dollars altogether.",
        "note": "In total → altogether.",
        "noteCn": "算账表示「总计 30 美元」要用连写的 altogether。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "连写分写",
    "sentences": [
      {
        "id": "ch4-altogether-all-together-s1",
        "template": "That's 50 dollars ___.",
        "answer": "altogether",
        "fullSentence": "That's 50 dollars altogether.",
        "translationCn": "总共是 50 美元。",
        "contextLabel": "总计金额",
        "explanation": "表示「总计、一共」（in total），连写为 altogether。"
      },
      {
        "id": "ch4-altogether-all-together-s2",
        "template": "Let's sing ___ now.",
        "answer": "all together",
        "fullSentence": "Let's sing all together now.",
        "translationCn": "现在大家一起唱吧。",
        "contextLabel": "全体一起",
        "explanation": "表示「全体共同、一块儿」，分开写 all together。"
      }
    ]
  },
  {
    "id": "ch4-alive-live",
    "chapterId": "ch4",
    "orderIndex": 63,
    "contrastWords": [
      "alive",
      "live"
    ],
    "options": [
      "alive",
      "live"
    ],
    "mnemonic": "只放系动词后作表语 ➡️ alive　｜　放名词前作定语/直播 ➡️ live",
    "memoryTipEn": "Alive goes after a verb (is alive); live /laɪv/ goes before a noun (live fish, live music).",
    "posPattern": "adj ↔ adj",
    "wordProfiles": [
      {
        "word": "alive",
        "pos": "adj",
        "defEn": "not dead (after a verb)"
      },
      {
        "word": "live",
        "pos": "adj",
        "defEn": "living (before a noun); broadcast now"
      }
    ],
    "mistakes": [
      {
        "wrong": "They sell alive crabs at the market.",
        "right": "They sell live crabs at the market.",
        "note": "Before a noun → live.",
        "noteCn": "alive 是表语形容词，不能直接放在名词 crabs 前面修饰，必须改用 live。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "表语与定语",
    "sentences": [
      {
        "id": "ch4-alive-live-s1",
        "template": "Is the fish still ___?",
        "answer": "alive",
        "fullSentence": "Is the fish still alive?",
        "translationCn": "这条鱼还活着吗？",
        "contextLabel": "系动词后表语",
        "explanation": "置于系动词 is 后作表语表示「活着的」，用 alive。"
      },
      {
        "id": "ch4-alive-live-s2",
        "template": "They sell ___ fish at the market.",
        "answer": "live",
        "fullSentence": "They sell live fish at the market.",
        "translationCn": "他们在市场上卖活鱼。",
        "contextLabel": "名词前定语",
        "explanation": "置于名词 fish 前作前置定语表示「活的」，用 live（/laɪv/）。"
      }
    ]
  },
  {
    "id": "ch4-damage-harm",
    "chapterId": "ch4",
    "orderIndex": 64,
    "contrastWords": [
      "damage",
      "harm"
    ],
    "options": [
      "damage",
      "harm"
    ],
    "mnemonic": "多指物体/设施受损（不可数） ➡️ damage　｜　多指对人/健康的伤害（no harm in） ➡️ harm",
    "memoryTipEn": "Damage is mostly for things (buildings, roads); harm is mostly for people and health (there's no harm in…).",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "damage",
        "pos": "n",
        "defEn": "physical harm to things"
      },
      {
        "word": "harm",
        "pos": "n",
        "defEn": "injury or hurt"
      }
    ],
    "mistakes": [
      {
        "wrong": "The flood caused many damages.",
        "right": "The flood caused a lot of damage.",
        "note": "damage (harm) is uncountable.",
        "noteCn": "damage 表示「损坏」时不可数，不能说 many damages（复数 damages 专指「赔偿金」）。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "名词辨析",
    "sentences": [
      {
        "id": "ch4-damage-harm-s1",
        "template": "The storm caused serious ___ to roads.",
        "answer": "damage",
        "fullSentence": "The storm caused serious damage to roads.",
        "translationCn": "暴风雨对道路造成了严重损坏。",
        "contextLabel": "物体受损",
        "explanation": "指道路、建筑等实物遭受物理破坏，用不可数名词 damage。"
      },
      {
        "id": "ch4-damage-harm-s2",
        "template": "There's no ___ in asking.",
        "answer": "harm",
        "fullSentence": "There's no harm in asking.",
        "translationCn": "问一下又没坏处。",
        "contextLabel": "无害习惯语",
        "explanation": "固定表达 There's no harm in doing sth，多指对人或利益的损害，用 harm。"
      }
    ]
  },
  {
    "id": "ch4-almost-most",
    "chapterId": "ch4",
    "orderIndex": 65,
    "contrastWords": [
      "almost",
      "most"
    ],
    "options": [
      "Almost",
      "Most"
    ],
    "mnemonic": "副词「几乎」（后接 all/every/no） ➡️ almost　｜　限定词「大多数」（直接接名词） ➡️ most",
    "memoryTipEn": "Almost = nearly, goes with all/every/no/always; most + noun = the majority (most students).",
    "posPattern": "adv ↔ det",
    "wordProfiles": [
      {
        "word": "almost",
        "pos": "adv",
        "defEn": "nearly"
      },
      {
        "word": "most",
        "pos": "det",
        "defEn": "the majority of"
      }
    ],
    "mistakes": [
      {
        "wrong": "Almost students like music.",
        "right": "Most students like music. / Almost all students like music.",
        "note": "almost can't go directly before a noun.",
        "noteCn": "almost 是副词，不能直接修饰名词 students，需改用 Most students 或 Almost all students。"
      }
    ],
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "副词与限定词",
    "sentences": [
      {
        "id": "ch4-almost-most-s1",
        "template": "___ all students passed.",
        "answer": "Almost",
        "fullSentence": "Almost all students passed.",
        "translationCn": "几乎所有学生都通过了。",
        "contextLabel": "修饰 all",
        "explanation": "后接限定词 all（Almost all students），副词修饰限定词用 Almost。"
      },
      {
        "id": "ch4-almost-most-s2",
        "template": "___ students passed.",
        "answer": "Most",
        "fullSentence": "Most students passed.",
        "translationCn": "大多数学生都通过了。",
        "contextLabel": "直接修饰名词",
        "explanation": "直接放在名词 students 前表「绝大多数」，用 Most。"
      }
    ]
  },
  {
    "id": "ch4-percent-percentage",
    "chapterId": "ch4",
    "orderIndex": 66,
    "contrastWords": [
      "percent",
      "percentage"
    ],
    "options": [
      "percent",
      "percentage"
    ],
    "mnemonic": "紧跟具体数字（20 percent） ➡️ percent　｜　无具体数字表「比例」 ➡️ percentage",
    "memoryTipEn": "With a number → percent (20 percent); without a number → percentage (a high percentage of…).",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "percent",
        "pos": "n",
        "defEn": "out of a hundred (with a number)"
      },
      {
        "word": "percentage",
        "pos": "n",
        "defEn": "a proportion, without a number"
      }
    ],
    "mistakes": [
      {
        "wrong": "The percent of students who passed rose.",
        "right": "The percentage of students who passed rose.",
        "note": "No number → percentage.",
        "noteCn": "没有具体数字、泛指「通过率/比例」时必须用 percentage。"
      }
    ],
    "relatedLesson": "数字与数据表达 (numbers-data-language)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "数据表达",
    "sentences": [
      {
        "id": "ch4-percent-percentage-s1",
        "template": "Sales rose by 20 ___.",
        "answer": "percent",
        "fullSentence": "Sales rose by 20 percent.",
        "translationCn": "销售额增长了 20%。",
        "contextLabel": "搭配数字",
        "explanation": "前面有具体数字 20，表示百分之几用 percent。"
      },
      {
        "id": "ch4-percent-percentage-s2",
        "template": "The ___ of women in work increased.",
        "answer": "percentage",
        "fullSentence": "The percentage of women in work increased.",
        "translationCn": "职场女性的比例上升了。",
        "contextLabel": "泛指比例",
        "explanation": "前面无具体数字，表示「……的百分比/比例」用 percentage。"
      }
    ]
  },
  {
    "id": "ch4-people-person",
    "chapterId": "ch4",
    "orderIndex": 67,
    "contrastWords": [
      "person",
      "people"
    ],
    "options": [
      "person",
      "people"
    ],
    "mnemonic": "单数「一个人」 ➡️ person　｜　复数「人们」（本身已复数） ➡️ people",
    "memoryTipEn": "Person = one; people = more than one and already plural (people are). Peoples means 'nations'.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "person",
        "pos": "n",
        "defEn": "one human"
      },
      {
        "word": "people",
        "pos": "n",
        "defEn": "more than one person"
      }
    ],
    "mistakes": [
      {
        "wrong": "There are many peoples in the room.",
        "right": "There are many people in the room.",
        "note": "people is already plural.",
        "noteCn": "people 本身已经是复数，不可再加 s 写成 many peoples（peoples 意为「各民族」）。"
      }
    ],
    "relatedLesson": "名词复数规则 (noun-plurals)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "单复数陷阱",
    "sentences": [
      {
        "id": "ch4-people-person-s1",
        "template": "Only one ___ was late.",
        "answer": "person",
        "fullSentence": "Only one person was late.",
        "translationCn": "只有一个人迟到了。",
        "contextLabel": "单数个体",
        "explanation": "数词 one 修饰单数个体，用 person。"
      },
      {
        "id": "ch4-people-person-s2",
        "template": "Many ___ are waiting.",
        "answer": "people",
        "fullSentence": "Many people are waiting.",
        "translationCn": "有很多人在等。",
        "contextLabel": "复数人群",
        "explanation": "many 后接复数，people 本身即为复数，用 people。"
      }
    ]
  },
  {
    "id": "ch4-nature-the-nature",
    "chapterId": "ch4",
    "orderIndex": 68,
    "contrastWords": [
      "nature",
      "the environment"
    ],
    "options": [
      "nature",
      "the environment"
    ],
    "mnemonic": "泛指大自然（不加 the） ➡️ nature　｜　自然环境（必加 the） ➡️ the environment",
    "memoryTipEn": "Nature (the natural world) takes no the; the environment always takes the.",
    "posPattern": "n ↔ n",
    "wordProfiles": [
      {
        "word": "nature",
        "pos": "n",
        "defEn": "the natural world"
      },
      {
        "word": "the environment",
        "pos": "n",
        "defEn": "the natural world around us"
      }
    ],
    "mistakes": [
      {
        "wrong": "We must protect the nature.",
        "right": "We must protect nature.",
        "note": "Nature in general → no the.",
        "noteCn": "泛指「大自然」时 nature 前不可加 the，应说 protect nature。"
      }
    ],
    "relatedLesson": "冠词用法 (articles)",
    "sourceName": "Lexkite Confused Words Dataset v1.1.0 (CC BY 4.0)",
    "tag": "冠词陷阱",
    "sentences": [
      {
        "id": "ch4-nature-the-nature-s1",
        "template": "We should protect ___.",
        "answer": "nature",
        "fullSentence": "We should protect nature.",
        "translationCn": "我们应该保护大自然。",
        "contextLabel": "泛指自然不加冠词",
        "explanation": "泛指「大自然」时 nature 前不加定冠词 the，直接用 nature。"
      },
      {
        "id": "ch4-nature-the-nature-s2",
        "template": "Plastic harms ___.",
        "answer": "the environment",
        "fullSentence": "Plastic harms the environment.",
        "translationCn": "塑料会危害环境。",
        "contextLabel": "固定加 the",
        "explanation": "指我们赖以生存的自然环境，固定带定冠词 the environment。"
      }
    ]
  }
];
