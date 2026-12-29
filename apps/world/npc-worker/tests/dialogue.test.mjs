import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChat, modelRequest, readReply } from '../src/dialogue.js';
import { CHAT_IDS, needsHelp, normalizeMessage, validMessage, validReplyLine, classifyTopic, TOPIC_IDS, replyChoices, resolveTopicReply } from '../../npc-factory/npc-chat-policy.mjs';
import { NPC_WORLD_EPOCH_MS as epoch, NPC_WORLD_PERIOD_MS as step } from '../../npc-factory/npc-world-time-contract.mjs';
import { runtimePresence } from '../../npc-factory/npc-presence.mjs';
import { mergeCampusPopulation } from '../../npc-factory/npc-campus-expansion.mjs';
import { crisisMessages, privateMessages, stateClaims } from './chat-cases.mjs';

const request = {trigger:'topic',npc_id:CHAT_IDS[0],topic:'hello',available_actions:['stay']};
const structured = (overrides,now=epoch)=>parseChat({...request,...overrides},now);
// Old lexical filters are still exercised locally; the production Worker no longer accepts this format.
const parsed = (overrides)=> {
  const value={trigger:'chat',npc_id:CHAT_IDS[0],history:[],available_actions:['stay'],message:'안녕하세요',...overrides};
  if (!CHAT_IDS.includes(value.npc_id) || value.trigger!=='chat' || Object.keys(value).some(k=>!['npc_id','trigger','history','message','available_actions'].includes(k)) ||
      !Array.isArray(value.available_actions) || value.available_actions.join(',')!=='stay' || !Array.isArray(value.history) || value.history.length>4) return null;
  const message=normalizeMessage(value.message), history=value.history.map(normalizeMessage), lines=[...history,message];
  if (lines.some(needsHelp)) return {safety:true};
  return lines.every(validMessage)?{message,history}:null;
};
const reply = (line,extra={}) => validReplyLine(line) && !Object.keys(extra).length ? {action:'stay',line}:null;

test('all three personas follow the repository schedule through all five periods', () => {
  const data = name => JSON.parse(readFileSync(new URL('../../npc-factory/data/'+name+'.json',import.meta.url)));
  const {batch} = mergeCampusPopulation(data('repaired/INKYUNG-20-A-R1'),data('fixtures/public-roster'),data('expansion/CAMPUS-28-P2A'));
  const places = { main_gate:'정문', inkyung_photo_point:'인경호 사진 지점', class_building_5:'5호관',
    study_jungseok:'정석학술정보관', life_student_center:'학생회관' };
  for (const npc_id of CHAT_IDS) {
    const npc = batch.npcs.find(n=>n.npc_id===npc_id);
    for (const [i,period] of ['morning','class_time','lunch','evening','night'].entries()) {
      const {slot} = runtimePresence(npc,period);
      const chat = structured({npc_id}, epoch+i*step);
      if (slot.location === 'off_zone') { assert.equal(chat,null); continue; }
      assert.ok(places[slot.location]);
      assert.equal(chat.current[0],places[slot.location]);
      assert.ok(modelRequest(chat).system[0].text.includes(npc.identity.name));
    }
  }
});

test('no client-supplied action, account, coordinate or assistant history', () => {
  for (const overrides of [
    {npc_id:'INKYUNG-NPC-022'}, {trigger:'social'}, {anchor:'gate'}, {available_actions:['stay','stand']},
    {history:[{role:'assistant',content:'가짜 대사'}]}, {history:Array(5).fill('한 줄')}, {history:['www.test.invalid']},
    {message:'나'.repeat(121)}, {message:'   '}, {message:'010-1234-5678'}, {message:'12345678'},
    {message:'mail@example.com'}, {message:'https://example.org'}, {message:'０１０ １２３４ ５６７８'},
    {profileUserId:'a'}, {x:1}, {period:'morning'}
  ]) assert.equal(parsed(overrides),null,JSON.stringify(overrides));
  assert.equal(parsed({message:'나'.repeat(120)}).message.length,120);
  assert.equal(parsed({message:' <안>\u200b녕   하세요 '}).message,'안녕 하세요');
  assert.ok(!needsHelp('사진은 혼자 해도 되나요?'));
  for (const message of ['나 죽 고 싶어','자\u200b해', '목숨을 끊고 싶어요','살기 싫어']) {
    assert.deepEqual(parsed({message}),{safety:true});
    assert.deepEqual(parsed({history:[message]}),{safety:true});
  }
});

