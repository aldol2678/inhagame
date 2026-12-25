// ================= 묶음 2의 유령 소리 =================
// 출처: 전부 이 파일이 브라우저 안에서 합성한다. 녹음이나 남의 음원을 쓰지 않았다. 장부는 ASSETS.md에 있다.
// 형광등 우는 소리: 전기 울림(120Hz와 배음)에 지직거리는 잡음을 얹어 이어서 내고, 거리로 크기만 바꾼다
let hum = null;
function setHum(vol) { // 0이면 조용히. 소리가 아직 안 켜졌으면 켜진 뒤 다음 프레임에 만든다
  try {
    const a = audio; if (!a || a.state !== 'running') return; if (!hum) {
      if (vol <= 0) return; const out = a.createGain(), tone = a.createBiquadFilter(); out.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 900; tone.connect(out); out.connect(a.destination);
      for (const [f, v, type] of [[120, 0.5, 'sawtooth'], [240.7, 0.22, 'square'], [361, 0.12, 'sawtooth']]) { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(tone); o.start(); }
      const n = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = n.getChannelData(0); let k = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.0006) k = 1; k *= 0.9965; d[i] = (Math.random() * 2 - 1) * k; } // 드문드문 튀는 지직거림, 2초를 되풀이한다
      const s = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 1800; g.gain.value = 0.5; s.connect(hp); hp.connect(g); g.connect(out); s.start(); hum = { out, vol: 0 };
    }
    if (Math.abs(vol - hum.vol) > 0.002 || vol === 0 && hum.vol) { hum.vol = vol; hum.out.gain.setTargetAtTime(vol, a.currentTime, 0.12); }
  } catch (e) { /* 소리 실패는 게임 진행을 막지 않는다 */ }
}
// 의자 끄는 소리: 바닥에 걸렸다 미끄러지기를 되풀이하는 낮은 마찰음. side는 -1 왼쪽 ~ 1 오른쪽
let dragNoise = null;
function chairSound(vol, dur, side) {
  try {
    const a = audio; if (!a || a.state !== 'running') return; if (!dragNoise) { const n = a.sampleRate * 2, d = (dragNoise = a.createBuffer(1, n, a.sampleRate)).getChannelData(0); let ph = 0, low = 0; for (let i = 0; i < n; i++) { ph += (34 + 14 * Math.sin(i / a.sampleRate * 9) + Math.random() * 6) / a.sampleRate; const grab = Math.exp(-(ph % 1) * 7); low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * (0.25 + grab); } }
    const s = a.createBufferSource(), body = a.createBiquadFilter(), edge = a.createBiquadFilter(), g = a.createGain(), e2 = a.createGain(), t = a.currentTime; s.buffer = dragNoise; s.playbackRate.value = 0.85 + Math.random() * 0.3; body.type = 'bandpass'; body.frequency.value = 310; body.Q.value = 1.6; edge.type = 'bandpass'; edge.frequency.setValueAtTime(1250, t); edge.frequency.linearRampToValueAtTime(1700, t + dur); edge.Q.value = 5; e2.gain.value = 0.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(body); body.connect(g); s.connect(edge); edge.connect(e2); e2.connect(g);
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, side || 0)); g.connect(p); p.connect(a.destination); } else g.connect(a.destination); s.start(t, Math.random(), dur + 0.03); chairSound.n = (chairSound.n || 0) + 1;
  } catch (e) { /* 소리 실패는 게임 진행을 막지 않는다 */ }
}
