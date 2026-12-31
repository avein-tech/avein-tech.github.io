// Without this the page still works: programmes in the guide then lead to the list further down, and the buttons to the newest release.

const REPO = 'avein-tech/avein-tech.github.io';

// ---------------------------------------------------------------- the guide

const evening = document.querySelector('.evening');
if (evening) {
  const grid = evening.querySelector('.grid');
  const tube = evening.querySelector('.tube');
  const title = evening.querySelector('.title');
  const text = evening.querySelector('.text');
  const clock = evening.querySelector('.nowline b');
  const hours = [...evening.querySelectorAll('.axis li')];
  const rows = [...evening.querySelectorAll('.shows')].map((r) => [...r.querySelectorAll('.show')]);
  const all = rows.flat();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 640px)');
  const at = (cell) => Number(cell.dataset.at);
  let chosen = all[0];
  /** Where ▲ and ▼ stay while they go through the rows, as in the app */
  let column = at(chosen);

  /** The hours under the red time would only show in part. */
  const clear = () => {
    const minute = hours[0].parentElement.clientWidth / 330;
    hours.forEach((li, i) => {
      const x = (i * 30 - now) * minute;
      li.style.visibility = x > -(clock.offsetWidth / 2 + 36) && x < clock.offsetWidth / 2 + 2 ? 'hidden' : '';
    });
  };

  // The red line glides to the programme's time, and the sky with it.
  let now = column;
  let frame = 0;
  const glide = (to) => {
    cancelAnimationFrame(frame);
    const from = now;
    const began = performance.now();
    const ms = still.matches ? 0 : 380 + Math.min(420, Math.abs(to - from) * 2);
    const step = (t) => {
      const p = ms ? Math.min(1, Math.max(0, t - began) / ms) : 1;
      now = from + (to - from) * (1 - (1 - p) ** 3);
      const m = Math.round(now);
      evening.style.setProperty('--now', now.toFixed(2));
      clock.textContent = `${18 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
      clear();
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const address = (cell) => `images/evening/${cell.dataset.shot}${small.matches ? '-s' : ''}.webp`;
  const fetched = new Set();
  const fetchSoon = (cell) => {
    if (!cell || fetched.has(address(cell))) return;
    fetched.add(address(cell));
    new Image().src = address(cell);
  };
  let turn = 0;
  const picture = async (cell) => {
    const mine = ++turn;
    const img = new Image();
    img.alt = cell.dataset.alt;
    img.src = address(cell);
    // The old picture stays until the new one is there.
    const came = await img.decode().then(() => true, () => false);
    if (!came || mine !== turn) return;
    tube.append(img);
    setTimeout(() => {
      while (img.previousElementSibling) img.previousElementSibling.remove();
    }, 320);
  };

  const describe = (cell) => {
    title.textContent = cell.textContent;
    text.textContent = cell.dataset.text;
  };

  const onTop = (row) => rows[row]?.find((c) => Number(c.dataset.from) <= column && column < Number(c.dataset.to));
  const choose = (cell, { focus = false, keep = false } = {}) => {
    if (!cell) return;
    for (const c of all) {
      c.setAttribute('aria-pressed', String(c === cell));
      c.tabIndex = c === cell ? 0 : -1;
    }
    if (focus) cell.focus({ preventScroll: true });
    if (!keep) column = at(cell);
    // Where the guide is wider than the screen
    const box = grid.getBoundingClientRect();
    const here = cell.getBoundingClientRect();
    const left = box.left + cell.closest('.row').firstElementChild.offsetWidth + 6;
    if (here.left < left || here.right > box.right) grid.scrollBy({ left: here.left - left, behavior: still.matches ? 'auto' : 'smooth' });
    if (cell === chosen) return;
    chosen = cell;
    describe(cell);
    void picture(cell);
    glide(at(cell));
    const row = rows.findIndex((r) => r.includes(cell));
    fetchSoon(cell.closest('li').nextElementSibling?.firstElementChild);
    fetchSoon(onTop(row + 1));
    fetchSoon(onTop(row - 1));
  };

  for (const cell of all) {
    cell.setAttribute('role', 'button');
    cell.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      choose(cell);
    });
    cell.addEventListener('pointerenter', () => fetchSoon(cell));
  }
  choose(chosen);
  clear();
  addEventListener('resize', clear);
  small.addEventListener('change', () => void picture(chosen));
  addEventListener('load', () => setTimeout(() => (fetchSoon(rows[0][1]), fetchSoon(rows[1][0])), 600));

  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const inside = grid.contains(document.activeElement);
    const sideways = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (!inside) {
      // ◀ and ▶ do nothing else on this page, so they work as soon as the guide can be seen.
      const box = grid.getBoundingClientRect();
      if (!sideways || document.activeElement !== document.body || box.top > innerHeight - 60 || box.bottom < 60) return;
    }
    const row = rows.findIndex((r) => r.includes(chosen));
    const i = rows[row].indexOf(chosen);
    if (e.key === ' ' && inside) return e.preventDefault();
    const next = {
      ArrowLeft: () => rows[row][i - 1],
      ArrowRight: () => rows[row][i + 1],
      ArrowUp: () => onTop(row - 1),
      ArrowDown: () => onTop(row + 1),
      Home: () => rows[row][0],
      End: () => rows[row].at(-1),
    }[e.key]?.();
    // Past the first and the last row the arrows move the page again.
    if (!next) return;
    e.preventDefault();
    choose(next, { focus: true, keep: !sideways && e.key !== 'Home' && e.key !== 'End' });
  });
}

// ---------------------------------------------------------------- the newest release

const FILES = { mac: /arm64\.dmg$/, windows: /windows\.exe$/, android: /android\.apk$/, lg: /lg-test\.ipk$/, samsung: /samsung-test\.wgt$/, iphone: /iphone-test\.ipa$/ };
const NAMES = { mac: 'Mac', windows: 'Windows', android: 'Android' };
const agent = navigator.userAgent;
const system = /Android/.test(agent) ? 'android' : /Windows/.test(agent) ? 'windows' : /Macintosh/.test(agent) && navigator.maxTouchPoints < 2 ? 'mac' : null;

// There's only a test version for these, with steps of its own.
const test = /iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1) ? 'iPhone and iPad' : /Web0S|webOS/.test(agent) ? 'LG TVs' : /Tizen/.test(agent) ? 'Samsung TVs' : null;
const main = document.querySelector('[data-main]');
if (main && test) {
  main.href = '#tests';
  main.querySelector('small').textContent = `Test version for ${test}`;
}

async function newest() {
  try {
    const kept = JSON.parse(sessionStorage.getItem('release'));
    if (kept && Date.now() - kept.asked < 600_000) return kept;
  } catch {}
  const answer = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
  if (!answer.ok) throw new Error(String(answer.status));
  const r = await answer.json();
  const release = { asked: Date.now(), version: r.tag_name.replace(/^v/, ''), date: r.published_at, files: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })) };
  try {
    sessionStorage.setItem('release', JSON.stringify(release));
  } catch {}
  return release;
}

if (document.querySelector('[data-file]'))
  newest()
    .then(({ version, date, files }) => {
      const about = document.querySelector('.about');
      about.textContent = `Version ${version}, from ${new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
      for (const [key, ending] of Object.entries(FILES)) {
        const file = files.find((f) => ending.test(f.name));
        if (!file) continue;
        const size = `${Math.round(file.size / 1e6)} MB`;
        for (const a of document.querySelectorAll(`[data-file="${key}"]`)) {
          a.href = file.url;
          a.querySelector('small').textContent = size;
        }
        if (key !== system) continue;
        // This person's own device first
        const mine = document.querySelector(`.devices [data-file="${key}"]`).closest('li');
        mine.parentElement.prepend(mine);
        main.href = file.url;
        main.querySelector('b').textContent = `Download for ${NAMES[key]}`;
        main.querySelector('small').textContent = `Version ${version}, ${size}`;
      }
    })
    // Offline, or GitHub was asked too often: the links lead to the release itself.
    .catch(() => {});
