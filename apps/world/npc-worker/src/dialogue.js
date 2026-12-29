import { CHAT_IDS, isTopic, replyChoices, TOPIC_LABELS, REPLY_IDS } from '../../npc-factory/npc-chat-policy.mjs';
import { worldScheduleAt } from '../../npc-factory/npc-world-time-contract.mjs';
import { runtimePresence } from '../../npc-factory/npc-presence.mjs';

const profiles = {
  'INKYUNG-NPC-001': {
    persona: '나나율. 영문학을 공부하고 건축과 요리, 스케치를 좋아해요. 정문에서 사람을 맞아요. 다정한 존댓말로 눈에 들어온 선과 색을 짚어요.',
    example: '정문을 그리다가 빵 껍질 같은 곡선을 발견했어요. 점심이 가까워서 그런가 봐요.'
  },
  'INKYUNG-NPC-002': {
    persona: '가유담. 인경호 사진 지점에서 식물과 반영을 관찰해요. 사진과 컴퓨터공학에 관심이 있어요. 신중한 존댓말에 가벼운 농담을 섞어요.',
    example: '수면이 잔잔해지길 기다렸는데, 막상 찍고 보니 물결이 있는 쪽이 더 좋더라고요.'
  },
  'INKYUNG-NPC-023': {
    persona: '마도현. 사학과 3학년 통학생이에요. 책을 읽거나 걸으면서 오래된 흔적을 사진에 담아요. 조용하고 사려 깊은 존댓말로 이야기해요.',
    example: '책갈피로 쓴 옛 사진이 나왔어요. 그때도 이 길을 천천히 걸었나 봐요.',
    schedule: {
      morning: ['5호관', '첫 수업으로 가는 길'], class_time: ['5호관', '수업 시간'],
      lunch: ['정석학술정보관', '독서'], evening: ['학생회관', '산책']
    }
  }
};
const periods = { morning: '아침', class_time: '수업 시간', lunch: '점심', evening: '저녁', night: '밤' };
const locations = { main_gate: '정문', inkyung_photo_point: '인경호 사진 지점' };

function scene(id, period) {
  if (profiles[id].schedule) return profiles[id].schedule[period];
  const { slot, dialogue } = runtimePresence({ npc_id: id }, period);
  return [locations[slot.location], dialogue[0]];
}

// Strict v2 wire: legacy raw message/history and all extra fields fail closed.
export function parseChat(body, now) {
  if (!body || !CHAT_IDS.includes(body.npc_id) || body.trigger !== 'topic' ||
      Object.keys(body).length !== 4 ||
      Object.keys(body).some(k => !['npc_id','trigger','topic','available_actions'].includes(k)) ||
      !isTopic(body.topic) || !Array.isArray(body.available_actions) ||
      body.available_actions.length !== 1 || body.available_actions[0] !== 'stay') return null;
  const { period } = worldScheduleAt(now);
  const current = scene(body.npc_id, period);
  if (!current) return null;
  return { id:body.npc_id, period:periods[period], current, topic:body.topic };
}

// Only fictional NPC context, finite reviewed topic, and approved candidate lines
// may enter the model. The provider picks an ID, never writes player-facing text.
export function modelRequest(chat) {
  const { id, period, current, topic } = chat;
  const choices = replyChoices(id, topic);
  if (!choices.length) throw new Error('Invalid dialogue topic');
  return {
    model:'claude-sonnet-5-6', max_tokens:1000,
    system:[{type:'text',text:'당신은 게임 인하월드의 가상 인물 대사 선택기입니다. 주제와 현재 상황에 맞는 후보 대사 ID 하나만 선택하세요. 새 문장을 만들지 마세요. action은 stay입니다.\n'+profiles[id].persona,cache_control:{type:'ephemeral'}}],
    messages:[{role:'user',content:JSON.stringify({시간대:period,장소:current[0],상황:current[1],주제:TOPIC_LABELS[topic],후보:choices})}],
    output_config:{effort:'low',format:{type:'json_schema',schema:{type:'object',additionalProperties:false,
      required:['reply_id','action'],properties:{reply_id:{type:'string',enum:[...REPLY_IDS]},action:{type:'string',enum:['stay']}}}}}
  };
}
export function readReply(data, chat) {
  if (data?.stop_reason !== 'end_turn' || !Array.isArray(data.content)) return null;
  const texts = data.content.filter(b=>b?.type==='text');
  if (texts.length!==1 || typeof texts[0].text!=='string') return null;
  let reply;
  try { reply=JSON.parse(texts[0].text); } catch { return null; }
  if (!reply || reply.action!=='stay' || Object.keys(reply).length!==2 ||
      !replyChoices(chat.id,chat.topic).some(choice=>choice.id===reply.reply_id)) return null;
  return { reply_id:reply.reply_id,action:'stay' };
}
