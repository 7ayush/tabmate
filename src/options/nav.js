// Highlights the sidebar link of the section near the top of the viewport.
const links = [...document.querySelectorAll('.sidebar a[href^="#"]')];
const mark = (id) => links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${id}`)));
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && mark(e.target.id)), { rootMargin: '0px 0px -70% 0px' });
for (const a of links) { const s = document.querySelector(a.getAttribute('href')); if (s) io.observe(s); }
