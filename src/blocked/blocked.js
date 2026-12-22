const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const domain = q.get('domain') || 'This site';
const reason = q.get('reason') || 'block';
$('d').textContent = domain;

const TEXT = {
  block: 'is on your block list.',
  schedule: 'is blocked by an active schedule.',
  quota: 'daily time limit is used up. Come back tomorrow.',
  friction: 'is a site you want to pause on. Wait, then choose how long.',
};
$('why').textContent = TEXT[reason] || TEXT.block;

if (reason === 'friction') {
  const box = $('friction');
  box.hidden = false;
  let left = 10;
  const tick = () => {
    $('count').textContent = left;
    if (left-- > 0) return setTimeout(tick, 1000);
    $('pass').hidden = false;
    $('wait').hidden = true;
  };
  tick();
  for (const m of [5, 15]) {
    $(`p${m}`).onclick = async () => {
      const r = await chrome.runtime.sendMessage({ type: 'grantPass', ruleId: Number(q.get('ruleId')), minutes: m, t: q.get('t') });
      const next = q.get('next') || '';
      if (r?.ok && /^https?:\/\//.test(next)) location.replace(next);
      else $('err').textContent = r?.error || 'Could not start the pass.';
    };
  }
}