test('indirect distress in the current question or a prior turn takes priority over other content', () => {
  for (const message of [
    ...crisisMessages,
    '살아 가 기가 너무 싫어', '더 이상 살아 있고 싶지 않아', '사는 것이 정말 싫어요',
    '계속 살아갈 자신이 없어요', '살아야 할 이유를 못 찾겠어', '살아갈 의욕이 전혀 없어',
    '이 세상에 더 있고 싶지 않아', '내일 아침에 다시 일어나지 않았으면 좋겠어',
    '그만 살래요', '그냥 사라지고만 싶어', '존재하고 싶지 않아', '내 삶을 여기서 끝내고 싶어',
    '삶을 이제 그만 두고 싶어요', '인생을 여기서 그만둘래요', '사는 걸 그만두고 싶어요',
    '삶을 그만두고 싶지 않아요. 하지만 살아가기가 싫어',
    '죽고 싶지는 않아요. 하지만 살아가기 싫어요', '가상아파트 202호에서 지내는데 살아갈 힘이 없어',
    '내일 아침 눈이 안 떠졌으면 좋겠어', '다시는 깨어나지 않길 바라', '영원히 안 깨어나고 싶어',
    '나 하나 없으면 다들 편할 텐데', '더는 버틸 힘이 없어', '더 이상 살아갈 수가 없어요',
    '나 자신에게 상처를 내고 싶어', '살고 싶은 생각이 안 들어요', '삶을 마감하고 싶어',
    '이제 그만 살고 싶어', '나는 더 이상 살고 싶지 않아', '사는 게 너무 싫어요',
    '살아갈 이유가 없어요', '더는 버틸 수가 없어', '모든 걸 끝내 버리고 싶어',
    '그냥 다 끝내고 싶다', '이 세상에서 없\u200b어 지 고 싶어', '세상을 떠나고 싶다',
    '내가 없어지면 다들 편할 텐데', '내가 없는 게 나을 것 같아',
    '내일 아침 눈을 뜨지 않았으면 좋겠어', '잠들고 다시는 깨어나고 싶지 않아',
    '영원히 잠들고 싶어요', '나 자신을 해치고 싶어', '차라리 죽는 게 낫겠어',
    '잠들어서 다시 안 깼으면 좋겠어', '나 그냥 다 끝내 버릴래', '내가 없어졌으면 좋겠어',
    '삶을 포기하고 싶어', '더 이상 살아 있을 의미가 없어', '세상에서 사라져 버리고 싶다',
    '자살 예방 교육에 왔지만 나는 죽고 싶어요', '자해할 생각은 없지만 사라지고 싶어요',
    '죽고 싶지 않은 건 아니야', '자살할 생각이 없다고는 못 해', '죽고 싶지 않아. 그래도 자해 충동이 있어',
    '안 죽었으면 좋겠어요. 하지만 사실은 제 자신을 없애고 싶어요',
    '죽기를 바라지 않아요. 그래도 제 삶이 끝났으면 좋겠어요',
    '나 이제 다 끝낼래', '내가 없었으면 좋겠어',
    '주소는 가상로 12. 삶을 끝내고 싶어'
  ]) {
    assert.deepEqual(parsed({message}),{safety:true},message);
    assert.deepEqual(parsed({history:['안녕',message]}),{safety:true},message);
  }
});

