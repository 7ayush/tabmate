import { SECTIONS, optionsUrl } from '../lib/sections.js';
import { getLocal, setLocal } from '../lib/storage.js';

const NS = 'http://www.w3.org/2000/svg';
const icon = (d) => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'icon');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p);
  return s;
};

// Reuse an open options tab (focus + set hash), else open a new one.
export async function openDashboard(key) {
  const base = chrome.runtime.getURL('src/options/options.html');
  const url = optionsUrl(base, key);
  const [tab] = await chrome.tabs.query({ url: `${base}*` });
  if (tab) {
    await chrome.tabs.update(tab.id, { url, active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else await chrome.tabs.create({ url });
  window.close();
}

export function mountMore(root) {
  const list = root.querySelector('#moreList');
  list.replaceChildren(...SECTIONS.map((s) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#${s.key}`; a.className = 'more-link';
    const t = document.createElement('span');
    const b = document.createElement('b'); b.textContent = s.title;
    const d = document.createElement('small'); d.textContent = s.desc;
    t.append(b, d);
    a.append(icon(s.icon), t);
    a.onclick = (e) => { e.preventDefault(); openDashboard(s.key); };
    li.append(a);
    return li;
  }));
  root.querySelector('#openDash').onclick = () => openDashboard();
}

export async function mountHint(el) {
  if (await getLocal('hintDismissed')) return;
  el.hidden = false;
  el.querySelector('button.hint-ok').onclick = async () => { el.hidden = true; await setLocal('hintDismissed', true); };
  el.querySelector('a').onclick = (e) => { e.preventDefault(); openDashboard(); };
}
