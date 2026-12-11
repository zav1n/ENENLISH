// Auto-migrated from scripts/spoken-phrases-part{1,2}.mjs (500 curated spoken phrases in 8 chapters)
import type { SeedCourse } from '../types';
import { compileCuratedSentence } from './curriculumBulk';

interface SpokenPhraseLessonPack {
  id: string;
  title: string;
  description: string;
  items: Array<[en: string, cn: string, tip: string]>;
}

const SPOKEN_PHRASE_LESSONS: SpokenPhraseLessonPack[] = [
  {
    "id": "lesson-phrases-1",
    "title": "一、日常回复与高频衔接",
    "description": "稍后回复、没关系、顺便说一句、说实话等 70 组日常高频缓冲与衔接短语",
    "items": [
      [
        "Let me check my schedule and get back to you this afternoon.",
        "我查一下日程，今天下午回复你。",
        "核心短语：get back to you（稍后回复你；回头联系你）｜需要核实信息或暂不表态时最地道的礼貌缓冲语。"
      ],
      [
        "I'm not quite sure if the store is still open.",
        "我不太确定这家店还开不开门。",
        "核心短语：not quite sure（不太确定；说不太准）｜比 I don't know 更委婉自然，口语和工作聊天极常用。"
      ],
      [
        "That actually makes a lot of sense now.",
        "这么一说确实很有道理。",
        "核心短语：make sense（有道理；说得通；听懂了）｜常说 That makes sense 或 Does that make sense? 确认对方听懂。"
      ],
      [
        "You're tired after a long flight, fair enough, let's meet tomorrow.",
        "坐那么久飞机累了，也对，那我们明天见吧。",
        "核心短语：fair enough（有道理；行吧；也对）｜表示理解并接受对方理由，不带情绪，聊天神器。"
      ],
      [
        "Dinner at seven? Sounds good to me!",
        "七点吃晚饭？我觉得没问题！",
        "核心短语：sounds good（听起来不错；好的没问题）｜日常答应提议最自然的说法，比 OK 更有温度。"
      ],
      [
        "Sorry I'm five minutes late! No worries at all.",
        "抱歉迟到了五分钟！——完全没关系。",
        "核心短语：no worries（没关系；别客气；小事一桩）｜既能回应道歉，也能回应感谢，美澳英日常通用。"
      ],
      [
        "Are you coming to the party tonight? For sure!",
        "你今晚来派对吗？——必须去！",
        "核心短语：for sure（当然；肯定；那是必须的）｜口语中替代 definitely / certainly 的超级高频短语。"
      ],
      [
        "By the way, did you see the message from Alex?",
        "对了，你看到 Alex 发的消息了吗？",
        "核心短语：by the way（顺便说一句；对了）｜聊天切换话题最顺滑的过渡语，发消息常缩写为 BTW。"
      ],
      [
        "To be honest, I wasn't expecting it to rain today.",
        "老实说，我没料到今天会下雨。",
        "核心短语：to be honest（老实说；说实话）｜引出真实看法前做铺垫，发消息常缩写为 TBH。"
      ],
      [
        "As a matter of fact, I just finished reading that book yesterday.",
        "事实上，我昨天刚读完那本书。",
        "核心短语：as a matter of fact（事实上；其实）｜用来补充说明或温和纠正对方，语气很地道。"
      ],
      [
        "I'm kind of hungry, want to grab something quick?",
        "我有点饿了，要不要随便吃点什么？",
        "核心短语：kind of（有点儿；算是吧；某种程度上）｜口语连读常听起来像 kinda，用来柔化语气。"
      ],
      [
        "It's sort of like a mix between tea and lemonade.",
        "它有点像茶和柠檬水的混合饮品。",
        "核心短语：sort of（有点；差不多；算是）｜和 kind of 几乎互换，描述不太精确的感觉很自然。"
      ],
      [
        "It's pricey, I mean, it's good quality, just not cheap.",
        "有点贵——我是说质量确实好，就是不便宜。",
        "核心短语：I mean（我的意思是；我是说）｜母语者最常用的口语填充与解释词。"
      ],
      [
        "You know what? Let's just take the afternoon off.",
        "你知道吗？咱们干脆下午请个假吧。",
        "核心短语：you know what（你知道吗；说真的）｜引出突然的想法或决定时极具感染力。"
      ],
      [
        "Long story short, we missed the train and ended up taking a cab.",
        "长话短说，我们没赶上火车，最后打了车。",
        "核心短语：long story short（长话短说；简而言之）｜讲完一堆细节想快速收尾时非常好用。"
      ],
      [
        "Speaking of coffee, have you tried that new cafe downstairs?",
        "说到咖啡，你试过楼下那家新开的咖啡馆吗？",
        "核心短语：speaking of（说到……；提起……）｜顺着对方的话自然延展新话题的必备过渡。"
      ],
      [
        "In other words, we need to launch before Friday.",
        "换句话说，我们必须在周五前上线。",
        "核心短语：in other words（换句话说；也就是说）｜帮对方提炼重点或把复杂内容讲清楚。"
      ],
      [
        "At the end of the day, your health matters most.",
        "说到底，你的健康才是最重要的。",
        "核心短语：at the end of the day（归根结底；说到底）｜做总结陈词时非常有分量，口语与职场通用。"
      ],
      [
        "Believe it or not, I learned to cook during lockdown.",
        "信不信由你，我是在居家期间学会做饭的。",
        "核心短语：believe it or not（信不信由你）｜制造一点小悬念，吸引听众注意力。"
      ],
      [
        "You stayed up till three? No wonder you look exhausted.",
        "你熬到三点？难怪你看起来这么累。",
        "核心短语：no wonder（难怪；怪不得）｜听到原因后恍然大悟的自然反应。"
      ],
      [
        "Actually, never mind, I just found my keys.",
        "算了没事了，我刚找到钥匙了。",
        "核心短语：never mind（算了；没关系；不用管了）｜找回东西或不想再解释某件小事时说。"
      ],
      [
        "Thai food or Italian? It's totally up to you.",
        "吃泰餐还是意餐？完全由你决定。",
        "核心短语：up to you（看你；你决定就好）｜把选择权轻松交给对方，加 totally 更友好。"
      ],
      [
        "Good point, we should definitely back up the files first.",
        "说得对，我们确实应该先备份文件。",
        "核心短语：good point（说得对；这点很有道理）｜讨论问题时迅速肯定对方想法。"
      ],
      [
        "I'm ready for the weekend already. Same here!",
        "我已经迫不及待想过周末了。——我也是！",
        "核心短语：same here（我也是；同感）｜比 Me too 更有地道口语感，尤其用于共鸣感受。"
      ],
      [
        "Did you enjoy the movie? Not really, it was a bit slow.",
        "你喜欢那部电影吗？——不算很喜欢，节奏有点慢。",
        "核心短语：not really（也不算；其实没有；不太想）｜比生硬的 No 委婉很多，避免让对话冷场。"
      ],
      [
        "Do we have to bring our laptops? I guess so.",
        "我们得带笔记本电脑吗？——大概得带吧。",
        "核心短语：I guess so（我想是吧；大概吧）｜带有轻微不确定或勉强同意的语气。"
      ],
      [
        "Will the traffic clear up by six? I doubt it.",
        "六点前堵车能缓解吗？——我看悬。",
        "核心短语：I doubt it（我表示怀疑；估计悬）｜简洁地道地表达“大概率不会”。"
      ],
      [
        "Thanks for helping me move! You bet!",
        "谢谢帮我搬家！——小意思，别客气！",
        "核心短语：you bet（当然；没问题；别客气）｜美式口语高频表达，既可答谢也可表肯定。"
      ],
      [
        "Mind if I open the window? Go ahead!",
        "介意我开下窗吗？——请便！",
        "核心短语：go ahead（请便；继续说；你先请）｜视频会议打断后请对方先说，也常说 Sorry, go ahead。"
      ],
      [
        "I'm skipping dessert tonight. Suit yourself, more cake for me!",
        "我今晚不吃甜点了。——随你，那蛋糕归我了！",
        "核心短语：suit yourself（随你便吧；按你喜欢的来）｜熟人之间半开玩笑说“随你”，对上司慎用。"
      ],
      [
        "Sorry about the delay. All good, take your time.",
        "抱歉耽搁了。——没事没事，慢慢来。",
        "核心短语：all good（都挺好的；没事了；没问题）｜现代美语短信和口语里极高频的安抚回复。"
      ],
      [
        "Oh, my bad, I sent you the old link.",
        "哎呀我的错，我发成旧链接了。",
        "核心短语：my bad（我的错；不好意思怪我都）｜承认无伤大雅的小失误时超轻松自然。"
      ],
      [
        "I forgot to bring the charger. No biggie, I have a spare.",
        "我忘带充电器了。——小事，我有备用的。",
        "核心短语：no biggie（小事一桩；没什么大不了）｜no big deal 的轻松口语缩写版，朋友间常用。"
      ],
      [
        "Could you send over the slides? You got it!",
        "能把幻灯片发一下吗？——没问题！",
        "核心短语：you got it（没问题；包在我身上）｜答应别人帮忙时显得干脆又热心。"
      ],
      [
        "Will you be on time tomorrow? You can count on it.",
        "明天你会准时到吗？——放心吧，绝对准时。",
        "核心短语：count on it（放心吧；绝对靠谱）｜比 I promise 更口语化的保证方式。"
      ],
      [
        "The package finally arrived intact. What a relief!",
        "包裹终于完好无损地到了，真是松了口气！",
        "核心短语：what a relief（真是松了一口气）｜表达如释重负时最直接的情感句。"
      ],
      [
        "The humidity this week is unbearable. Tell me about it!",
        "这周湿气重得受不了。——可不是嘛！",
        "核心短语：tell me about it（可不是嘛；谁说不是呢）｜字面不是让你讲给我听，而是“我太有同感了”！"
      ],
      [
        "He finished a marathon at sixty? No kidding!",
        "他六十岁跑完了马拉松？真的假的！",
        "核心短语：no kidding（真的假的；可不是嘛）｜升调表惊讶“真的假的”，降调表强烈认同。"
      ],
      [
        "The flight got delayed again? Are you kidding me?",
        "航班又延误了？有没有搞错啊？",
        "核心短语：are you kidding me（你在开玩笑吧；不会吧）｜吐槽意外状况或惊喜时都会用到，看语气区分。"
      ],
      [
        "Are you free this Sunday? That depends on the weather.",
        "你这周日有空吗？——那得看天气情况。",
        "核心短语：that depends（那得看情况）｜完整说 It depends 或 That depends，避免说 Look situation。"
      ],
      [
        "Bring a light jacket just in case it gets chilly.",
        "带件薄外套吧，以防万一晚上变凉。",
        "核心短语：just in case（以防万一；免得万一）｜出游、备份、工作提醒都超级常用。"
      ],
      [
        "For the most part, the transition went smoothly.",
        "大体上来说，这次过渡非常顺利。",
        "核心短语：for the most part（大体上；基本上；大多数情况下）｜客观评价事物时既准确又留有余地。"
      ],
      [
        "How's the new job going? So far, so good!",
        "新工作怎么样？——目前为止一切顺利！",
        "核心短语：so far so good（目前为止一切顺利）｜被问近期进展时的经典满分回答。"
      ],
      [
        "Can I bring a friend along? By all means!",
        "我可以带个朋友一起来吗？——当然可以！",
        "核心短语：by all means（当然可以；务必请便）｜比 Sure 更礼貌热情的肯定答复。"
      ],
      [
        "Think it'll snow in July? Not a chance.",
        "你觉得七月会下雪吗？——绝不可能。",
        "核心短语：not a chance（没门；绝不可能）｜干脆否定某种可能性，语气鲜明。"
      ],
      [
        "We're more or less done with the renovation.",
        "我们装修差不多完工了。",
        "核心短语：more or less（或多或少；差不多；大致上）｜不想给出精确数字或绝对结论时很顺口。"
      ],
      [
        "In a way, losing that match made the team stronger.",
        "从某种意义上说，输掉那场比赛让球队更强了。",
        "核心短语：in a way（在某种程度上；从某种意义上说）｜提出另一种温和视角时的绝佳开场。"
      ],
      [
        "On second thought, let's take the subway instead of driving.",
        "转念一想，我们还是坐地铁别开车了。",
        "核心短语：on second thought（转念一想；仔细想想还是算了）｜临时改变主意时极自然的一句话。"
      ],
      [
        "Come to think of it, I haven't seen Mark all week.",
        "经你这么一说，我好像整周都没见到 Mark 了。",
        "核心短语：come to think of it（仔细一想；经你这么一说）｜聊天中途突然想起某件事时的地道衔接。"
      ],
      [
        "For what it's worth, I think you handled it really well.",
        "不管你觉得有没有用，我觉得你处理得特别好。",
        "核心短语：for what it's worth（不管有没有用（仅供参考））｜提建议或安慰人时显得谦虚不强加于人。"
      ],
      [
        "If you ask me, the original version was much better.",
        "要我说的话，原版好得多。",
        "核心短语：if you ask me（要我说的话；依我看）｜比 In my opinion 更有日常口语的鲜活感。"
      ],
      [
        "As far as I know, the meeting is still at ten.",
        "据我所知，会议还是十点开。",
        "核心短语：as far as I know（据我所知）｜保护自己不说满，职场群聊常缩写为 AFAIK。"
      ],
      [
        "Now that you mention it, the room does feel a bit cold.",
        "你这么一提，这房间确实有点冷。",
        "核心短语：now that you mention it（你这么一提我才想起来）｜承接对方观察并表示认同的黄金短语。"
      ],
      [
        "That reminds me, I need to pay the electric bill today.",
        "这提醒了我，我今天得交电费。",
        "核心短语：that reminds me（这提醒了我；说到这儿我想起来了）｜聊着聊着突然想起待办事项时脱口而出。"
      ],
      [
        "Off the top of my head, I'd say it costs around fifty bucks.",
        "凭印象说，大概五十美元左右吧。",
        "核心短语：off the top of my head（凭直觉/一时想到的（没查资料））｜被突然问到细节时，先声明是估算值。"
      ],
      [
        "Commuting two hours a day is draining. I hear you.",
        "每天通勤两小时太耗人了。——我太懂你了。",
        "核心短语：I hear you（我懂你；我明白你的意思）｜传递共情和倾听感，比 I understand 更有温度。"
      ],
      [
        "I finally got my driver's license! Good for you!",
        "我终于拿到驾照了！——真替你高兴！",
        "核心短语：good for you（真替你高兴；干得漂亮）｜注意语气要真诚上扬，否则平淡语气会像反讽。"
      ],
      [
        "They closed our favorite ramen shop. Oh, that's a shame.",
        "我们最爱的那家拉面店关门了。——哎呀，真可惜。",
        "核心短语：that's a shame（真可惜；太遗憾了）｜表示惋惜时最自然的回应，也可说 What a shame。"
      ],
      [
        "Our vacation plans are still up in the air.",
        "我们的度假计划还没定下来呢。",
        "核心短语：it's up in the air（还没定下来；悬而未决）｜形容事情尚未敲定，画面感很强。"
      ],
      [
        "Why did the printer stop working again? Beats me!",
        "打印机怎么又坏了？——可把我问住了！",
        "核心短语：beats me（我哪知道啊；可把我问住了）｜比 I don't know 俏皮地道的熟人口语。"
      ],
      [
        "She's going to ace the interview, no doubt.",
        "她肯定能轻松拿下这场面试，毫无疑问。",
        "核心短语：no doubt（毫无疑问；那肯定）｜干脆利落地表达极高把握。"
      ],
      [
        "Tacos, sushi, pasta, you name it, that food hall has it.",
        "塔可、寿司、意面，凡是你能想到的那家美食城都有。",
        "核心短语：you name it（凡是你能想到的应有尽有）｜列举完两三项后用它收尾，瞬间显得词汇丰富。"
      ],
      [
        "Sooner or later, the truth always comes out.",
        "真相迟早会水落石出的。",
        "核心短语：sooner or later（迟早；早晚有一天）｜谈趋势或结果时高频出现。"
      ],
      [
        "I still like to play video games once in a while.",
        "我偶尔还是喜欢打打电子游戏。",
        "核心短语：once in a while（偶尔；隔三差五）｜比 sometimes 更具画面感和节奏感。"
      ],
      [
        "Every now and then we drive out to the coast for brunch.",
        "我们时不时会开车去海边吃早午餐。",
        "核心短语：every now and then（时不时地；偶尔）｜与 once in a while 互换，口语非常地道。"
      ],
      [
        "I'm a bit tied up at the moment, can I call you back?",
        "我这会儿有点忙，待会儿回你电话行吗？",
        "核心短语：at the moment（目前；眼下；这会儿）｜比 now 更柔和礼貌，常用于解释当前状态。"
      ],
      [
        "The pizza takes twenty minutes; in the meantime, let's pick a movie.",
        "披萨还要二十分钟，趁这工夫咱们挑部电影吧。",
        "核心短语：in the meantime（与此同时；在此期间）｜安排等待间隙的活动时最好用。"
      ],
      [
        "After ten years abroad, she moved back home for good.",
        "在国外十年后，她彻底搬回家乡定居了。",
        "核心短语：for good（永久地；彻底地；一劳永逸）｜不是“为了好”，而是“永久地”，极易误解的高频短语！"
      ],
      [
        "A heavy thunderstorm rolled in out of nowhere.",
        "一场大雷雨毫无征兆地袭来了。",
        "核心短语：out of nowhere（突然冒出来；毫无征兆地）｜描述突发事件时非常生动。"
      ],
      [
        "That's hands down the best coffee in the neighborhood.",
        "这绝对是附近最好喝的咖啡，毫无悬念。",
        "核心短语：hands down（毫无悬念地；绝对是）｜表达“第一名、完胜”时的地道加强语。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-2",
    "title": "二、职场沟通与团队协作",
    "description": "对齐共识、碰头跟进、收尾复盘、接手推进等 65 组外企职场高频表达",
    "items": [
      [
        "Let's do a quick sync so everyone is on the same page.",
        "咱们快速对一下，确保大家信息同步。",
        "核心短语：on the same page（达成共识；步调一致；想法同步）｜开会和发 Slack/邮件最常出现的职场黄金短语。"
      ],
      [
        "Just wanted to touch base before our client call tomorrow.",
        "就是想在明天客户电话前和你简单碰一下。",
        "核心短语：touch base（简单沟通一下；碰个头联系下）｜美式职场高频词，表示轻松简短的跟进。"
      ],
      [
        "Please loop me in once the design team replies.",
        "设计团队回复后请把我也拉进群/抄送我。",
        "核心短语：loop me in（把我拉进讨论/邮件里；带我一个）｜协作时请求同步进展，也可说 keep me in the loop。"
      ],
      [
        "Sounds like a solid plan, keep me posted on how it goes.",
        "听起来方案很稳，有进展随时告诉我。",
        "核心短语：keep me posted（有进展随时告诉我；保持同步）｜结尾句神器，比 Tell me the result 自然十倍。"
      ],
      [
        "Don't panic, we'll figure it out together.",
        "别慌，我们一起想办法解决。",
        "核心短语：figure it out（想办法解决；搞清楚；弄明白）｜生活和工作都能用的万能短语。"
      ],
      [
        "We have five minutes left, so let's wrap up.",
        "只剩五分钟了，咱们来收个尾吧。",
        "核心短语：wrap up（收尾；结束（会议或任务））｜结束会议或完成一天工作时的经典表达。"
      ],
      [
        "Thanks for setting this up, I can take it from here.",
        "谢谢帮忙搭好框架，后面交给我来接手就行。",
        "核心短语：take it from here（剩下的交给我来接手）｜交接任务时显得专业又靠谱。"
      ],
      [
        "Just a quick heads up: the server will restart at noon.",
        "提前提醒一下：服务器中午会重启。",
        "核心短语：heads up（提前打个招呼；预先提醒一下）｜作为名词用 Just a heads up，发通知超好用。"
      ],
      [
        "We've fixed all the bugs, let's call it a day!",
        "Bug 都修完了，今天就收工吧！",
        "核心短语：call it a day（今天就到这儿吧；收工）｜下班前招呼同事一起结束工作时最常用。"
      ],
      [
        "I'll follow up with the vendor by tomorrow morning.",
        "我明天上午前会再跟供应商跟进一下。",
        "核心短语：follow up（跟进；后续联系确认）｜作动词 follow up with sb / on sth，职场必会。"
      ],
      [
        "Thanks for flagging that, it's already on my radar.",
        "谢谢提醒，这件事我已经记在心上了。",
        "核心短语：on my radar（我心里有数；已经在关注了）｜礼貌回应别人提醒你某件事，显得掌控全局。"
      ],
      [
        "Let's circle back to the budget after we review the timeline.",
        "咱们看完时间表再回头讨论预算。",
        "核心短语：circle back（回头再讨论；稍后回来跟进）｜会议跑偏或暂时没答案时优雅搁置的话术。"
      ],
      [
        "I'm glad you brought up the mobile layout issue.",
        "很高兴你提到了移动端排版的问题。",
        "核心短语：bring up（提出（话题/问题）；顺便提起）｜开会肯定别人提出好问题时高频使用。"
      ],
      [
        "Could you walk me through how the checkout flow works?",
        "你能带我过一遍结账流程是怎么跑的吗？",
        "核心短语：walk me through（带我过一遍；详细讲讲流程）｜请教同事讲代码、讲 PPT 或讲方案的绝佳礼貌表达。"
      ],
      [
        "Feel free to reach out if you hit any blockers.",
        "如果遇到任何卡点，随时联系我。",
        "核心短语：reach out（联系某人；主动找某人沟通）｜现代职场几乎完全替代 contact 的高频表达。"
      ],
      [
        "Hey, can I quickly run an idea by you?",
        "嘿，我能快速找你听听一个想法的意见吗？",
        "核心短语：run it by you（找你过目/征求下你的意见）｜正式决定前先探口风、征求建议非常礼貌。"
      ],
      [
        "Let's play it safe and deploy on Tuesday morning instead.",
        "稳妥起见，我们还是周二早上再发布吧。",
        "核心短语：play it safe（稳妥起见；保险起见）｜做技术或商业权衡时非常自然的说法。"
      ],
      [
        "We can't afford to cut corners on security testing.",
        "安全测试上我们绝不能偷工减料。",
        "核心短语：cut corners（偷工减料；走捷径省事）｜强调质量底线时的地道习语。"
      ],
      [
        "I'll draft the outline today to get the ball rolling.",
        "我今天先把大纲草拟出来，让项目动起来。",
        "核心短语：get the ball rolling（启动起来；先开个头动起来）｜推动停滞任务启动的经典职场短语。"
      ],
      [
        "Great news, we finished phase one ahead of schedule.",
        "好消息，我们比原计划提前完成了第一阶段。",
        "核心短语：ahead of schedule（提前于计划；比预期快）｜汇报好进展时听着非常提气，反义是 behind schedule。"
      ],
      [
        "We're slightly behind schedule due to the API outage.",
        "由于接口故障，我们进度稍微落后了一点。",
        "核心短语：behind schedule（落后于进度；延期了）｜客观同步延期风险的标准说法。"
      ],
      [
        "Thanks so much for jumping on this call on short notice.",
        "非常感谢临时拉会你还能马上参加。",
        "核心短语：on short notice（临时通知；时间很紧）｜感谢别人救场或为临时安排致歉必用。"
      ],
      [
        "I'm tied up in back-to-back meetings until three.",
        "我一直到三点都被连轴转的会议占满了。",
        "核心短语：tied up（脱不开身；手头正忙着）｜比 I'm busy 更具体、更委婉地说明忙不过来。"
      ],
      [
        "I'm totally swamped with emails after the holiday.",
        "放完假回来，邮件多得我都处理不过来了。",
        "核心短语：swamped with（被……淹没；忙得不可开交）｜形容工作量极大时的形象口语。"
      ],
      [
        "I have four back-to-back interviews this morning.",
        "我今天上午有四场连轴转的面试。",
        "核心短语：back to back（连轴转的；一个接一个的）｜上班族吐槽会议/面试排太满时必备。"
      ],
      [
        "I'll be out of office next Monday and Tuesday.",
        "我下周一和周二休假不在岗。",
        "核心短语：out of office（休假中；不在岗）｜邮件和状态签名常缩写为 OOO。"
      ],
      [
        "Sarah will take over the weekly report while I'm away.",
        "我不在的时候由 Sarah 接手周报。",
        "核心短语：take over（接管；接手负责）｜分工交接最简明直接的动词短语。"
      ],
      [
        "Design is ready to hand off the specs to engineering.",
        "设计这边准备好把规范移交给研发了。",
        "核心短语：hand off（移交；把工作转交给下个环节）｜跨团队协作（设计→开发→测试）的标配词。"
      ],
      [
        "We just need to iron out a few edge cases before launch.",
        "上线前我们只需要把几个边界问题理顺就行。",
        "核心短语：iron out（解决小毛病；磨合顺畅）｜形容把皱巴巴的细节“熨平”，非常地道。"
      ],
      [
        "You totally nailed that presentation today!",
        "你今天那场演示简直太完美了！",
        "核心短语：nail it（完美搞定；表现超棒）｜夸奖同事或朋友发挥极佳时的超级高频词。"
      ],
      [
        "I can't believe we pulled it off in just two days!",
        "真不敢相信我们两天就把它搞定了！",
        "核心短语：pull it off（居然成功做成（难事））｜强调克服困难后达成目标的成就感。"
      ],
      [
        "Thanks for stepping up while Leo was out sick.",
        "谢谢你在 Leo 病假期间主动顶上。",
        "核心短语：step up（挺身而出；加把劲挑大梁）｜表扬团队成员主动担当时非常温暖。"
      ],
      [
        "If everyone pitches in, we'll finish before lunch.",
        "如果大家一起搭把手，午饭前就能搞定。",
        "核心短语：pitch in（搭把手；大家一起出份力）｜号召团队协作或共同分担任务时常用。"
      ],
      [
        "Take a real break this weekend so you don't burn out.",
        "这周末好好歇歇，别把自己累垮了。",
        "核心短语：burn out（精力耗尽；职业倦怠）｜提醒别过度加班时的贴心用语。"
      ],
      [
        "It's hard to keep up with all the new AI tools lately.",
        "最近的新 AI 工具多得都快跟不上了。",
        "核心短语：keep up with（跟上进度/节奏；不掉队）｜既可说跟上工作进度，也可说跟上行业资讯。"
      ],
      [
        "If we skip testing now, we'll fall behind later.",
        "如果现在跳过测试，后面反而会拖慢进度。",
        "核心短语：fall behind（落后；进度跟不上）｜提醒风险或自查进度时高频出现。"
      ],
      [
        "Who's taking notes for today's kickoff meeting?",
        "今天启动会谁来记会议纪要？",
        "核心短语：take notes（记笔记；做会议纪要）｜开会分工最常见的一句话。"
      ],
      [
        "Bear in mind that Friday is a public holiday.",
        "别忘了周五是法定节假日。",
        "核心短语：bear in mind（记住；别忘了考虑到）｜比 Remember 更稳重客观的提醒，也常说 keep in mind。"
      ],
      [
        "Keep in mind that prices don't include tax here.",
        "记住这边的标价是不含税的。",
        "核心短语：keep in mind（记住；留个心眼）｜日常与职场通用的温和提示语。"
      ],
      [
        "Let me double check the invoice before I send it.",
        "发之前我再仔细核对一遍账单。",
        "核心短语：double check（再仔细核对一遍）｜发重要文件或付款前必说，口语极常见。"
      ],
      [
        "We're waiting for legal to sign off on the contract.",
        "我们在等法务正式批准这份合同。",
        "核心短语：sign off on（签字批准；正式拍板同意）｜描述审批流程时的地道表达。"
      ],
      [
        "Can we push back the launch by one week?",
        "我们能把上线日期往后推一周吗？",
        "核心短语：push back（推迟；提出异议/拒绝不合理要求）｜既表示“往后推时间”，也表示“婉拒/反驳需求”。"
      ],
      [
        "They moved up our flight by two hours.",
        "他们把我们的航班提前了两小时。",
        "核心短语：move up（把日程提前）｜和 push back 正好是一对反义词。"
      ],
      [
        "I can slot in a quick fifteen-minute chat at four.",
        "我四点钟可以插空安排个十五分钟的快聊。",
        "核心短语：slot in（插空安排进去；挤出时间）｜日程很满但想挤时间见人时非常好用。"
      ],
      [
        "Read this summary doc to get up to speed quickly.",
        "看下这份摘要文档，能帮你快速了解最新进展。",
        "核心短语：get up to speed（快速熟悉情况；补齐背景信息）｜新人入职或请假归来后的标配表达。"
      ],
      [
        "We hit a small snag with the payment gateway.",
        "支付网关那边遇到了一个小卡点。",
        "核心短语：hit a snag（遇到小障碍/卡壳了）｜汇报问题时不夸大焦虑，显得专业冷静。"
      ],
      [
        "We decided to rebuild the mobile app from scratch.",
        "我们决定从零重构这个手机应用。",
        "核心短语：from scratch（从零开始；白手起家）｜做饭（从原料做起）和写代码都极其常用。"
      ],
      [
        "Writing clean docs saves everyone hours in the long run.",
        "从长远来看，把文档写清楚能给大家省下大把时间。",
        "核心短语：in the long run（从长远来看）｜权衡短期投入和长期收益时的金句。"
      ],
      [
        "The bottom line is we need faster loading times.",
        "核心要点就是我们需要更快的加载速度。",
        "核心短语：bottom line（核心要点；归根结底；底线）｜提炼结论时一针见血。"
      ],
      [
        "We need to think outside the box to cut shipping costs.",
        "我们得跳出常规思路来降低物流成本。",
        "核心短语：think outside the box（跳出思维定势；换个创意思路）｜头脑风暴时的经典鼓励语。"
      ],
      [
        "Let's break down this milestone into weekly tasks.",
        "咱们把这个里程碑拆解成每周任务吧。",
        "核心短语：break down（拆解细化；（机器）出故障）｜项目管理里“拆任务”必说 break it down。"
      ],
      [
        "Logs helped us zero in on the memory leak.",
        "日志帮我们精准锁定了内存泄漏点。",
        "核心短语：zero in on（聚焦于；锁定核心问题）｜排查 Bug 或找重点时极有画面感。"
      ],
      [
        "We can rule out a network issue, the server responded fine.",
        "我们可以排除网络问题，服务器响应正常。",
        "核心短语：rule out（排除（可能性））｜定位原因时高频使用的动词短语。"
      ],
      [
        "Let's work around the timezone gap by recording demos.",
        "咱们用录屏演示来绕开时差问题吧。",
        "核心短语：work around（绕开限制；想个变通办法）｜作名词 workaround 指“临时变通方案”。"
      ],
      [
        "Feel free to weigh in on the proposal before Friday.",
        "周五前欢迎大家对这份提案发表意见。",
        "核心短语：weigh in（发表意见；参与表态）｜群里邀请大家给建议时的地道说法。"
      ],
      [
        "Just wanted to flag this before it delays the release.",
        "在影响发布前先提个醒，免得耽误上线。",
        "核心短语：flag this（提个醒；标记一下风险）｜职场里“提前报风险”常说 flag an issue。"
      ],
      [
        "My biggest takeaway from the call is to keep onboarding simple.",
        "这场电话会我最大的收获是新手引导一定要简洁。",
        "核心短语：takeaway（核心收获；关键结论）｜开完会总结重点必问：What's the key takeaway?"
      ],
      [
        "Once finance is on board, we can kick off.",
        "只要财务这边同意了，我们就能启动。",
        "核心短语：on board（赞同加入；达成一致支持）｜争取别人支持常说 get someone on board。"
      ],
      [
        "Let's kick off with a quick round of introductions.",
        "咱们先快速做一轮自我介绍，正式开始吧。",
        "核心短语：kick off（正式启动；拉开序幕）｜项目启动会就叫 kickoff meeting。"
      ],
      [
        "I'm still trying to wrap my head around the new tax rules.",
        "我还在努力把这套新税规彻底弄明白。",
        "核心短语：wrap my head around（彻底弄懂；消化理解（复杂事物））｜遇到烧脑概念或意外消息时超级形象。"
      ],
      [
        "Who's in charge of booking the venue this year?",
        "今年是谁负责订场地的？",
        "核心短语：in charge of（负责；掌管）｜明确责任人时最清晰简明。"
      ],
      [
        "Let's go over the checklist one more time.",
        "咱们把检查清单再过一遍。",
        "核心短语：go over（过一遍；复盘检查）｜复盘文档、核对清单时比 review 更口语。"
      ],
      [
        "Her portfolio really stood out from the other applicants.",
        "她的作品集在其他候选人里格外亮眼。",
        "核心短语：stand out（脱颖而出；非常显眼）｜夸赞亮点或分析卖点时高频出现。"
      ],
      [
        "All those late-night rehearsals finally paid off.",
        "那些熬夜排练终于有了回报。",
        "核心短语：pay off（得到回报；值了；见成效）｜辛苦努力后看到好结果时的感慨。"
      ],
      [
        "We narrowed down the candidates to three finalists.",
        "我们把候选人范围缩小到了最终三位。",
        "核心短语：narrow down（缩小范围；筛选精简）｜做决策或购物挑选时都非常实用。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-3",
    "title": "三、情绪表达、寒暄与关心",
    "description": "共情安慰、表达惊喜、轻松吐槽与暖心寒暄等 60 组地道情感句",
    "items": [
      [
        "Finals week is brutal, I know, hang in there!",
        "我知道期末周很折磨人，再坚持一下！",
        "核心短语：hang in there（坚持住；挺住；别放弃）｜安慰处于低谷或高压中的朋友最温暖的一句。"
      ],
      [
        "Cheer up! Let's go grab some ice cream.",
        "开心点！走，我请你吃冰淇淋去。",
        "核心短语：cheer up（振作起来；开心点）｜哄朋友开心时轻松自然。"
      ],
      [
        "You've been working nonstop, take it easy tonight.",
        "你一直在连轴转，今晚好好放松一下吧。",
        "核心短语：take it easy（放轻松；慢慢来；回头见（告别））｜既是劝人放松，也是非常地道的美式道别语。"
      ],
      [
        "You spilled a little water, it's no big deal.",
        "就洒了点水而已，没什么大不了的。",
        "核心短语：no big deal（没什么大不了的；小事）｜帮对方卸下愧疚感或焦虑感。"
      ],
      [
        "I can't wait to see you guys next month!",
        "我简直迫不及待下个月见你们了！",
        "核心短语：can't wait（迫不及待；等不及了）｜表达期待之情，后面接 to do 或 for sth。"
      ],
      [
        "Really looking forward to catching up this weekend.",
        "超级期待这周末和你叙叙旧。",
        "核心短语：looking forward to（非常期待……）｜注意 to 是介词，后面接动词 -ing 或名词！"
      ],
      [
        "Hey! Long time no see, how have you been?",
        "嘿！好久不见，近来怎么样？",
        "核心短语：long time no see（好久不见！）｜老友重逢最经典的开场白，英语世界完全通用。"
      ],
      [
        "We seriously need to grab coffee and catch up soon.",
        "我们真的得尽快约杯咖啡好好叙叙旧。",
        "核心短语：catch up（叙叙旧；聊聊近况；赶上进度）｜和久未见面的朋友约饭聊天必说 catch up。"
      ],
      [
        "Hey Sam, how's it going?",
        "嘿 Sam，最近怎么样？",
        "核心短语：how's it going（最近怎么样？一切还好吗？）｜比教科书里的 How are you doing? 更轻松高频。"
      ],
      [
        "Long time no see! What have you been up to lately?",
        "好久不见！你最近都在忙什么好玩的事呀？",
        "核心短语：what have you been up to（最近都在忙些什么呢？）｜老朋友见面打开话匣子的绝佳问句。"
      ],
      [
        "Anything new with you? Nah, same old, same old.",
        "最近有什么新鲜事吗？——没啥，还是老样子。",
        "核心短语：same old same old（老样子；还是老一套）｜回答最近近况时的幽默自嘲表达。"
      ],
      [
        "Don't freak out, I already found a backup charger.",
        "别慌，我已经找到备用充电器了。",
        "核心短语：freak out（吓坏了；崩溃抓狂；激动疯了）｜既可表惊慌崩溃，也可表惊喜尖叫，看语境。"
      ],
      [
        "Take a deep breath and calm down, we'll sort it out.",
        "深呼吸冷静一下，我们会解决好的。",
        "核心短语：calm down（冷静下来；别激动）｜对生气的人慎用生硬语气，配合关心更自然。"
      ],
      [
        "Let's just stay home and chill out this Sunday.",
        "这周日咱们就宅在家里彻底躺平放松吧。",
        "核心短语：chill out（放松放松；歇会儿；别紧张）｜年轻人日常超爱用的“放松/窝着”表达。"
      ],
      [
        "I'm so fed up with this nonstop rain.",
        "我真是受够了这下个没完的雨。",
        "核心短语：fed up with（受够了；烦透了）｜比 I hate 更贴近真实日常抱怨。"
      ],
      [
        "I'm pretty bummed out that the concert got canceled.",
        "演唱会取消了，我挺扫兴的。",
        "核心短语：bummed out（有点沮丧；扫兴难过）｜比 depressed 轻得多，表达日常小失落很准确。"
      ],
      [
        "She's been super stressed out about the deadline.",
        "她最近因为截止日期压力大得不行。",
        "核心短语：stressed out（压力山大；焦虑透了）｜说压力大别只说 I have pressure，说 I'm stressed out!"
      ],
      [
        "After hiking twelve miles, my legs are totally worn out.",
        "徒步十二英里后，我两条腿彻底累瘫了。",
        "核心短语：worn out（累瘫了；精疲力竭；（东西）磨破了）｜比 tired 更形象地表达体力透支。"
      ],
      [
        "They were over the moon when their offer got accepted.",
        "报价通过的那一刻他们简直乐坏了。",
        "核心短语：over the moon（欣喜若狂；开心飞了）｜表达超大喜讯时的生动习语。"
      ],
      [
        "Running into you just made my day!",
        "偶遇你真是让我今天心情一下子亮了起来！",
        "核心短语：made my day（让我一整天都开心了；太暖心了）｜夸人或感谢小惊喜时的满分情话/赞美。"
      ],
      [
        "It feels like Friday even though it's only Wednesday.",
        "才周三就感觉像周五一样累。",
        "核心短语：feels like（感觉像；觉得好像；想要……）｜搭配 feel like doing sth 则是“很想做某事”。"
      ],
      [
        "I'm really in the mood for spicy hotpot tonight.",
        "我今晚特别想吃顿麻辣火锅。",
        "核心短语：in the mood for（有心情/想吃/想做……）｜讨论吃什么、看什么电影时超常用。"
      ],
      [
        "We had a blast at the beach trip last weekend!",
        "上周末海边旅行我们玩得太开心了！",
        "核心短语：have a blast（玩得超开心；嗨翻了）｜比 have a good time 更鲜活有感染力。"
      ],
      [
        "Good luck with your interview tomorrow morning!",
        "祝你明天上午面试顺利！",
        "核心短语：good luck with（祝……顺利好运）｜后接具体事项时一定搭配介词 with。"
      ],
      [
        "I applied for the fellowship, fingers crossed!",
        "我申请了那个奖学金，保佑顺利通过！",
        "核心短语：fingers crossed（祈祷好运；保佑顺利）｜源于食指中指交叉祈福的手势，口语极常见。"
      ],
      [
        "It was lovely seeing you, take care!",
        "见到你真开心，照顾好自己，拜拜！",
        "核心短语：take care（保重；照顾好自己；拜拜）｜道别或邮件结尾非常温暖的常用语。"
      ],
      [
        "Sorry to hear you caught a cold, get well soon!",
        "听说你感冒了，多休息，早日康复！",
        "核心短语：get well soon（祝早日康复）｜探病或发微信关心生病朋友的标准暖心句。"
      ],
      [
        "You lost your wallet? Oh no, I'm so sorry to hear that.",
        "你钱包丢了？天哪，听到这个真替你难过。",
        "核心短语：sorry to hear that（听到这个真遗憾/真难过）｜表示同情而非道歉，英文母语者的本能反应。"
      ],
      [
        "Thanks again for driving me to the airport! Don't mention it.",
        "再次谢谢送我去机场！——别客气，小事！",
        "核心短语：don't mention it（别客气；小事一桩）｜比 You're welcome 更显轻松大气的回应。"
      ],
      [
        "Thank you so much for your help. My pleasure!",
        "太感谢你的帮助了。——很乐意帮忙！",
        "核心短语：my pleasure（我的荣幸；很乐意效劳）｜显得教养极佳又真诚的答谢回复。"
      ],
      [
        "Thanks for showing up today, it really means a lot to me.",
        "谢谢你今天能来，这对我来说意义重大。",
        "核心短语：means a lot（意义重大；对我来说很重要）｜表达深层感激时超级走心。"
      ],
      [
        "Thanks for covering my shift, I owe you one!",
        "谢谢帮我代班，我欠你一个人情！",
        "核心短语：I owe you one（我欠你一个人情）｜承接别人大帮忙时非常地道的表达。"
      ],
      [
        "Achoo! Bless you! Thanks.",
        "阿嚏！——保佑你（没事吧）！——谢谢。",
        "核心短语：bless you（保佑你（打喷嚏后的礼貌回应））｜西方社交礼仪本能反应，不管熟不熟都会说。"
      ],
      [
        "Watch out, the pavement is really icy there!",
        "小心！那边路面结冰特别滑！",
        "核心短语：watch out（小心！当心！）｜紧急提醒避险时比 Be careful 反应更快。"
      ],
      [
        "Mind your step getting off the train.",
        "下火车时注意脚下台阶。",
        "核心短语：mind your step（脚下留神；小心台阶）｜地铁、台阶和雨天出行高频提示语。"
      ],
      [
        "Come on in and make yourself at home!",
        "快进来，别客气，就当自己家一样！",
        "核心短语：make yourself at home（别拘束，就当自己家一样）｜招待客人进门时最热情的一句话。"
      ],
      [
        "There's plenty of snacks on the table, help yourself!",
        "桌上零食多着呢，随便吃别客气！",
        "核心短语：help yourself（请自便；随便吃/拿，别客气）｜招待吃喝时的必备短语。"
      ],
      [
        "It was great meeting you, let's definitely keep in touch!",
        "认识你很开心，我们一定要保持联系！",
        "核心短语：keep in touch（保持联系；常联系）｜分别时最自然的一句约定。"
      ],
      [
        "Say hi to your parents for me!",
        "替我向你爸妈问好啊！",
        "核心短语：say hi to（替我向……问好）｜结束通话或道别前顺口带上的贴心问候。"
      ],
      [
        "Have a safe flight home, miss you already!",
        "一路平安，已经开始想你了！",
        "核心短语：miss you already（已经开始想你了）｜朋友或家人离开时非常暖心的话。"
      ],
      [
        "Text me when you land, safe travels!",
        "落地了给我发消息，一路平安！",
        "核心短语：safe travels（一路平安；旅途顺利）｜送行祝福最地道现代的表达，比 Have a nice trip 简洁。"
      ],
      [
        "Let me know when you get home safely.",
        "安全到家了跟我说一声。",
        "核心短语：let me know（告诉我一声；随时说一声）｜聊天高频缩写 LMK，日常和工作无处不在。"
      ],
      [
        "Join us if you're free, no pressure at all!",
        "有空就一起来，完全别有压力！",
        "核心短语：no pressure（别有压力；看你方便就好）｜发出邀请时加上这句，对方会觉得非常体贴。"
      ],
      [
        "No rush at all, take your time looking through the menu.",
        "一点不急，慢慢看菜单就行。",
        "核心短语：take your time（慢慢来；不着急）｜安抚正在找东西、结账或回复慢的对方。"
      ],
      [
        "Hold on, someone's at the door, be right back!",
        "等一下，有人敲门，马上回来！",
        "核心短语：be right back（马上回来；稍等片刻）｜聊天/开麦时最常用，缩写 BRB。"
      ],
      [
        "Just a sec, let me grab my notebook.",
        "稍等一秒，我去拿一下笔记本。",
        "核心短语：just a sec（稍等一秒；马上好）｜比 Wait a minute 更轻快友好。"
      ],
      [
        "Bear with me while the screen share loads.",
        "屏幕共享正在加载，请大家稍微等我一下。",
        "核心短语：bear with me（请稍微耐心等我一下；包涵一下）｜线上会议卡顿或翻找文件时的救场神句。"
      ],
      [
        "Sorry to bother you, do you happen to have a spare pen?",
        "不好意思打扰一下，你刚好有多余的笔吗？",
        "核心短语：sorry to bother you（不好意思打扰一下）｜找人帮忙或打断别人前的礼貌开场。"
      ],
      [
        "Do you mind if I sit here?",
        "你介意我坐这儿吗？",
        "核心短语：do you mind（你介意……吗？）｜注意回答“不介意”要说 Not at all / Go ahead，不是 Yes！"
      ],
      [
        "Thanks for staying late to help, I really appreciate it.",
        "谢谢留下来帮忙，我真的非常感激。",
        "核心短语：I appreciate it（非常感谢；太感激了）｜比单说 Thanks 更有诚意和分量。"
      ],
      [
        "You brought an umbrella? You're a lifesaver!",
        "你带伞了？你简直是我的救星！",
        "核心短语：you're a lifesaver（你真是我的救星！）｜对方在关键时刻雪中送炭时的夸张赞美。"
      ],
      [
        "You remembered I don't drink dairy, how thoughtful of you!",
        "你还记得我不喝乳制品，你真贴心！",
        "核心短语：how thoughtful（你真贴心；想得真周到）｜收到小礼物或被照顾细节时的绝佳夸赞。"
      ],
      [
        "That constant clicking noise is getting on my nerves.",
        "那个一直咔哒咔哒的声音听得我好心烦。",
        "核心短语：get on my nerves（让我心烦；惹我厌烦）｜吐槽令人抓狂的小事时非常地道。"
      ],
      [
        "If I hear that hold music one more minute, I'll lose my mind.",
        "再听一分钟这等待音乐我真要疯了。",
        "核心短语：lose my mind（要疯了；受不了了；太不可思议）｜带点夸张幽默的日常情绪宣泄。"
      ],
      [
        "I had a huge crush on my high school music teacher.",
        "我高中时超暗恋我们的音乐老师。",
        "核心短语：have a crush on（暗恋；对……有好感）｜朋友闲聊八卦时的常见短语。"
      ],
      [
        "She gets along really well with everyone on the team.",
        "她和团队里的每个人都相处得特别融洽。",
        "核心短语：get along with（和……相处融洽；合得来）｜描述人际关系时最地道，也可说 get on with（英式）。"
      ],
      [
        "We met at a conference and immediately hit it off.",
        "我们在一次会议上认识，立马一见如故。",
        "核心短语：hit it off（一见如故；非常投缘）｜形容初次见面就聊得特别投机。"
      ],
      [
        "After college we moved to different cities and drifted apart.",
        "大学毕业后我们去了不同城市，慢慢就疏远了。",
        "核心短语：drift apart（渐渐疏远；关系变淡）｜谈老朋友自然变淡时很温柔的表达。"
      ],
      [
        "They argued for ten minutes and made up right away.",
        "他们吵了十分钟，转头就和好了。",
        "核心短语：make up（和好；编造；弥补；化妆）｜超级多义口语词：和好 / 补上 / 编造 / 化妆。"
      ],
      [
        "Let's take a short walk and cool off before talking.",
        "咱们先散步消消气再聊吧。",
        "核心短语：cool off（消消气；冷静下来；天气变凉）｜劝架或炎热天纳凉都很自然。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-4",
    "title": "四、观点讨论、逻辑与说服",
    "description": "委婉表达观点、举例论证、总结归纳与求同存异等 55 组思辨短语",
    "items": [
      [
        "Thanks for pointing out that typo before we printed it.",
        "谢谢在打印前指出了那个错别字。",
        "核心短语：point out（指出；点明）｜讨论或纠错时最清晰客观的表达。"
      ],
      [
        "Can you come up with a catchier title for this post?",
        "你能给这篇帖子想个更抓眼球的标题吗？",
        "核心短语：come up with（想出（主意/方案/借口））｜比 think of 更强调经过思考“产出方案”。"
      ],
      [
        "We planned to stay an hour but ended up talking till midnight.",
        "我们本来打算待一小时，结果聊到了半夜。",
        "核心短语：end up（结果最终……；到头来居然……）｜后面接动词 -ing 或地点，讲故事必备！"
      ],
      [
        "It turned out to be way easier than we expected.",
        "结果比我们预想的简单多了。",
        "核心短语：turn out（结果证明是；原来是）｜常说 It turns out that... 揭晓反转结果。"
      ],
      [
        "Let's list the pros and cons before signing the lease.",
        "签租约前咱们把利弊列一列吧。",
        "核心短语：pros and cons（利弊；优缺点）｜做对比决策时人人都懂的经典短语。"
      ],
      [
        "The apartment is tiny; on the other hand, the location is unbeatable.",
        "公寓很小，但另一方面地段无可挑剔。",
        "核心短语：on the other hand（另一方面；话又说回来）｜辩证讨论两面性时不可或缺。"
      ],
      [
        "In a nutshell, the upgrade doubles speed and halves cost.",
        "一句话概括：这次升级速度翻倍、成本减半。",
        "核心短语：in a nutshell（简而言之；一句话概括）｜把复杂内容浓缩成干货时的点睛开场。"
      ],
      [
        "The total cost depends on how many guests show up.",
        "总费用取决于最后来多少位客人。",
        "核心短语：it depends on（这取决于……）｜表达因果条件，记得动词随主语变化。"
      ],
      [
        "Don't forget to take traffic into account when leaving.",
        "出发时别忘了把堵车时间算进去。",
        "核心短语：take into account（把……考虑进去）｜提议周全思考时很地道，也可说 factor in。"
      ],
      [
        "Monday or Tuesday, it makes no difference to me.",
        "周一还是周二对我来说都一样。",
        "核心短语：makes no difference（没什么区别；都一样）｜表达无所谓选哪一个时清晰有力。"
      ],
      [
        "I see your point, though I still worry about the timeline.",
        "我明白你的观点，不过我还是有点担心时间线。",
        "核心短语：see your point（我明白你的观点；你说的有道理）｜先肯定再转折的高情商辩论话术。"
      ],
      [
        "It's hard to say whether prices will drop next quarter.",
        "下个季度价格会不会降，这真不好说。",
        "核心短语：hard to say（不好说；很难讲）｜面对预测性问题时既客观又自然。"
      ],
      [
        "I agree with him to some extent, just not on the budget.",
        "某种程度上我同意他，只是在预算上有分歧。",
        "核心短语：to some extent（在某种程度上）｜避免非黑即白的精准讨论短语。"
      ],
      [
        "Last winter was mild; by comparison, this week is freezing.",
        "去年冬天挺暖和，相比之下这周简直冻僵了。",
        "核心短语：by comparison（相比之下）｜对比两组事物的顺滑连接词。"
      ],
      [
        "On the whole, the trip exceeded all our expectations.",
        "总的来说，这趟旅行超出了我们的所有预期。",
        "核心短语：on the whole（总的来说；整体而言）｜写总结和口头复盘都非常自然。"
      ],
      [
        "Small habits add up, drinking more water, for instance.",
        "小习惯积少成多，比如多喝水。",
        "核心短语：for instance（例如；打个比方）｜可放在句首、句中或句尾，替代频繁的 for example。"
      ],
      [
        "I'll have your back no matter what.",
        "不管发生什么，我都会支持你。",
        "核心短语：no matter what（不管怎样；无论发生什么）｜表达坚定立场或承诺时极具力量。"
      ],
      [
        "Chances are they already sold out of tickets.",
        "十有八九他们票早就卖光了。",
        "核心短语：chances are（很有可能；十有八九）｜比 Probably 更地道的口语推测开头。"
      ],
      [
        "We often take clean running water for granted.",
        "我们常常把干净的自来水当成理所当然。",
        "核心短语：take for granted（习以为常；把……当成理所当然）｜表达反思与珍惜时的经典结构。"
      ],
      [
        "I don't mind helping, but I draw the line at working Sundays.",
        "帮忙没问题，但周日加班是我的底线。",
        "核心短语：draw the line（划清界限；设下底线）｜礼貌而坚定地表达原则底线。"
      ],
      [
        "Most of the team is in favor of remote Fridays.",
        "团队大多数人都赞成周五远程办公。",
        "核心短语：in favor of（支持；赞成）｜投票表态或说明立场时最常用。"
      ],
      [
        "Nobody objected to moving the workshop online.",
        "没人反对把工作坊改到线上。",
        "核心短语：object to（反对；对……有异议）｜注意后面接名词或动词 -ing！"
      ],
      [
        "Let's hear her side first, don't jump to conclusions.",
        "先听听她那边怎么说，别急着下结论。",
        "核心短语：jump to conclusions（草率下结论；过早武断）｜提醒理性分析时的常用语。"
      ],
      [
        "I think you're missing the point of the article.",
        "我觉得你没抓住这篇文章的核心意思。",
        "核心短语：miss the point（没抓住重点；理解偏了）｜讨论跑偏时拉回主线，委婉一点加 I think。"
      ],
      [
        "Skiing feels scary at first, but you'll quickly get the hang of it.",
        "滑雪一开始有点吓人，但很快就能掌握窍门。",
        "核心短语：get the hang of（掌握窍门；上手熟练了）｜鼓励学新技能的人超地道！"
      ],
      [
        "That advice really rings true now that I'm older.",
        "年纪大了再回头看，那句忠告真是句句属实。",
        "核心短语：ring true（听起来很真实；说到心坎里了）｜评价故事、建议或观点很有共鸣时说。"
      ],
      [
        "We might not get a table without a booking, but it's worth a shot.",
        "没预约可能没位子，但也值得一试嘛。",
        "核心短语：worth a shot（值得一试；不妨试试看）｜鼓励尝试低成本机会时的轻松口语。"
      ],
      [
        "Always back up your claim with real user data.",
        "用真实用户数据支撑你的观点。",
        "核心短语：back up（支持论点；备份数据；倒车）｜生活、电脑、讨论三栖高频短语。"
      ],
      [
        "It all boils down to consistent daily practice.",
        "归根结底就在于每天持续练习。",
        "核心短语：boil down to（归根结底在于；说穿了就是）｜剖析本质原因时特别利落。"
      ],
      [
        "Step back and look at the big picture for a second.",
        "退一步先看看大局吧。",
        "核心短语：big picture（大局；全局观）｜讨论陷入琐碎细节时拉高视角。"
      ],
      [
        "Why did we choose that vendor in the first place?",
        "我们当初为什么要选那家供应商来着？",
        "核心短语：in the first place（当初；一开始；首先）｜常放句尾表反思或质疑起点。"
      ],
      [
        "Good sleep and strong focus go hand in hand.",
        "优质睡眠和高度专注是相辅相成的。",
        "核心短语：go hand in hand（相辅相成；密不可分）｜阐述两者正向关联时非常优雅。"
      ],
      [
        "Working from home can be a double-edged sword.",
        "居家办公其实是一把双刃剑。",
        "核心短语：double-edged sword（双刃剑）｜分析利弊并存的现象时人人秒懂。"
      ],
      [
        "The silver lining of missing the flight was an extra day in Rome.",
        "错过航班唯一的好处是在罗马多玩了一天。",
        "核心短语：silver lining（黑暗中的一线希望；塞翁失马的好的一面）｜乐观安慰人时充满画面感。"
      ],
      [
        "That health scare was a real wake-up call for him.",
        "那次健康亮红灯对他来说真是敲响了警钟。",
        "核心短语：wake-up call（警钟；当头棒喝）｜谈人生转折或教训时高频使用。"
      ],
      [
        "Having real-time captions was a total game changer for my listening.",
        "实时字幕对我练听力简直是彻底改变局面的神器。",
        "核心短语：game changer（颠覆者；彻底改变局面的关键）｜夸赞好工具或好策略时超常用。"
      ],
      [
        "Free shipping and half off? That's a no-brainer!",
        "包邮还打五折？闭眼买啊！",
        "核心短语：no-brainer（不用动脑子想的决定；显而易见的好选择）｜形容性价比极高或方案压倒性占优。"
      ],
      [
        "No air conditioning in summer is a deal breaker for me.",
        "夏天没空调对我来说是直接劝退的硬伤。",
        "核心短语：deal breaker（绝对不能接受的硬伤；劝退点）｜租房、找工作、谈合作筛选项时超实用。"
      ],
      [
        "High staff turnover is usually a major red flag.",
        "员工流失率高通常是一个很明显的危险信号。",
        "核心短语：red flag（危险信号；雷区预警）｜现代英文社交与职场极火的词。"
      ],
      [
        "Management just gave us the green light to hire.",
        "管理层刚给招人开了绿灯。",
        "核心短语：green light（开绿灯；批准放行）｜常说 get / give the green light。"
      ],
      [
        "In hindsight, we should have booked the hotel months earlier.",
        "事后看来，我们应该提前几个月就把酒店订了。",
        "核心短语：in hindsight（事后看来；马后炮地说）｜复盘过去决定时最精准的短语。"
      ],
      [
        "Let's keep the slides short for the sake of clarity.",
        "为了清晰起见，咱们把幻灯片做简短点。",
        "核心短语：for the sake of（为了……起见；看在……的份上）｜说明做某事的出发点。"
      ],
      [
        "At first glance, the two contracts look identical.",
        "乍一看，这两份合同长得一模一样。",
        "核心短语：at first glance（乍一看；第一眼看上去）｜引出深入观察后的不同发现。"
      ],
      [
        "Read between the lines, he's not thrilled about the move.",
        "听听弦外之音吧，他对搬迁其实并不满意。",
        "核心短语：read between the lines（读懂弦外之音；听出言外之意）｜理解委婉英语背后真实态度必备！"
      ],
      [
        "You hit the nail on the head, pricing is our real bottleneck.",
        "你说得太一针见血了，定价才是我们真正的瓶颈。",
        "核心短语：hit the nail on the head（一针见血；说到点子上了）｜高度认可对方洞察力时的地道习语。"
      ],
      [
        "Let me play devil's advocate: what if demand drops next year?",
        "我来故意唱个反调：要是明年需求下降怎么办？",
        "核心短语：play devil's advocate（故意唱反调（帮着找漏洞））｜头脑风暴时提出质疑前加上它，不会得罪人。"
      ],
      [
        "That podcast gave me plenty of food for thought.",
        "那期播客给了我很多值得琢磨的启发。",
        "核心短语：food for thought（发人深省的想法；值得琢磨的点）｜赞美对方观点有深度时非常体面。"
      ],
      [
        "Try to stay open-minded during the tasting menu.",
        "吃品鉴菜单的时候尽量保持开放心态去尝试。",
        "核心短语：open-minded（思想开放的；愿意接纳新想法的）｜形容人包容、乐于听取不同意见。"
      ],
      [
        "Put yourself in her shoes, she just moved here alone.",
        "换位思考一下，她才一个人刚搬到这儿。",
        "核心短语：put yourself in my shoes（换位思考一下；设身处地想想）｜呼吁同理心和理解时的经典表达。"
      ],
      [
        "He accepted the scholarship without giving it a second thought.",
        "他想都没多想就接受了那份奖学金。",
        "核心短语：give it a second thought（再三考虑一下；犹豫再三）｜常用否定 without giving it a second thought 表毫不犹豫。"
      ],
      [
        "Trust your instincts and stop second-guessing yourself.",
        "相信自己的直觉，别老反复怀疑自己了。",
        "核心短语：second guess（事后怀疑自己；反复自我纠结）｜安慰容易内耗的人非常贴切。"
      ],
      [
        "Everyone hates Mondays. Speak for yourself, I'm off today!",
        "大家都讨厌周一。——那只是你吧，我今天休假！",
        "核心短语：speak for yourself（那只是你自己吧（别代表我））｜熟人互怼开玩笑的绝妙反击。"
      ],
      [
        "It goes without saying that safety comes first.",
        "安全第一这事自然不言而喻。",
        "核心短语：go without saying（不言而喻；不用说也知道）｜常以 It goes without saying that... 开头。"
      ],
      [
        "Keep an eye out for a good deal on winter coats.",
        "帮忙多留意一下有没有划算的冬大衣打折。",
        "核心短语：keep an eye out（多留意；帮忙盯着点）｜托人帮忙顺带关注某事时超实用。"
      ],
      [
        "Nobody emailed us, so we were completely in the dark.",
        "没人给我们发邮件，所以我们完全被蒙在鼓里。",
        "核心短语：in the dark（被蒙在鼓里；一无所知）｜常搭配 keep someone in the dark。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-5",
    "title": "五、约会、计划与社交活动",
    "description": "邀约改期、聚会破冰、周末安排与熟人闲聊等 55 组社交高频句",
    "items": [
      [
        "Feel free to drop by my place if you're in the area.",
        "你要是在附近，随时顺路来我家坐坐。",
        "核心短语：drop by（顺道拜访；顺路过来坐坐）｜强调不正式、不麻烦主人的顺便串门。"
      ],
      [
        "I'll swing by the bakery on my way home.",
        "我回家路上顺道去趟面包店。",
        "核心短语：swing by（顺路过去拿/看一下）｜美式口语高频词，比 go to 更显轻快顺路。"
      ],
      [
        "Want to grab a bite after the movie?",
        "看完电影要不要随便吃点东西？",
        "核心短语：grab a bite（随便吃点东西；简单吃口饭）｜约饭最没有压力的说法，也可说 grab a coffee。"
      ],
      [
        "I'm swamped tonight, can I take a rain check on dinner?",
        "今晚太忙了，晚饭能改天再约吗？",
        "核心短语：rain check（改天再约；下次补上）｜经典句型：take a rain check (on sth)，婉拒但不伤感情！"
      ],
      [
        "Heads up, I'm running about ten minutes late!",
        "提前说一声，我大概要晚到十分钟！",
        "核心短语：run late（要迟到了；耽搁晚了）｜发消息报备迟到最地道的表达，别只说 I'm late。"
      ],
      [
        "We should head out soon if we want to beat traffic.",
        "想避开堵车的话，咱们得赶紧出门了。",
        "核心短语：head out（出门；动身出发）｜比 leave 更口语自然，出发前常说 I'm heading out。"
      ],
      [
        "We just hung out at the park all afternoon.",
        "我们整个下午就在公园里闲逛聊天。",
        "核心短语：hang out（一起玩；逛逛；待一块儿）｜朋友聚会不特指干嘛时最通用的表达。"
      ],
      [
        "Hiking this Saturday? Count me in!",
        "这周六去徒步？算我一个！",
        "核心短语：count me in（算我一个！我去！）｜响应聚会邀请超热情，反义是 count me out。"
      ],
      [
        "Let's not book anything yet, we can just play it by ear.",
        "先别订死行程了，咱们到时候看情况再说。",
        "核心短语：play it by ear（随机应变；到时看情况定）｜源于即兴弹琴，形容随性安排极地道！"
      ],
      [
        "Sorry, I don't think I can make it tonight.",
        "抱歉，我今晚估计去不了了。",
        "核心短语：make it（能赶到；能抽空参加；成功做到）｜约会回复能去/去不了必用：I can/can't make it。"
      ],
      [
        "Almost fifty people showed up to the book club!",
        "读书会居然来了快五十个人！",
        "核心短语：show up（露面；到场；现身）｜日常比 arrive / attend 高频得多。"
      ],
      [
        "He bailed on us ten minutes before dinner.",
        "饭局前十分钟他把我们放鸽子了。",
        "核心短语：bail on（放鸽子；临时爽约）｜吐槽爽约最地道的美语，也可说 flake on。"
      ],
      [
        "Do we need to dress up for this restaurant?",
        "去这家餐厅需要穿得正式一点吗？",
        "核心短语：dress up（盛装打扮；穿正式一点）｜出门赴约前确认着装要求必问。"
      ],
      [
        "It's pouring outside, just sleep over on the guest bed.",
        "外面下大雨呢，今晚就在客房睡吧。",
        "核心短语：sleep over（留宿；在别人家过夜）｜朋友聚太晚留宿的自然说法。"
      ],
      [
        "Thanks for stopping by to say hello!",
        "谢谢专门顺路过来打招呼！",
        "核心短语：stop by（顺路来访；停一下）｜和 drop by 几乎完全同义，日常极常见。"
      ],
      [
        "I'll pick you up outside the station at six.",
        "我六点在车站外面接你。",
        "核心短语：pick up（顺路去接人；去取货；顺手买点）｜接人、取快递、顺便买牛奶全都能用 pick up！"
      ],
      [
        "Can you drop me off near the library?",
        "你能顺路在图书馆附近放我下车吗？",
        "核心短语：drop off（顺路送人下车；把东西送过去）｜和 pick up 是完美搭档。"
      ],
      [
        "Let's meet up at the north entrance before going in.",
        "咱们进去前在北门碰个面吧。",
        "核心短语：meet up（碰面；聚一聚）｜强调约好地点汇合，常说 meet up with sb。"
      ],
      [
        "Mind if I tag along to the farmers market?",
        "介意我跟着你们一起去农贸市场吗？",
        "核心短语：tag along（顺便跟着一起去；蹭着一块玩）｜客气地问能不能顺便加入别人的行程。"
      ],
      [
        "We keep saying we'll meet, let's actually set a date!",
        "老说要聚，咱们今天干脆把日子定下来吧！",
        "核心短语：set a date（定个日子；敲定时间）｜告别“改天约”，真正落地计划时说。"
      ],
      [
        "Let's pencil in Thursday at two and confirm Wednesday.",
        "咱们暂定周四两点，周三再最终确认。",
        "核心短语：pencil in（暂定安排（先用铅笔记下来））｜留有修改余地的日程预约，非常形象。"
      ],
      [
        "She fit right in on her very first week.",
        "她第一周就完全融入大家了。",
        "核心短语：fit in（融入群体；安排得下时间）｜也用于日程：squeeze/fit something in。"
      ],
      [
        "A quick trivia game really helped break the ice.",
        "一场小问答游戏很快就帮大家破冰了。",
        "核心短语：break the ice（破冰；打破冷场尴尬）｜聚会或新团队初次见面必用。"
      ],
      [
        "I'm terrible at small talk in elevators.",
        "我在电梯里特别不擅长跟人寒暄。",
        "核心短语：small talk（寒暄；闲聊几句）｜谈天气、周末计划都叫 make small talk。"
      ],
      [
        "That little noodle spot grew purely by word of mouth.",
        "那家小面馆全靠口口相传火起来的。",
        "核心短语：word of mouth（口耳相传；靠口碑推荐）｜聊探店和品牌推荐时的地道表达。"
      ],
      [
        "We're throwing a surprise birthday party for Maya.",
        "我们正准备给 Maya 办一场惊喜生日派对。",
        "核心短语：throw a party（办派对；组局开趴）｜办派对英语地道动词是 throw，不是 open！"
      ],
      [
        "Feel free to bring along your partner!",
        "欢迎把你的伴侣也一起带来呀！",
        "核心短语：bring along（带上（某人或某物）一起）｜邀请对方携带同伴或物品时很亲切。"
      ],
      [
        "My whole family came to the airport to see me off.",
        "我全家都来机场给我送行了。",
        "核心短语：see off（送行；送别）｜记得代词放中间：see me off，不是 see off me。"
      ],
      [
        "When you visit Tokyo, I'll gladly show you around.",
        "你来东京玩的时候，我很乐意带你四处逛逛。",
        "核心短语：show around（带某人四处逛逛参观）｜招待外地来访朋友时最热情的话。"
      ],
      [
        "We browsed a bookstore to kill time before boarding.",
        "登机前我们逛了逛书店打发时间。",
        "核心短语：kill time（消磨时间；打发时间）｜等飞机、等朋友时最常说的口语。"
      ],
      [
        "The museum was so fascinating I completely lost track of time.",
        "博物馆太精彩了，我完全看忘了时间。",
        "核心短语：lose track of time（玩忘我了；忘了时间）｜表达沉浸其中或迟到的俏皮解释。"
      ],
      [
        "Have you made any plans for the long weekend?",
        "小长假你有什么安排吗？",
        "核心短语：make plans（做计划；安排活动）｜问别人周末干嘛最自然的问法。"
      ],
      [
        "I hate to cancel on you, but I came down with a fever.",
        "真不想放你鸽子，但我突然发烧了。",
        "核心短语：cancel on（临时取消和某人的约定）｜温和比 bail on 正式一点，道歉时更礼貌。"
      ],
      [
        "Let's stay in and order takeout tonight.",
        "今晚咱们就宅家点外卖吧。",
        "核心短语：stay in（宅在家里不出门）｜反义是 go out（出门玩/吃）。"
      ],
      [
        "We try not to eat out more than twice a week.",
        "我们尽量一周在外吃饭不超过两次。",
        "核心短语：eat out（下馆子；在外面吃饭）｜日常聊饮食习惯高频出现。"
      ],
      [
        "We're having a rooftop potluck this Saturday.",
        "我们这周六在天台办一场每人带道菜的聚餐。",
        "核心短语：potluck（百家宴（每人带一道菜的聚餐））｜欧美朋友聚会极常见形式，聊社交必懂。"
      ],
      [
        "Does the wedding invite include a plus one?",
        "婚礼请柬允许带一位同伴吗？",
        "核心短语：plus one（可携伴一名（受邀人带的朋友））｜参加派对、婚礼、活动时非常实用。"
      ],
      [
        "You need to reserve tickets at least a week in advance.",
        "你至少得提前一周订票。",
        "核心短语：in advance（提前；预先）｜订位、请假、买票都离不开它。"
      ],
      [
        "We scored two last-minute tickets to the jazz show.",
        "我们在最后一刻抢到了两张爵士演出票。",
        "核心短语：last minute（临到最后一刻；临时抱佛脚）｜也可作短语 at the last minute。"
      ],
      [
        "This round of drinks is on me, to celebrate the launch!",
        "这轮饮料我请客，庆祝项目上线！",
        "核心短语：round of drinks（一轮酒水（请整桌人喝一轮））｜酒吧或聚餐时活跃气氛的经典说法。"
      ],
      [
        "Wait here, I'll keep you company until your Uber arrives.",
        "在这儿等吧，我陪你等到网约车来。",
        "核心短语：keep someone company（陪伴某人；作伴）｜非常温柔体贴的英语表达。"
      ],
      [
        "After exams end, we're going to hit the town!",
        "考完试我们一定要出去好好嗨一晚！",
        "核心短语：hit the town（进城嗨玩；晚上出去痛快玩）｜充满活力的年轻口语。"
      ],
      [
        "It's past midnight, I think I'll call it a night.",
        "都过半夜十二点了，我先撤了回家睡觉啦。",
        "核心短语：call it a night（今晚就到这儿吧；散场回家）｜聚会想提前离场或道晚安时极自然。"
      ],
      [
        "Nothing beats sleeping in on a rainy Sunday.",
        "没有什么比雨天周日睡个懒觉更爽的了。",
        "核心短语：sleep in（睡懒觉；多睡会儿）｜别说 sleep lazy，睡懒觉地道说法就是 sleep in！"
      ],
      [
        "I stayed up way too late binge-watching that series.",
        "我昨晚刷那部剧熬得太晚了。",
        "核心短语：stay up（熬夜；晚睡不睡）｜熬夜追剧/工作最地道说法，常加 late。"
      ],
      [
        "I'm exhausted, I'm going to turn in early tonight.",
        "我累坏了，今晚打算早点上床睡了。",
        "核心短语：turn in（上床睡觉；提交（作业/报告））｜口语里“去睡了”的轻松说法。"
      ],
      [
        "Can I crash at your place after the late concert?",
        "深夜演唱会结束我能在你家借宿一晚吗？",
        "核心短语：crash at（借宿；在某人沙发/家凑合一晚）｜铁哥们闺蜜之间才用的随性表达。"
      ],
      [
        "Grab a drink and feel free to mix and mingle!",
        "拿杯喝的，随便四处转转和大家聊聊天吧！",
        "核心短语：mix and mingle（四处走动社交；和大家打成一片）｜沙龙、酒会主持人的高频开场语。"
      ],
      [
        "I'll be out of town for a wedding this weekend.",
        "这周末我要去外地参加一场婚礼。",
        "核心短语：out of town（出差在外；离开本地去外地了）｜解释为何周末不能赴约最常见理由。"
      ],
      [
        "Our college roommates try to get together once a year.",
        "我们大学室友尽量每年聚一次。",
        "核心短语：get together（聚一聚；聚会）｜作名词 get-together 指“轻松的小聚”。"
      ],
      [
        "You worked hard all month, go treat yourself to a nice dinner!",
        "辛苦一整月了，去吃顿好的犒劳下自己吧！",
        "核心短语：treat yourself（犒劳一下自己）｜鼓励自己或朋友享受生活时超暖心。"
      ],
      [
        "They really went all out with the Halloween decorations.",
        "他们这次万圣节装饰真是下足了血本！",
        "核心短语：go all out（全力以赴；大干一场；毫不吝啬）｜形容倾尽全力办活动或准备大餐。"
      ],
      [
        "Save the date, our annual meetup is October 12th!",
        "先把日子留出来，咱们年度聚会定在十月十二号！",
        "核心短语：save the date（把这天留出来（提前锁定档期））｜发正式邀请前的预通知用语。"
      ],
      [
        "Where are you planning to ring in the New Year?",
        "你打算在哪儿跨年迎接新年呀？",
        "核心短语：ring in（敲钟迎接；热热闹闹喜迎（新年））｜跨年聊天时超地道的短语。"
      ],
      [
        "I like to read for twenty minutes to wind down before bed.",
        "我睡前喜欢看二十分钟书让思绪慢慢静下来。",
        "核心短语：wind down（慢慢放松静下来；活动进入尾声）｜形容从紧绷状态舒缓下来非常精准。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-6",
    "title": "六、电话、短信与线上聊天",
    "description": "线上回消息、信号中断、转达口信与礼貌挂断等 45 组通讯短语",
    "items": [
      [
        "Sorry, you're breaking up, could you repeat that?",
        "抱歉，你那边信号断断续续的，能再说一遍吗？",
        "核心短语：break up（（通话）信号断断续续；分手）｜打电话听不清必说！别只会说 no signal。"
      ],
      [
        "Hold on a second, let me switch to headphones.",
        "稍等一秒，我切换一下耳机。",
        "核心短语：hold on（稍等一下；别挂电话；抓紧）｜通话中请对方等待最自然的短语。"
      ],
      [
        "I tried calling customer service twice but couldn't get through.",
        "我给客服打了两次电话都没打通。",
        "核心短语：get through（打通电话；联系上；熬过难关）｜打不通客服电话时的精准吐槽。"
      ],
      [
        "His name rings a bell, though I can't place his face.",
        "他的名字听着好耳熟，就是一时想不起长什么样。",
        "核心短语：ring a bell（听起来耳熟；有点印象）｜似曾相识却想不起来时的经典习语。"
      ],
      [
        "Text me back whenever you get off the plane.",
        "下飞机了方便时给我回个消息。",
        "核心短语：text me back（给我回消息；回我短信）｜线上聊天催回复或叮嘱回信。"
      ],
      [
        "Sorry I missed your call, I had my phone on silent.",
        "抱歉漏接你电话了，手机刚才开了静音。",
        "核心短语：miss your call（没接到你电话；漏接电话）｜回拨或发微信解释没接电话的黄金句。"
      ],
      [
        "Hey! Just checking in to see how your week is going.",
        "嘿！就是来打个招呼，问问你这周过得怎么样。",
        "核心短语：just checking in（就是打个招呼问候/跟进一下）｜发微信或邮件跟进时最不显突兀的开场。"
      ],
      [
        "Hey, quick question, what format do you need the logo in?",
        "嘿，快速问个小问题：Logo 你需要什么格式的？",
        "核心短语：quick question（快速问个小问题）｜私信同事或朋友前加这句，回复率翻倍！"
      ],
      [
        "Could you review this draft when you get a chance?",
        "你方便的时候能帮我看看这份草稿吗？",
        "核心短语：when you get a chance（等你方便/有空的时候）｜超礼貌的“不着急、有空再看”表达。"
      ],
      [
        "Appreciate any restaurant tips, thanks in advance!",
        "欢迎推荐任何好吃的餐厅，先提前谢过啦！",
        "核心短语：thanks in advance（先提前谢过啦！）｜群里求助提问结尾万能句，常缩写为 TIA。"
      ],
      [
        "I'm driving right now, can I call you back in ten?",
        "我正开车呢，十分钟后回你电话行吗？",
        "核心短语：call back（回电话；稍后回电）｜短说 in ten 就是“十分钟后”。"
      ],
      [
        "Wait, don't hang up yet, I forgot to ask one thing!",
        "等等先别挂，我还忘问一件事！",
        "核心短语：hang up（挂断电话）｜不小心挂断叫 hang up by accident。"
      ],
      [
        "Hang on, I'm going to put you on speaker so Jake can hear.",
        "等下，我开下免提让 Jake 也一起听。",
        "核心短语：put on speaker（开免提；放外放）｜打电话转外放的标准口语。"
      ],
      [
        "Sorry, we got cut off when the train entered a tunnel.",
        "抱歉，火车刚进隧道我们电话突然断了。",
        "核心短语：cut off（（通话）突然断线；打断说话）｜比 break up 更严重，指直接掉线挂断了。"
      ],
      [
        "Hey David, you're still on mute!",
        "嘿 David，你还没开麦呢！",
        "核心短语：on mute（开着静音（忘开麦了））｜线上 Zoom / Teams 会议出现频率第一名！"
      ],
      [
        "I have to hop off a few minutes early for another meeting.",
        "我得提前几分钟退会去赶下一场会议。",
        "核心短语：hop off（（会议）先退出了；先下麦）｜视频会议礼貌提前退场的地道说法，和 hop on a call 是一对。"
      ],
      [
        "Got five minutes to hop on a quick call?",
        "有五分钟时间拉个快速语音聊一下吗？",
        "核心短语：hop on a call（拉个语音/视频电话聊一下）｜打字说不清时提出语音沟通，非常轻松。"
      ],
      [
        "Just ping me on Slack when the build finishes.",
        "构建跑完在 Slack 上敲我一下就行。",
        "核心短语：ping me（敲我一下；发消息叫我）｜互联网与远程办公最高频的“发消息提醒”。"
      ],
      [
        "Shoot me a text once you're downstairs.",
        "到楼下了给我发条消息。",
        "核心短语：shoot me a text（给我发条消息）｜比 send me a message 更有地道美式活力。"
      ],
      [
        "I turned off read receipts so I don't feel rushed to reply.",
        "我把已读回执关了，免得回复起来有压力。",
        "核心短语：read receipt（已读回执）｜聊微信/iMessage 使用习惯很实用。"
      ],
      [
        "Ouch, he totally left me on read!",
        "扎心了，他直接给我已读不回！",
        "核心短语：leave on read（已读不回）｜当代英文网聊必懂热词！"
      ],
      [
        "Driving right now, so I'll send you a quick voice note.",
        "正在开车，我给你发条短语音吧。",
        "核心短语：voice note（语音消息；发语音）｜在微信/WhatsApp 发语音就叫 send a voice note / voice message。"
      ],
      [
        "Could you send a screenshot of the error message?",
        "能把报错信息截个图发我一下吗？",
        "核心短语：screenshot（截屏；发个截图）｜动词直接说 take a screenshot。"
      ],
      [
        "Full recipe is at the link in bio!",
        "完整食谱在主页简介的链接里！",
        "核心短语：link in bio（主页简介里有链接）｜刷 Ins/TikTok/YouTube 天天见的高频词。"
      ],
      [
        "Check your spam folder if you don't see the confirmation email.",
        "如果没收到确认邮件，看看垃圾箱里有没有。",
        "核心短语：spam folder（垃圾邮件箱）｜收不到验证码或邮件时必说。"
      ],
      [
        "My video froze, I have a really bad connection today.",
        "我画面卡住了，今天网实在太差。",
        "核心短语：bad connection（网络信号不好；连接卡顿）｜开视频会卡顿时的常见解释。"
      ],
      [
        "Am I frozen? Your screen just froze on my end.",
        "我卡住了吗？我这边看你画面冻住了。",
        "核心短语：screen freeze（画面卡住不动了）｜常用形容词 frozen：You're frozen!"
      ],
      [
        "Everything looks crystal clear on my end.",
        "我这边看着特别清晰。",
        "核心短语：on my end（在我这边（设备/网络视角））｜排查网络和显示问题时无比顺手。"
      ],
      [
        "Meet at gate B4 at noon. Copy that!",
        "中午十二点 B4 登机口见。——收到！",
        "核心短语：copy that（收到！明白！）｜源自无线电通话，聊天回复超酷又干脆。"
      ],
      [
        "Please use the updated template next week. Noted, thanks!",
        "下周请用更新后的模板。——收到，谢谢！",
        "核心短语：noted（收到；记下了）｜工作群回复通知的极简专业用语。"
      ],
      [
        "Wait, you actually met him in person? For real?",
        "等等，你真的见到他本人了？真的假的？",
        "核心短语：for real（真的吗；说认真的；确实）｜网聊高频缩写 FR，表达震惊或赞同。"
      ],
      [
        "This homemade ramen is restaurant-level, no cap.",
        "这碗自制拉面简直餐厅水准，真不吹牛。",
        "核心短语：no cap（不吹牛；讲真；没骗你）｜年轻人聊天超火俚语，等于 for real / no lie。"
      ],
      [
        "Just my two cents, but a darker font might read better.",
        "只是我的一点拙见，字体再深一点可能更好读。",
        "核心短语：my two cents（一点拙见；我的个人小看法）｜在群聊提建议前放低姿态，非常得体。"
      ],
      [
        "Thanks for sending that heads-up email about the outage.",
        "谢谢提前发邮件通知停机维护。",
        "核心短语：heads-up email（提前通知邮件；预警邮件）｜职场信息透明化的常用短语。"
      ],
      [
        "Could you CC me when you reply to the client?",
        "回复客户时能抄送我一下吗？",
        "核心短语：cc me（抄送我（邮件））｜发邮件必用，密送则是 BCC。"
      ],
      [
        "Let's keep all feedback in this thread so nothing gets lost.",
        "大家把反馈都留在这个回复串里，免得刷屏丢掉。",
        "核心短语：thread（（群聊/邮件）话题串；帖子楼）｜Slack/邮件/X 讨论最常用词。"
      ],
      [
        "I mute notifications after nine so I can actually unwind.",
        "我九点以后就开消息静音，这样才能真正放松。",
        "核心短语：mute notifications（关闭消息免打扰/静音通知）｜聊专注和数字生活习惯很常见。"
      ],
      [
        "My phone was on Do Not Disturb during the flight.",
        "坐飞机时我手机开了勿扰模式。",
        "核心短语：do not disturb（勿扰模式）｜手机系统通用名称，缩写 DND。"
      ],
      [
        "Quick, my battery is dying, I'm at two percent!",
        "快说，我手机快没电了，只剩百分之二！",
        "核心短语：battery is dying（手机快没电了）｜彻底没电了说 My phone died。"
      ],
      [
        "Give me ten minutes to charge up my phone before we go.",
        "出门前给我十分钟给手机充点电。",
        "核心短语：charge up（充会儿电；给自己回血充电）｜既能给手机充电，也能说人需要休息充电。"
      ],
      [
        "Excuse me, what's the Wi-Fi password here?",
        "打扰一下，请问这里的 Wi-Fi 密码是多少？",
        "核心短语：wifi password（Wi-Fi 密码）｜咖啡馆、酒店落地第一句刚需。"
      ],
      [
        "I forgot my password and can't log in.",
        "我忘密码了，登录不上去。",
        "核心短语：log in（登录账号）｜反义是 log out / sign out。"
      ],
      [
        "The booking page glitched out right as I clicked pay.",
        "我刚点支付，预订页面就抽风卡住了。",
        "核心短语：glitch out（出小故障抽风了；闪退卡顿）｜形容软件临时抽风特别传神。"
      ],
      [
        "Try refreshing the page, the new button should appear.",
        "试试刷新一下页面，新按钮应该就会出来了。",
        "核心短语：refresh the page（刷新一下页面）｜线上排错第一句话。"
      ],
      [
        "Oops, typo, I meant 7 PM, not 7 AM!",
        "哎呀打错字了，我说的是晚上七点，不是早上七点！",
        "核心短语：typo（打错字；拼写笔误）｜聊天打错字马上补一句 Oops, typo! 很自然。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-7",
    "title": "七、购物、餐厅、出行与日常生活",
    "description": "点单买单、退换货、问路搭车与居家办事等 65 组生活实用句",
    "items": [
      [
        "Check out that sunset, the sky is bright purple!",
        "快看那个日落，天空都变成亮紫色了！",
        "核心短语：check out（结账；退房；快去看看）｜超多高频用法：商店结账 / 酒店退房 / 推荐别人“快看”。"
      ],
      [
        "The matcha croissants are already sold out by noon.",
        "抹茶可颂不到中午就已经卖光了。",
        "核心短语：sold out（售罄；卖光了）｜买票买热门单品最常遇到的词。"
      ],
      [
        "Those running shoes are thirty percent on sale right now.",
        "那双跑鞋现在正在打七折促销。",
        "核心短语：on sale（正在打折促销）｜区分：on sale 打折促销；for sale 待售出售。"
      ],
      [
        "Should we just split the bill evenly?",
        "咱们干脆直接平摊账单吧？",
        "核心短语：split the bill（AA 制；平摊账单）｜国外聚餐 AA 最自然说法，比 go Dutch 更常用！"
      ],
      [
        "Put your wallet away, coffee is on me today!",
        "钱包收起来，今天咖啡我请客！",
        "核心短语：on me（我请客；算我的）｜抢着买单时帅气又自然的一句。"
      ],
      [
        "Medium latte, for here or to go?",
        "中杯拿铁，堂食还是带走？",
        "核心短语：for here or to go（堂食还是打包带走？）｜美式点餐必听高频问句；英式常说 eat in or takeaway。"
      ],
      [
        "Could we get the rest wrapped up to go, please?",
        "请问能帮我们把剩下的打包带走吗？",
        "核心短语：wrap it up to go（把剩菜打包带走）｜国外餐厅打包剩菜超礼貌，也可问 Can I get a box?"
      ],
      [
        "It's super easy to get around Seoul by subway.",
        "在首尔坐地铁出行超级方便。",
        "核心短语：get around（到处逛；出行交通；传开）｜聊旅游城市交通便利性必用。"
      ],
      [
        "Could you pull over right past the coffee shop?",
        "能在咖啡店前面一点靠边停车吗？",
        "核心短语：pull over（把车靠边停下）｜打 Uber/出租车让司机靠边停最地道说法！"
      ],
      [
        "We just ran out of milk, I'll pick some up later.",
        "家里牛奶刚好喝光了，我待会儿顺路买点。",
        "核心短语：run out of（用光了；耗尽了）｜没电、没油、没时间、没食材全都能用！"
      ],
      [
        "Help me pick out a birthday gift for my sister.",
        "帮我给我妹挑一件生日礼物吧。",
        "核心短语：pick out（精心挑选出）｜强调从一堆里选出中意的那个。"
      ],
      [
        "Can I try this jacket on in a medium?",
        "这件外套我可以试穿一下 M 码吗？",
        "核心短语：try on（试穿（衣服/鞋子））｜逛街买衣服试穿必备句型。"
      ],
      [
        "These jeans fit like a glove!",
        "这条牛仔裤简直太合身了！",
        "核心短语：fit like a glove（特别合身；严丝合缝）｜夸衣服鞋子尺码完美时的地道习语。"
      ],
      [
        "The noise-canceling headphones were pricey, but worth every penny.",
        "降噪耳机虽然贵了点，但每一分钱都花得超值。",
        "核心短语：worth every penny（物超所值；每一分钱都花得值）｜推荐好物时最有说服力的评价。"
      ],
      [
        "Twelve dollars for a bottle of airport water is a total rip-off!",
        "机场一瓶水卖十二美元简直太坑人了！",
        "核心短语：rip-off（太坑人了；漫天要价的宰客货）｜吐槽溢价太狠时的地道口语。"
      ],
      [
        "I found this vintage lamp at a flea market, what a bargain!",
        "我在跳蚤市场淘到这盏复古台灯，太划算了！",
        "核心短语：bargain（超划算的便宜货；讨价还价）｜淘到好价钱时脱口而出 What a bargain!"
      ],
      [
        "We spent Sunday afternoon window shopping downtown.",
        "我们周日下午就在市中心随便逛街看橱窗。",
        "核心短语：window shopping（只逛不买；随便逛逛看橱窗）｜逛商场不打算剁手时就说 just window shopping。"
      ],
      [
        "What's your return policy if the size doesn't work?",
        "如果尺码不合适，你们的退换货政策是什么？",
        "核心短语：return policy（退换货政策）｜实体店购物买单前很实用的问句。"
      ],
      [
        "Is it okay if I pay by card, or is it cash only?",
        "可以刷卡吗，还是只收现金？",
        "核心短语：pay by card（刷卡支付）｜出门结账问支付方式最清晰。"
      ],
      [
        "Here's twenty, keep the change, thanks!",
        "给你二十块，不用找了，谢谢！",
        "核心短语：keep the change（不用找零了）｜付现金小费或打车时简洁大方。"
      ],
      [
        "We can check in online twenty-four hours before departure.",
        "起飞前二十四小时就可以在线值机了。",
        "核心短语：check in（办理入住；值机登机；报平安）｜酒店入住、机场值机都用 check in。"
      ],
      [
        "I always try to pack light so I don't have to check a bag.",
        "我尽量轻装出行，这样就不用托运行李了。",
        "核心短语：pack light（轻装出行；少带行李）｜分享旅行经验的高频短语。"
      ],
      [
        "It took me three days to get over the jet lag.",
        "我花了三天才把时差倒过来。",
        "核心短语：jet lag（倒时差（时差反应））｜克服时差说 get over / beat jet lag。"
      ],
      [
        "Avoid taking a taxi during rush hour if you can.",
        "能避开早晚高峰的话尽量别打车。",
        "核心短语：rush hour（交通早晚高峰期）｜规划出行时间最常考虑的因素。"
      ],
      [
        "Sorry I'm late, I got stuck in traffic on the bridge.",
        "抱歉迟到了，我在桥上堵车堵死了。",
        "核心短语：stuck in traffic（堵在路上了；塞车）｜解释交通晚点最自然的一句话。"
      ],
      [
        "Let's take a shortcut through the park to save five minutes.",
        "咱们穿过公园抄个近路吧，能省五分钟。",
        "核心短语：take a shortcut（抄近路）｜散步赶时间时非常实用。"
      ],
      [
        "Oops, we missed the turn, make a U-turn at the next light.",
        "哎呀错过路口了，下个红绿灯掉个头吧。",
        "核心短语：make a U-turn（掉头（开车））｜坐车导航指路必备词。"
      ],
      [
        "Let's fill up the tank before we hit the highway.",
        "上高速前先把油加满吧。",
        "核心短语：fill up（加满油；吃饱）｜也常说 fill up on bread（光吃面包就吃饱了）。"
      ],
      [
        "Coffee's ready, bags are packed, let's hit the road!",
        "咖啡泡好了，行李也打包完了，出发上路！",
        "核心短语：hit the road（上路出发；启程）｜自驾游或长途出行出发前的热血口号。"
      ],
      [
        "We love exploring cafes slightly off the beaten path.",
        "我们特别喜欢探索稍微小众一点的宝藏咖啡馆。",
        "核心短语：off the beaten path（小众冷门的；人迹罕至的宝藏地）｜形容非网红打卡的小众好去处，高级又地道。"
      ],
      [
        "Just to check, does this sauce have peanuts? I have a nut allergy.",
        "确认一下这个酱里含花生吗？我对坚果过敏。",
        "核心短语：allergy to（对……过敏）｜国外餐厅点菜关乎安全的重要表达。"
      ],
      [
        "Could I get a decaf oat milk latte, please?",
        "麻烦来一杯低因燕麦奶拿铁。",
        "核心短语：decaf（低因咖啡（不含咖啡因））｜下午怕失眠点咖啡必会词。"
      ],
      [
        "Can I get the salad dressing on the side, please?",
        "沙拉酱能麻烦帮我另外单独装吗？",
        "核心短语：on the side（（酱汁/配料）另外单独放）｜国外点餐定制口味的超地道技巧！"
      ],
      [
        "A hot bowl of soup on a cold night really hits the spot.",
        "冷天喝一碗热汤真是太舒服太治愈了！",
        "核心短语：hit the spot（太解馋了；喝/吃得恰到好处太舒服）｜夸一顿饭或一杯冰饮喝得透心凉超地道。"
      ],
      [
        "I've always had a huge sweet tooth after dinner.",
        "我吃完晚饭一直都特别想来点甜食。",
        "核心短语：have a sweet tooth（爱吃甜食；是个甜食控）｜形容爱吃甜品最生动可爱的表达。"
      ],
      [
        "Give me fifteen minutes and I'll whip up some pasta.",
        "给我十五分钟，我随手炒个意面很快就好。",
        "核心短语：whip up（迅速做一顿（简单美味的饭菜））｜显得厨艺轻松游刃有余的动词短语。"
      ],
      [
        "I'm just heating up leftovers from last night for lunch.",
        "我午饭就热一下昨晚的剩菜吃。",
        "核心短语：leftovers（剩饭剩菜）｜注意通常用复数 leftovers！"
      ],
      [
        "You cooked, so I'll do the dishes tonight.",
        "你做的饭，今晚我来洗碗。",
        "核心短语：do the dishes（洗碗）｜家务分工高频词，类似 do the laundry（洗衣服）。"
      ],
      [
        "Could you take out the trash on your way downstairs?",
        "你下楼顺手把垃圾倒一下行吗？",
        "核心短语：take out the trash（倒垃圾）｜英式常说 take out the rubbish。"
      ],
      [
        "Let's tidy up the living room before guests arrive.",
        "客人来之前咱们把客厅快速收拾一下。",
        "核心短语：tidy up（收拾整理一下房间）｜比 clean 更侧重把散落物品归位理顺。"
      ],
      [
        "I need to do the laundry before I run out of clean socks.",
        "趁干净袜子还没穿光，我得洗衣服了。",
        "核心短语：do the laundry（洗衣服）｜固定搭配用 do，不说 wash the laundry。"
      ],
      [
        "I spent Saturday morning running errands around town.",
        "周六一上午我都在城里跑腿办杂事。",
        "核心短语：run errands（出去办点日常杂事）｜寄快递、买菜、跑银行统称 run errands！"
      ],
      [
        "Let's stock up on sparkling water while it's discounted.",
        "趁打折咱们多囤点气泡水吧。",
        "核心短语：stock up on（囤货；多买点备着）｜大促或暴雪天前囤物资必用。"
      ],
      [
        "I try to work out three times a week before breakfast.",
        "我尽量每周在早饭前锻炼三次。",
        "核心短语：work out（健身锻炼；进展顺利；算出结果）｜一词多义王：锻炼身体 / 事情最终顺利解决！"
      ],
      [
        "Always warm up for five minutes before running.",
        "跑步前一定要先热身五分钟。",
        "核心短语：warm up（热身；加热食物；天气回暖）｜运动、热饭菜、气氛热络都能用。"
      ],
      [
        "Cycling to work is an easy way to stay in shape.",
        "骑车上班是保持体能状态的好办法。",
        "核心短语：stay in shape（保持好身材；维持体能状态）｜也可说 get in shape（开始练出好身材）。"
      ],
      [
        "Put on a scarf or you'll catch a cold.",
        "戴条围巾吧，不然会感冒的。",
        "核心短语：catch a cold（感冒着凉）｜日常生病最基础的高频搭配。"
      ],
      [
        "I'm feeling a bit under the weather, so I'll work from home.",
        "今天感觉有点不太舒服，我就居家办公了。",
        "核心短语：under the weather（身体有点不舒服；状态欠佳）｜请病假时比 I'm sick 柔和地道得多。"
      ],
      [
        "I think I'm coming down with the flu.",
        "我觉得我好像要得流感了。",
        "核心短语：come down with（染上（感冒/发烧等小病））｜形容“感觉快要生病了”的精准口语。"
      ],
      [
        "We're traveling on a tight budget, so hostels are great.",
        "我们这次穷游预算紧，住青旅就挺好。",
        "核心短语：on a tight budget（预算紧张；手头紧）｜谈消费规划很实用的表达。"
      ],
      [
        "He's saving up for a new mirrorless camera.",
        "他在攒钱买一台新的微单相机。",
        "核心短语：save up（攒钱（为了某个目标））｜常搭配 save up for sth。"
      ],
      [
        "It felt amazing to finally pay off my student loan.",
        "终于还清助学贷款的感觉太爽了。",
        "核心短语：pay off a loan（还清贷款/账单）｜清空信用卡也说 pay off my credit card。"
      ],
      [
        "Don't forget to set an alarm for our 6 AM flight.",
        "别忘了给我们早上六点的航班定闹钟。",
        "核心短语：set an alarm（定闹钟）｜起床按掉闹钟再睡五分钟叫 hit snooze。"
      ],
      [
        "I overslept because my phone updated overnight.",
        "手机半夜自动更新，害我睡过头了。",
        "核心短语：oversleep（睡过头了）｜迟到经典借口之一，过去式 overslept。"
      ],
      [
        "I'm definitely not a morning person until I've had coffee.",
        "喝咖啡之前我绝对不是什么早起星人。",
        "核心短语：morning person（早起星人；晨型人）｜反义是 night owl（夜猫子）。"
      ],
      [
        "As a night owl, I do my best writing after ten.",
        "作为一只夜猫子，我十点以后写东西效率最高。",
        "核心短语：night owl（夜猫子）｜聊作息习惯人人爱用。"
      ],
      [
        "A twenty-minute power nap works wonders.",
        "二十分钟的高效午睡效果太神奇了。",
        "核心短语：take a nap（小睡一会儿；午休眯一下）｜短小补觉叫 power nap。"
      ],
      [
        "Sorry, I totally zoned out, what did you just say?",
        "抱歉，我刚才彻底走神了，你刚说什么？",
        "核心短语：zone out（走神发呆；放空大脑）｜开会听课走神或累到发呆时的超形象表达。"
      ],
      [
        "I locked myself out while taking out the trash!",
        "我倒垃圾的时候把自己反锁在门外了！",
        "核心短语：lock myself out（把自己锁门外了）｜生活窘事高发场景，记住用反身代词 myself。"
      ],
      [
        "They bought an old cabin and fixed it up beautifully.",
        "他们买了一间老木屋，翻新得特别漂亮。",
        "核心短语：fix up（翻新修缮；把房间收拾漂亮）｜聊装修和改造房子高频使用。"
      ],
      [
        "We're moving into the new apartment next Friday.",
        "我们下周五就要搬进新公寓了。",
        "核心短语：move in（搬进新家；同居）｜搬走则是 move out。"
      ],
      [
        "It took a month to get used to driving on the left.",
        "我花了一个月才习惯靠左开车。",
        "核心短语：get used to（习惯于；适应了）｜注意 to 是介词，后面接动词 -ing 或名词！"
      ],
      [
        "The weather forecast says clear skies all weekend.",
        "天气预报说整个周末都是晴天。",
        "核心短语：weather forecast（天气预报）｜计划出游前必查。"
      ],
      [
        "It suddenly started pouring down right as we stepped out.",
        "我们刚一迈出门，外面突然下起了倾盆大雨。",
        "核心短语：pour down（下倾盆大雨）｜口语直接说 It's pouring! 超地道。"
      ],
      [
        "Bundle up, it's supposed to drop below freezing tonight!",
        "多穿点裹严实，今晚据说要降到零下了！",
        "核心短语：bundle up（穿暖和点；裹严实点）｜冷天叮嘱家人朋友穿衣最温暖的说法。"
      ]
    ]
  },
  {
    "id": "lesson-phrases-8",
    "title": "八、核心高频动词短语与习惯用法",
    "description": "母语者每天脱口而出的 85 组核心动词短语与习语实战例句",
    "items": [
      [
        "Could you look after my plants while I'm away?",
        "我出差的时候能帮我照看一下绿植吗？",
        "核心短语：look after（照顾；照料；照看）｜英美通用，托人照看宠物孩子植物必说。"
      ],
      [
        "Stop putting off that dentist appointment!",
        "别再拖延预约牙医啦！",
        "核心短语：put off（推迟；拖延；使反感）｜后接动词用 -ing：put off doing sth。"
      ],
      [
        "Don't give up, you're way closer than you think.",
        "别放弃，你离成功比想象中近得多。",
        "核心短语：give up（放弃；戒掉（某习惯））｜戒咖啡/戒糖也说 give up coffee/sugar。"
      ],
      [
        "She's going through a rough patch right now.",
        "她最近正在经历一段不太顺的时期。",
        "核心短语：go through（经历（困难）；仔细翻阅检查）｜既是“熬过/经历”，也是“逐项翻看清单”。"
      ],
      [
        "It took her a while to get over the disappointment.",
        "她花了好一阵子才从那次失望中走出来。",
        "核心短语：get over（走出（失恋/病痛/震惊）；克服）｜表达“放下/翻篇”最常用的短语。"
      ],
      [
        "After years of traveling, he's ready to settle down.",
        "漂泊游历多年后，他准备安定下来了。",
        "核心短语：settle down（安定下来；定居；安静下来）｜也用于让喧闹的房间安静下来。"
      ],
      [
        "The secret is picking a simple routine and sticking to it.",
        "秘诀就是挑个简单的习惯并坚持下去。",
        "核心短语：stick to（坚持执行；严格遵守不偏离）｜坚持计划、坚持预算、坚持打卡必说！"
      ],
      [
        "Sorry for interrupting, please carry on!",
        "抱歉打断了，请继续！",
        "核心短语：carry on（继续进行；坚持下去）｜英式尤爱用，Keep calm and carry on 名扬全球。"
      ],
      [
        "Let me find out when the museum closes on Mondays.",
        "我来查一下博物馆周一几点闭馆。",
        "核心短语：find out（查明；发现真相；弄清楚）｜强调“经过打听/查询得知”，区分于意外看见。"
      ],
      [
        "We're looking forward to a fresh start this year.",
        "我们正期待着今年有个全新的开始。",
        "核心短语：look forward（向前看；展望未来）｜积极向上的常用表达。"
      ],
      [
        "Thanks for reporting that, I'll look into it right away.",
        "谢谢反馈这个问题，我马上查一下。",
        "核心短语：look into（调查研究；核查一下）｜客服和研发回复查问题的标准礼貌语。"
      ],
      [
        "Things are finally starting to look up!",
        "事情终于开始好转起来了！",
        "核心短语：look up（查阅（词典/资料）；情况好转）｜查单词叫 look up a word；形势好转叫 things are looking up。"
      ],
      [
        "I've always looked up to my older sister.",
        "我一直都很敬佩我姐姐。",
        "核心短语：look up to（敬佩；仰慕；以……为榜样）｜反义是 look down on（瞧不起）。"
      ],
      [
        "I can't put up with noisy neighbors anymore.",
        "我再也忍受不了吵闹的邻居了。",
        "核心短语：put up with（忍受；容忍）｜比 tolerate 口语得多，日常高频出现。"
      ],
      [
        "I came across this brilliant podcast by accident.",
        "我无意间刷到了这档超棒的播客。",
        "核心短语：come across（偶然发现/遇见；给人的印象是）｜还有一层意思：You come across as confident（你给人的感觉很自信）。"
      ],
      [
        "Guess who I ran into at the grocery store today!",
        "猜猜我今天在超市偶遇谁了！",
        "核心短语：run into（偶遇（熟人）；遇到（困难））｜朋友聊天讲奇遇记最爱用的开场。"
      ],
      [
        "She turned down the job because of the long commute.",
        "因为通勤太远，她婉拒了那份工作。",
        "核心短语：turn down（婉拒；把音量/温度调低）｜反义 turn up（调高音量，或“突然现身”）。"
      ],
      [
        "Don't worry, your missing ring will turn up somewhere.",
        "别急，丢的戒指肯定会在哪儿冒出来的。",
        "核心短语：turn up（调大音量；突然出现；找到（丢的东西））｜东西找着了也常说 It turned up!"
      ],
      [
        "He's just showing off his new guitar skills.",
        "他就是在显摆自己新练的吉他技术呢。",
        "核心短语：show off（炫耀；显摆；展示拿手好戏）｜贬义是显摆，熟人间也能半开玩笑说。"
      ],
      [
        "The startup really took off after that viral video.",
        "那条爆款视频之后，这家创业公司彻底火了。",
        "核心短语：take off（（飞机）起飞；脱衣；突然爆火；请假）｜请一天假也叫 take a day off！"
      ],
      [
        "I recently took up pottery on weekends.",
        "我最近周末开始学陶艺了。",
        "核心短语：take up（开始培养（新爱好）；占用（时间/空间））｜占地方：That sofa takes up too much space。"
      ],
      [
        "I tried to skip dessert, but I gave in to the tiramisu.",
        "我本来想不吃甜点，结果还是败给了提拉米苏。",
        "核心短语：give in（屈服；让步；终于忍不住妥协）｜形容抵挡不住诱惑或劝说超生动。"
      ],
      [
        "Don't give away the ending, I haven't watched it yet!",
        "别剧透结局啊，我还没看呢！",
        "核心短语：give away（免费赠送；不小心剧透/泄露秘密）｜聊电影电视剧防剧透必说！"
      ],
      [
        "Don't hold back, tell me honestly what you think.",
        "别藏着掖着，老实告诉我你怎么想的。",
        "核心短语：hold back（克制忍住；有所保留；阻碍）｜鼓励对方畅所欲言时非常真诚。"
      ],
      [
        "I'm trying to cut down on late-night coffee.",
        "我最近在尽量少喝深夜咖啡。",
        "核心短语：cut down on（减少摄入；削减开支/频率）｜戒一半叫 cut down on，全戒叫 give up。"
      ],
      [
        "We decided to cut back on unused subscriptions.",
        "我们决定把不用的订阅服务砍掉省钱。",
        "核心短语：cut back on（削减；缩减（预算/工作量））｜和 cut down on 极相近，更常指费用和开支。"
      ],
      [
        "It's time to get rid of clothes I haven't worn in two years.",
        "该把两年没穿过的衣服断舍离扔掉了。",
        "核心短语：get rid of（扔掉；摆脱；处理掉）｜断舍离、赶走坏习惯最地道的短语。"
      ],
      [
        "Let me buy you dinner to make up for missing your birthday.",
        "让我请你吃顿饭，弥补我错过你生日的遗憾。",
        "核心短语：make up for（弥补；补偿）｜诚意满满的补救句型。"
      ],
      [
        "The street food in Penang totally lived up to the hype!",
        "槟城的街头美食完全不负盛名！",
        "核心短语：live up to（不负期待；配得上名声）｜打卡网红店后评价有没有翻车必用：live up to the hype。"
      ],
      [
        "You can't get away with skipping warm-ups forever.",
        "你可别指望老不热身还能一直不出事。",
        "核心短语：get away with（蒙混过关；侥幸逃脱惩罚）｜带点调侃的日常高频短语。"
      ],
      [
        "My Spanish is rusty, but I can get by while traveling.",
        "我西班牙语有点生疏了，不过旅游应付日常没问题。",
        "核心短语：get by（勉强应付过去；过得去）｜谦虚地说自己外语“够用”时特地道！"
      ],
      [
        "I still haven't gotten around to organizing my photos.",
        "我到现在还没抽出空来整理相册呢。",
        "核心短语：get around to（终于抽出空来做（拖延的事））｜拖延症星人的每日必说金句！"
      ],
      [
        "What did you get out of the workshop?",
        "你从这次工作坊里收获了什么？",
        "核心短语：get out of（逃避/脱身不做某事；从……中收获）｜下车（小轿车）也用 get out of the car。"
      ],
      [
        "Despite the drizzle, we went ahead with the picnic.",
        "尽管下着毛毛雨，我们还是照常去野餐了。",
        "核心短语：go ahead with（按计划推进实施）｜决定“照做不取消”时的标准表达。"
      ],
      [
        "Thinking of applying for that dream role? Go for it!",
        "在想要不要申那个梦想岗位？冲就完了！",
        "核心短语：go for it（放手去做吧！冲就完了！）｜给朋友打气鼓劲最燃的一句短语。"
      ],
      [
        "Don't worry, I won't leave you hanging out to dry.",
        "放心，我绝不会把你一个人晾在困境里不管。",
        "核心短语：hang out to dry（置某人于不顾；把人晾在一边不管）｜常说 leave someone hanging（让人干等着没回音）。"
      ],
      [
        "Your pronunciation is improving fast, keep at it!",
        "你发音进步飞快，继续保持！",
        "核心短语：keep at it（继续坚持练/干下去）｜鼓励学英语、健身或练琴的朋友超棒。"
      ],
      [
        "Thanks for trusting me, I won't let you down.",
        "谢谢信任我，我不会让你失望的。",
        "核心短语：let down（让某人失望；辜负）｜记住代词放中间：let me down。"
      ],
      [
        "Older siblings naturally look out for the younger ones.",
        "哥哥姐姐天生就会护着弟弟妹妹。",
        "核心短语：look out for（留意寻找；关照保护某人）｜既是“注意防范”，也是暖心的“罩着/关照”。"
      ],
      [
        "I messed up the recipe by adding salt instead of sugar.",
        "我把盐当成糖放了，把菜彻底做砸了。",
        "核心短语：mess up（搞砸了；弄乱）｜承认失误很口语：I really messed up。"
      ],
      [
        "I was so jet-lagged I passed out at eight PM.",
        "倒时差累坏了，我晚上八点倒头就睡死过去。",
        "核心短语：pass out（昏倒；累得倒头就睡；分发）｜美语里形容“秒睡”极其常用。"
      ],
      [
        "Pay attention to the tone, not just the words.",
        "注意听语气，不只是字面意思。",
        "核心短语：pay attention to（注意；专心留意）｜提醒观察细节的万用搭配。"
      ],
      [
        "She immediately picked up on the tension in the room.",
        "她一下子就察觉到了屋里紧张的气氛。",
        "核心短语：pick up on（敏锐察觉到；捕捉到细节）｜夸人观察细致、情商高必备！"
      ],
      [
        "It was a stressful quarter, but the team pulled through.",
        "那个季度压力山大，但团队还是咬牙挺过来了。",
        "核心短语：pull through（挺过难关；渡过危机康复）｜用于大病康复或团队渡过危机。"
      ],
      [
        "I put together a quick playlist for the road trip.",
        "我给这趟自驾游随手攒了个歌单。",
        "核心短语：put together（拼装；整理汇总出一份方案）｜拼宜家家具、做 PPT 汇总都叫 put together！"
      ],
      [
        "Let's run through the slides once before the client joins.",
        "客户进来前咱们把 PPT 快速演练一遍。",
        "核心短语：run through（快速演练/过一遍）｜彩排演讲或快速复习时最常用。"
      ],
      [
        "Kids can see right through fake enthusiasm.",
        "小孩子一眼就能看穿敷衍的热情。",
        "核心短语：see through（看穿（谎言/伪装）；坚持做完）｜另一用法 see it through 指“把事情坚持做到底”。"
      ],
      [
        "Can you help me set up the new router?",
        "能帮我配置一下新路由器吗？",
        "核心短语：set up（搭建配置；安排会议；创办）｜装软件、约会议、搭环境全用 set up。"
      ],
      [
        "Don't worry, customer support sorted it out for me.",
        "没事，客服已经帮我把问题解决好了。",
        "核心短语：sort out（理顺解决；分类整理妥当）｜英美极高频的“搞定/理清”万能短语。"
      ],
      [
        "Could you speak up a bit? The cafe is really noisy.",
        "你能稍微大声点吗？咖啡馆里太吵了。",
        "核心短语：speak up（大声点说；勇敢发声表态）｜既可请人提高音量，也可鼓励人大胆提意见。"
      ],
      [
        "I stand by what I said earlier.",
        "我坚持我之前说过的话。",
        "核心短语：stand by（支持坚守；随时待命）｜机场候补机票也叫 fly standby。"
      ],
      [
        "The file didn't save, so I had to start over.",
        "文件没保存，我只好从头再来一遍。",
        "核心短语：start over（从头再来；重新开始）｜遇到挫折重来时最自然的表达。"
      ],
      [
        "Sometimes you just need to step back and breathe.",
        "有时候你只需要退一步，喘口气看看全局。",
        "核心短语：step back（退后一步（冷静审视））｜跳出焦虑情绪时的好建议。"
      ],
      [
        "Stick around after the talk, there's free pizza!",
        "讲座结束别急着走，留下来有免费披萨吃！",
        "核心短语：stick around（留下来多待一会儿）｜挽留朋友多聊会儿的轻松口语。"
      ],
      [
        "She definitely takes after her mom in humor.",
        "她的幽默感绝对是随她妈妈。",
        "核心短语：take after（（长相或性格）像某位长辈）｜夸孩子像爸妈别只说 look like，take after 更地道！"
      ],
      [
        "He loves taking old watches apart to see how they work.",
        "他喜欢把旧手表拆开看里面的构造。",
        "核心短语：take apart（拆开；拆解成零件）｜反义是 put together。"
      ],
      [
        "Okay, I take it back, this movie is actually hilarious!",
        "好吧我收回刚才的话，这电影其实笑死人了！",
        "核心短语：take back（收回（说错的话）；退回商品）｜认错改口时说 I take it back 超有趣。"
      ],
      [
        "Be careful not to take on too many projects at once.",
        "注意别一口气揽太多项目到自己身上。",
        "核心短语：take on（承担（新任务/挑战）；雇佣）｜职场量力而行时的常用语。"
      ],
      [
        "Take the weekend to think it over, no rush.",
        "周末慢慢仔细想想，不着急回复。",
        "核心短语：think over（仔细考虑清楚）｜给对方留思考空间时非常礼貌。"
      ],
      [
        "Let's think this through before we commit.",
        "做决定之前咱们把各种后果都想透彻。",
        "核心短语：think through（把方方面面想透彻）｜比 think over 更强调推演后续结果。"
      ],
      [
        "Don't throw away the receipt just yet.",
        "先别急着把小票扔掉。",
        "核心短语：throw away（扔掉；白白浪费（机会））｜浪费大好机会也说 throw away a chance。"
      ],
      [
        "I'm trying out a new note-taking app this month.",
        "我这个月在试用一款新的笔记软件。",
        "核心短语：try out（试用体验；参加选拔试镜）｜体验新产品、新菜谱、新方法都用 try out。"
      ],
      [
        "The new coach turned the whole season around.",
        "新教练彻底扭转了整个赛季的颓势。",
        "核心短语：turn around（转身；扭转颓势好转）｜既表物理转身，也表局势翻盘。"
      ],
      [
        "We used up all our vacation days in August.",
        "我们八月份就把年假全用完了。",
        "核心短语：use up（全部用完；耗尽）｜强调一点不剩地耗光。"
      ],
      [
        "Can you watch over my laptop while I grab water?",
        "我去接杯水，能帮我照看一下电脑吗？",
        "核心短语：watch over（照看守护；密切关注）｜咖啡馆离开座位一会儿请邻座帮忙看电脑超好用！"
      ],
      [
        "My morning coffee is starting to wear off.",
        "早上喝的咖啡劲儿开始慢慢退了。",
        "核心短语：wear off（（药效/新鲜感/咖啡因）慢慢消退）｜形容咖啡提神退去、麻药失效、新鲜感过去最精准！"
      ],
      [
        "That heatwave completely wiped me out.",
        "这波热浪简直把我热得精疲力竭。",
        "核心短语：wipe out（筋疲力尽；彻底清除；摔个大跟头）｜说 I'm wiped out 比 I'm tired 生动十倍。"
      ],
      [
        "Let me write that down before I forget.",
        "趁我还没忘，我赶紧记下来。",
        "核心短语：write down（记下来；写在本子上）｜日常记号码、记书名推荐必用。"
      ],
      [
        "Zoom in on the bottom right corner, see that tiny icon?",
        "放大右下角看，看到那个小图标了吗？",
        "核心短语：zoom in（放大查看；聚焦细节）｜看图看地图必备，缩小则是 zoom out。"
      ],
      [
        "We forgot a bottle opener, so we had to make do without.",
        "忘带开瓶器了，只好先将就一下。",
        "核心短语：make do with（将就着用；凑合应付）｜出门缺装备凑合过时非常地道。"
      ],
      [
        "I still can't make up my mind between the blue and green one.",
        "蓝色和绿色之间我还是拿不定主意。",
        "核心短语：make up my mind（下定决心；拿定主意）｜纠结选哪个时的经典句。"
      ],
      [
        "Let me know if you change your mind later!",
        "要是待会儿改主意了随时告诉我！",
        "核心短语：change my mind（改变主意；反悔了）｜给别人留退路或说明自己改决定。"
      ],
      [
        "It never even crossed my mind to check the trunk.",
        "我压根儿就没想到去看看后备箱。",
        "核心短语：cross my mind（脑海里闪过念头；突然想到）｜表达“完全没往那儿想”超自然。"
      ],
      [
        "Oh no, replying to his email completely slipped my mind!",
        "哎呀惨了，回他邮件这事我彻底忘脑后了！",
        "核心短语：slip my mind（一时忘了；完全抛到脑后了）｜比 I forgot 更柔和、听着不那么敷衍。"
      ],
      [
        "I use a simple spreadsheet to keep track of my expenses.",
        "我用一个简单的表格来记录开销。",
        "核心短语：keep track of（持续追踪记录；掌握动态）｜管账、记打卡、跟项目都用它。"
      ],
      [
        "Don't let us lose touch after you move abroad!",
        "你搬去国外以后可别断了联系啊！",
        "核心短语：lose touch with（和……失去联系）｜反义是 stay/keep in touch with。"
      ],
      [
        "Even ten minutes of reading a day makes a real difference.",
        "哪怕每天只读十分钟，日积月累也会大不相同。",
        "核心短语：make a difference（起重要作用；带来积极改变）｜鼓励坚持微小习惯时的经典金句。"
      ],
      [
        "Let's take advantage of the sunny weather and eat outside.",
        "趁今天天气这么好，咱们去户外吃饭吧。",
        "核心短语：take advantage of（充分利用（好机会）；占便宜）｜对事是“充分利用”，对人则是贬义“占某人便宜”。"
      ],
      [
        "The group chat debate got a little out of hand.",
        "群聊里的争论有点吵得不可开交了。",
        "核心短语：get out of hand（失控；闹得一发不可收拾）｜形容局面失控或花费超支极传神。"
      ],
      [
        "They offered her the internship right on the spot!",
        "他们当场就给了她实习录用通知！",
        "核心短语：on the spot（当场；立刻；让某人下不来台）｜put someone on the spot 则是“突然把人架在火上烤/逼人表态”。"
      ],
      [
        "I've watched that movie so many times I know the lines by heart.",
        "那部电影我看过太多次，台词都倒背如流了。",
        "核心短语：by heart（倒背如流；烂熟于心）｜背课文、记熟路线常说 know sth by heart。"
      ],
      [
        "We reached the platform in the nick of time!",
        "我们在最后一秒险险赶上了站台！",
        "核心短语：in the nick of time（千钧一发之际；刚好赶在最后一秒）｜讲惊险赶车赶死线时画面感拉满。"
      ],
      [
        "Let's fix that leaky faucet once and for all this weekend.",
        "这周末咱们把那个漏水的水龙头彻底修好吧。",
        "核心短语：once and for all（彻底地；一劳永逸地）｜解决反复出现的老毛病时超解气。"
      ],
      [
        "Once you learn the shortcuts, editing is a piece of cake.",
        "一旦熟了快捷键，剪辑简直小菜一碟。",
        "核心短语：piece of cake（小菜一碟；轻而易举）｜轻松展示信心时的经典习语。"
      ],
      [
        "Staying off your phone before bed is easier said than done.",
        "睡前不刷手机真是说起来容易做起来难。",
        "核心短语：easier said than done（说起来容易做起来难）｜自我调侃立 flag 时的万能金句。"
      ]
    ]
  }
];

export const SPOKEN_PHRASES_LESSON_IDS: string[] = SPOKEN_PHRASE_LESSONS.map((l) => l.id);

let cachedCourse: SeedCourse | null = null;

export function getSpokenPhrases500Course(): SeedCourse {
  if (cachedCourse) return cachedCourse;
  cachedCourse = {
    id: 'course-spoken-phrases-500',
    title: '地道口语与聊天短语 500 组',
    subtitle: '500 组母语者日常对话、职场沟通与社交高频地道短语',
    description:
      '精选 500 组母语者日常回复、职场协作、发消息与社交必备地道短语（如 get back to you / fair enough / make sense），每组配真实对话例句与用法解析，支持听写、盲听、跟打、拼图、口语五合一闭环训练。',
    category: '实用口语',
    level: '中级',
    coverTheme: 'spoken-phrases',
    isJoined: false,
    learnerCount: 15280,
    lessons: SPOKEN_PHRASE_LESSONS.map((pack, lIdx) => ({
      id: pack.id,
      title: pack.title,
      description: pack.description,
      sentences: pack.items.map(([en, cn, tip], sIdx) =>
        compileCuratedSentence(`s-phr-${lIdx + 1}-${sIdx + 1}`, en, cn, tip)
      ),
    })),
  };
  return cachedCourse;
}
