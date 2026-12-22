export const send = (msg) => chrome.runtime.sendMessage(msg);

/** Shared block-list UI used by popup and options. */
export function mountBlockList({ input, addBtn, list }) {
  const render = (rules) => {
    list.replaceChildren(...rules.map((r) => {
      const li = document.createElement('li');
      const t = document.createElement('span');
      t.className = 'li-text';
      t.textContent = r.domain;
      const b = document.createElement('button');
      b.className = 'btn-sm btn-danger';
      b.textContent = 'Remove';
      b.onclick = async () => render((await send({ type: 'removeBlock', domain: r.domain })).rules);
      li.append(t, b);
      return li;
    }));
  };
  addBtn.onclick = async () => {
    const v = input.value.trim();
    if (!v) return;
    render((await send({ type: 'addBlock', domain: v })).rules);
    input.value = '';
  };
  send({ type: 'getBlockRules' }).then((r) => render(r.rules));
}
