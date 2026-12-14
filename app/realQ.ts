// 认真问街坊“你是不是真人”的时候，街坊必须照实说（主人定的底线：界面上不写“对话由 AI 生成”，但被认真问到时不能装成真人）。
// 连着大模型的时候，提示词里已经写了这条（residents.ts 的 RESIDENT_RULES）；可没配密钥、限流、断网时回的是写好的台词，
// 台词是轮着挑的，问“你是真人吗”会答一句不相干的话。所以这里把“问的是不是这件事”认出来，任何一条路都照实答。
// 纯文字，不碰浏览器。

/** 照实说的那句话：是游戏里的街坊、由 AI 扮演、不是在线玩家；说完可以接着聊 */
export const HONEST_REAL = 'Not a real person. I\'m a neighbour in this game, played by an AI, not a player who\'s online. Go on, what would you like to talk about?';

/* 先把问句收拾干净：去掉空格和标点、转成小写，几个繁体字换成简体，免得写法不同就认不出来 */
const TRAD: Record<string, string> = {}; /* the Chinese version folded a few traditional characters here; English needs none */
const clean = (s: string) => [...s.toLowerCase()].map((c) => TRAD[c] || c).join('').replace(/[\s,，。.!！?？~～、…"'“”‘’（）()【】\[\]\-:;]/g, '');

/* Everything below is matched against the cleaned text: lowercase, no spaces, no punctuation ("Are you a real person?" → "areyouarealperson"; "you're" → "youre").
   Because the words run together, each thing asked about must be followed by the end of the sentence or by a short tag word (TAIL), so that
   "are you a programmer", "are you real estate agents", "are you both coming", "are you aiming…" are not taken for the question. */
/* 问的对象：真人、活人、人类、玩家、AI、人工智能、机器人、bot、npc、程序 */
const WHAT = '(?:(?:reallife|real|actual|living|live)?(?:person|human(?:being)?|player)|real|ai|artificialintelligence|(?:chat)?(?:ro)?bot|npc|machine|(?:computer)?program|llm|languagemodel|(?:chat)?gpt)';
/* 没写“你”的短问句只认意思明确的几样（单说一个 “person”“program” 不算） */
const WHAT_BARE = '(?:(?:reallife|real|actual|living|live)(?:person|human(?:being)?|player)|human|ai|artificialintelligence|(?:chat)?(?:ro)?bot|npc)';
const TAIL = '(?=$|or|right|huh|eh|then|too|though|tho|really|honestly|seriously|buddy|bro|man|dude|lol|haha|bychance|here|behind|playing|talking|typing|arentyou|arentu|isntit|yeah)';
const SOFT = '(?:really|actually|even|truly|just|like|honestly|seriously)*', ART = '(?:an|a|some|somekindof)?';
const RULES: RegExp[] = [
  /* Are you a real person? / are u human / r u a bot / Are you actually an AI or what */
  new RegExp('(?:are|r)(?:you|u|ya)' + SOFT + ART + WHAT + TAIL),
  /* You're an AI, right? / You're actually a program, aren't you? / your a bot */
  new RegExp('(?:youre|youare|your|ur)' + SOFT + ART + WHAT + TAIL),
  /* Real person? / Is this AI? / Be honest, a robot, right? (no "you", but the whole line is the question) */
  new RegExp('^(?:excuseme|sorry|honestly|seriously|tbh|so|wait|hey|ok|okay|behonest|tellme|tellmethetruth|realtalk)*(?:isthis|isthat|isit|thisis|thatis|itis|its)?' + SOFT + ART + WHAT_BARE + '(?:$|right|huh|eh|ornot|or|isntit|really|then|orwhat|though)'),
  /* Am I talking to a real person? / Am I chatting with an AI? */
  new RegExp('(?:ami|iam|imi|im|arewe)' + SOFT + '(?:talking|chatting|speaking|texting)(?:to|with)' + ART + WHAT + TAIL),
  /* Is there a real person behind this? / Is a human typing this? */
  /(?:isthere|is)(?:an|a)(?:real|actual|live)?(?:person|human|ai|bot|robot)(?:behind|typing|writing|playing|replying|here|there|$)/,
];
/** 这句话是不是在认真问“你是不是真人 / AI / 机器人” */
export function isRealQuestion(text: string): boolean {
  const t = clean(text); if (!t || t.length > 60) return false;
  if (/^(?:请问|請問)?(?:你|妳)(?:到底|真的)?(?:是|是不是)(?:个|個|一个|一個)?(?:真人|人类|人類|机器人|機器人|ai|人工智能|玩家)(?:吗|嗎|么|嗎|啊|呀|吧|嘛|呢|还是机器人|還是機器人)?$/.test(t)) return true;
  return RULES.some((r) => r.test(t));
}

/** 模型的回话里有没有照实说（提到不是真人、游戏里、AI、扮演……）。没有的话就换成 HONEST_REAL，不让它含糊过去 */
export function admitsGame(reply: string): boolean {
  /* claims to be a person ("I'm a real person", "I am human", "I'm real") or denies being an AI ("I'm not a bot", "I'm no AI") */
  if (/\bI(?:['’]m| am)(?: (?:really|actually|definitely|totally|just|100%))* (?:an? )?(?:(?:real|living|actual) )?(?:person|human being|human|player)\b|\bI(?:['’]m| am) real\b|\bI(?:['’]m| am) (?:not|no) (?:an? )?(?:ai|bot|robot|chatbot|npc|program|machine|artificial intelligence)\b/i.test(reply)) return false;
  if (/我是(?:个|個)?真人|我不是(?:机器人|機器人|AI)/i.test(reply)) return false;
  if (/游戏(?:里|中|角色)|遊戲(?:裡|中|角色)|不是真人|虚拟角色|虛擬角色/.test(reply)) return true;
  return /not a real person|not an? (?:online |real )?player|in (?:the|this) game|game character|\bai\b|artificial intelligence|played by/i.test(reply);
}
