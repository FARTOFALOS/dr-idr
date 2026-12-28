  // ── the voice journal (operator 23.12.2026) ──
  // «на 23.5 нажимаю кнопку, к примеру, запись … могу нажать на паузу, либо выключить». The journal is a program of its own on
  // this computer (127.0.0.1:8751); it records with this page closed too, and Ctrl+Ё does the same from any window. The page
  // only shows its state and passes the press on: neither sound nor texts come here. A dim button — the journal does not run.
  const VJ235 = { s: null, miss: 0, tm: 0, busy: false, url: 'http://127.0.0.1:8751/api/' };
  function voicePaint235() {
    const s = VJ235.miss > 1 ? null : VJ235.s, st = s ? s.state : 'none', b = dom('vjb'), p = dom('vjp'), on = st !== 'off' && st !== 'none';
    b.className = st; b.setAttribute('aria-pressed', String(on));
    b.lastChild.textContent = st === 'trouble' ? 'Нет звука' : st === 'paused' ? 'Пауза' : 'Запись';
    p.hidden = !on; p.textContent = st === 'paused' ? '▶' : '❚❚';
    p.title = st === 'paused' ? 'Писать дальше' : 'Пауза: микрофон молчит, пока не нажмёте ещё раз';
    p.setAttribute('aria-label', p.title);
    const since = s && s.since_ms ? new Date(s.since_ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
    b.title = !s ? 'Голосовой журнал не запущен'
      : st === 'trouble' ? 'Голосовой журнал: ' + (s.problem || 'звук не приходит') + '. Нажмите, чтобы выключить.'
      : on ? 'Голосовой журнал: ' + (st === 'paused' ? 'на паузе с ' : 'пишет с ') + since + ' · фраз сегодня ' + (s.phrases || 0) + '. Нажмите, чтобы выключить (' + (s.keys || 'клавиши заняты') + ').'
      : 'Голосовой журнал: нажмите и говорите весь день (' + (s.keys || 'клавиши заняты') + ').' + (s.problem ? ' ' + s.problem : '');
  }
  async function voiceAsk235(what) {                      // null — the state only
    try {
      const r = await fetch(VJ235.url + (what || 'status'), what ? { method: 'POST', headers: { 'X-Voice': '1' } } : { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      VJ235.s = await r.json(); VJ235.miss = 0;
    } catch (_) { VJ235.miss += what ? 2 : 1; }
    voicePaint235();
  }
  function voiceNext235() {                               // every 2 s while it answers, every 15 s while it does not run
    clearTimeout(VJ235.tm);
    VJ235.tm = setTimeout(async () => { if (document.visibilityState === 'visible') await voiceAsk235(null); voiceNext235(); }, VJ235.miss > 1 ? 15000 : 2000);
  }
  async function voicePress235(what) {
    if (VJ235.busy) return;
    VJ235.busy = true;
    try { await voiceAsk235(what); } finally { VJ235.busy = false; voiceNext235(); }
  }
  if (WIN > 1) dom('vjb').hidden = dom('vjp').hidden = true;   // two or three windows: one button, in the first
  else {
    dom('vjb').onclick = () => voicePress235(VJ235.s && VJ235.s.state !== 'off' && VJ235.miss < 2 ? 'stop' : 'record');
    dom('vjp').onclick = () => voicePress235(VJ235.s && VJ235.s.state === 'paused' ? 'record' : 'pause');
    voiceAsk235(null).then(voiceNext235);
  }