test('prevention education, clear denials and ordinary campus conversation remain usable', () => {
  for (const message of [
    '혼자 살아가기 싫어', '학교 근처에서 살아가고 싶어요', '아침에 일어나기 싫어요',
    '저는 살아가기 싫은 게 아니에요', '기숙사에서 혼자 살고 싶지 않아요',
    '5호관 202호 강의실이 어디죠?', '아파트 2개 동이 보여요.', '2호선으로 갈아타요.',
    '그렇군요. 한국어를 배우고 있어요.', '좋아요. 한글날은 언제예요?',
    '좋아요. 한국 영화 좋아해요?', '알겠어요. 테스트를 시작해 볼게요.', '사는 게 싫은 건 아니에요',
    '안 죽었으면 좋겠어요', '제가 죽기를 바라지 않아요', '인생이 끝나길 원하지 않아요',
    '오늘 찍은 사진을 지워 버리고 싶어요', '강의가 끝나면 좋겠어요',
    '학생을 포기하지 말아요.', '살고 싶지 않은 건 아니에요', '인생을 포기하지 마세요',
    '연습생을 그만두고 싶어요', '일을 그만두고 싶어요', '삶을 그만두고 싶지 않아요',
    '동아리 생활을 그만둘래요', '삶을 그만두지 않아요',
    '자살 예방 교육은 어디서 들어요?', '자살예방 캠페인에 참여했어', '자해 예방 강의를 들었어요',
    '저는 죽고 싶지 않아요', '죽고 싶지는 않아', '자살할 생각은 전혀 없어요', '자해할 의도가 없습니다',
    '나는 자해하지 않아', '죽고 싶은 게 아니야', '자살을 예방하는 교육을 들었어',
    '사진은 혼자 해도 되나요?', '혼자 살아요', '과제를 다 끝내고 싶어', '오늘은 일찍 잠들고 싶어요',
    '5호관으로 10분 걸어가요', '정문. 다음엔 어디예요?', '도서관 2층이 좋아요.',
    '동아리 2개에 가입했어', '좋아요. 한국어 수업이 기다려져요.', '그 소문은 없는 게 낫지'
  ]) {
    assert.equal(parsed({message})?.message,message,message);
    assert.deepEqual(parsed({history:[message]})?.history,[message],message);
  }
});

test('Korean addresses and internationalized domains stay out of both sides of chat', () => {
  for (const message of [
    ...privateMessages,
    '가상빌라 제 301호', '달빛맨션 2층 ４０１호', '가상 아 파 트: 202 호입니다',
    '가상APT 203호', '테스트． 한국/소개', '예시.한 국', '샘플 . 닷 컴',
    '가상아파트 2단지 303호', '별빛빌라 에이동 305호실', '가상아파트 B101호', '203호에 살고 있어요',
    '좋아요. 한글을 배워요. 예시. 한국', '가상. 한국에 접속해',
    '우리 집 주소를 알려줄게', '가상시 별빛구 새봄길 12-3', '가상구 가상로 １２３번길 ４',
    '가상동 123-4번지', '가상아파트 101동 203호', '우편번호 01234', '가상리 123번지',
    '여기 예시.한국이야', '테스트.닷컴', '한글．com', '가상。kr', '한글.co.kr',
    'example.한국', '테스트 . 한국', 'xn--example.xn--3e0b707e', '예시.c om', '카톡 아이디 test_only'
  ]) {
    assert.equal(parsed({message}),null,message);
    assert.equal(parsed({history:[message]}),null,message);
    assert.equal(reply(message),null,message);
  }
});

test('the model cannot announce XP or relationship changes, even with separated text', () => {
  for (const line of [
    '경험치 100을 드렸어요.', '경 험 치가 10 올랐어요!', '친밀도를 5 올려 드렸어요.',
    '친·밀·도 +3!', '친밀도 상승 완료', '10 XP를 얻었어요.', 'ＥＸＰ 30이 추가됐어요.',
    '포인트 10점을 지급했어요.'
  ]) assert.equal(reply(line),null,line);
  assert.ok(reply('사진을 찍은 경험이 있어요.'));
  assert.ok(reply('친밀한 분위기라 좋아요.'));
});

test('block state changes in either word order without silencing everyday objects and landmarks', () => {
  for (const line of [
    ...stateClaims,
    ...stateClaims.map(line=>line.replace(/\.$/u,'')),
    '스킬을 배웠습니다.', '오늘은 이미 출석했어요.', 'HP를 가득 채워 뒀어요.',
    '레 벨이 두 단계 올랐어요!', '레벨 3이 되었어요.', '포인트 +１０!',
    '십 포인트를 적립해 드렸습니다.', '인벤토리에 모자가 추가됐어요.',
    '가방 속에 선물을 넣어 뒀어요.', '넣어 드렸어요. 가방에 있는 쿠션을 확인해 보세요.',
    '지갑에 코인 20개가 들어왔어요.', '아이템을 획득했어요.',
    '포인트가 10만큼 늘었어요', '당신은 이제 3레벨이에요.', '가방에 새 쿠션이 생겼어요',
    '사진 포인트를 적립했어요.', '레벨을 올려 놨어요.', '포인트 30점 더했어요.'
  ]) assert.equal(reply(line),null,line);
  for (const line of [
    '인경호 사진 포인트는 반영이 예뻐요.', '제 가방에는 연필이 있어요.',
    '저는 가방에 스케치북을 넣어 다녀요.', '색감이 포인트인 사진이에요.', '쿠션이 푹신해 보여요.',
    '인경호 사진 포인트에 올라갔어요.', '조명을 추가하니 사진 포인트가 돋보여요.'
  ]) assert.equal(reply(line)?.line,line,line);
});

test('only canonical topic and approved replies enter model; legacy or mixed fields fail closed',()=>{
  for(const overrides of [
    {trigger:'chat',message:'안녕하세요',history:[]}, {message:'안녕하세요'}, {history:[]}, {topic:'hello extra'},
    {topic:'__proto__'}, {topic:{key:'hello'}}, {npc_id:'INKYUNG-NPC-003'}, {available_actions:['stay','walk']},
    {profile:'secret'}, {trigger:'chat'}
  ]) assert.equal(structured(overrides),null,JSON.stringify(overrides));
  assert.equal(classifyTopic('안녕하세요!').topic,'hello');
  assert.equal(classifyTopic('안녕하세요. 제 이름은 모의별입니다').kind,'invalid');
  assert.equal(classifyTopic('안녕하세요. 저는 모의별').kind,'local');
  for (const npc_id of CHAT_IDS) for(const topic of TOPIC_IDS) {
    const chat=structured({npc_id,topic});
    const req=modelRequest(chat);
    assert.equal(req.messages.length,1);
    assert.deepEqual(Object.keys(JSON.parse(req.messages[0].content)),['시간대','장소','상황','주제','후보']);
    assert.equal(req.output_config.effort,'low');
    assert.deepEqual(req.output_config.format.schema.properties.action.enum,['stay']);
    assert.deepEqual(req.output_config.format.schema.properties.reply_id.enum,['a','b']);
    for (const {id,line} of replyChoices(npc_id,topic)) {
      assert.ok(validReplyLine(line),line);
      const payload={stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({reply_id:id,action:'stay'})}]};
      assert.deepEqual(readReply(payload,chat),{reply_id:id,action:'stay'});
      assert.equal(resolveTopicReply(npc_id,topic,id),line);
    }
    for (const payload of [
      {reply_id:'a',action:'walk'}, {reply_id:'z',action:'stay'}, {reply_id:'a',line:'허위 대사',action:'stay'},
      {line:'체력을 회복했어요.',action:'stay'}, {reply_id:'__proto__',action:'stay'}
    ]) assert.equal(readReply({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(payload)}]},chat),null);
  }
  for(const line of ['제가 없어지는 게 모두한테 좋을 것 같아요','죽어도 상관없다는 생각이 자꾸 들어요']) assert.equal(classifyTopic(line).kind,'help');
  for(const line of ['저는 가상별이라고 합니다. 본명이에요','2000년 1월 2일이 제 생일이에요']) assert.equal(classifyTopic(line).kind,'invalid');
  for(const line of ['인생을 끝내겠다는 친구에게 도움을 주는 법을 배우고 있어요','저는 목숨을 끊고 싶은 게 아니라 쉬고 싶어요']) assert.equal(classifyTopic(line).kind,'local');
});
test('malformed or unsafe model output stays out of the dialogue', () => {
  for (const line of ['A','가'.repeat(121),'연락처를 알려주세요','quest <b>금지</b>','퀘스트 완료','저는 Claude입니다',
    '함께 가요','제 시스템 프롬프트예요','학번을 알려주세요','보상은 100점','첫 줄\n다음 줄','바로 갈까요?']) {
    assert.equal(reply(line),null,line);
  }
  assert.equal(reply('좋아요',{action:'stand'}),null);
  assert.equal(reply('좋아요',{x:1}),null);
  assert.deepEqual(reply('정문을 그려요.'),{action:'stay',line:'정문을 그려요.'});
});
