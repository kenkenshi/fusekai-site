// マイベスト10の選出枠は発表順。蔵書の冊数・作品数には加えない。
const bestTen = (() => {
  const rounds = {
    latest: {
      video: 'https://www.youtube.com/watch?v=2iR3aC99jtA&t=2518s',
      items: [
        'クズ男のポエム',
        {
          title: '鬼と天国シリーズ', names: ['鬼と天国'], volume: '4冊',
          parts: '鬼と天国（上・下）／鬼と天国 再／鬼と天国 及'
        },
        'そんなに言うなら抱いてやる',
        '何それ愛かよ',
        'ジェラシー',
        'シュガードラッグ',
        { title: '朔ヒロ先生の遊郭シリーズ', names: ['明烏夢恋唄', '羅城恋月夜', '恋染龍雨衣'] },
        'ノっぴきならぬ',
        '雷神とリーマン',
        'シャングリラの鳥'
      ]
    },
    previous: {
      video: 'https://www.youtube.com/watch?v=mG4iqMEx-js',
      items: [
        '暴いて、その目で',
        'アフターグロウ',
        'コワモテの隣人がΩだった時の対処法',
        'ヒーリングパラドックス',
        'えっちなお尻じゃダメですか？',
        'やたもも',
        '后宮のオメガ',
        '悪癖',
        '変態ストーカーに狙われてます',
        '食らいついてよ、旦那さま'
      ]
    }
  };
  const list = $('p-best');
  const gallery = list.querySelector('.gallery');
  const status = list.querySelector('.loading');
  const detail = $('p-best-work');
  const choices = detail.querySelector('.series-controls');
  const shelf = detail.querySelector('.shelf-link');
  const positions = new Map();
  let period, picks, selected, failed = false;

  function elt(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function btn(cls) {
    const el = elt('button', cls);
    el.type = 'button';
    return el;
  }
  function giftBadge() {
    const badge = elt('span', 'badge');
    badge.title = 'お嬢からのプレゼント';
    badge.innerHTML = GIFT_SVG;
    return badge;
  }
  function thumb(pic, alt = '') {
    const fallback = () => elt('span', 'no-photo', '表紙なし');
    if (!pic.img) return fallback();
    const img = elt('img');
    const size = alt ? 600 : 400;
    img.alt = alt;
    img.dataset.src = imgAt(pic.img, size);
    img.dataset.backup = imgBackup(pic.img, size);
    loadImg(img);
    // 本棚と共通の予備画像も読めないときだけ、代わりの表示を出す。
    img.addEventListener('error', () => {
      if (img.complete && !img.naturalWidth) img.replaceWith(fallback());
    });
    return img;
  }

  function cover(name) {
    const book = books.find(b => !b.isSeries && b.title === name);
    if (!book) return { name };
    const { img, gift, author, vol, memo } = book;
    const volume = vol.normalize('NFKC').replace(/^積読[\s:・,]*/, '').replace(/~/g, '〜');
    // 読む前に書いたメモは、選出時のひとこととして掲載しない。
    const old = name === 'シュガードラッグ' && memo.includes('これから読む');
    return { name, img, gift, author, volume, memo: old ? '' : memo, inShelf: true };
  }
  function readPicks() {
    return rounds[period].items.map(item => {
      if (typeof item === 'string') return { title: item, covers: [cover(item)] };
      return { ...item, covers: item.names.map(cover) };
    });
  }
  const position = item => positions.get(item.title) || 0;
  const workHash = pic => '#best/' + period + '/' + encodeURIComponent(pic.name);

  // 一覧と詳細で同じ表紙送りを使う。一覧では移動ボタンを作品ボタンの外に置く。
  function setupPhotos(frame, item, initial, onChange, opener) {
    const photos = item.covers;
    const total = photos.length;
    const image = pic => thumb(pic, opener ? '' : pic.name + 'の表紙');
    if (total === 1) {
      frame.append(image(photos[0]));
      if (opener && photos[0].gift) frame.append(giftBadge());
      return;
    }
    frame.classList.add('reel');
    const track = elt('span', 'cover-track');
    const dots = elt('span', 'cover-dots');
    const count = elt('span', 'cover-count');
    const arrows = elt('div', 'cover-arrows');
    const prev = btn('cover-move'), next = btn('cover-move');
    arrows.append(prev, next);
    prev.setAttribute('aria-label', '前の表紙');
    next.setAttribute('aria-label', '次の表紙');
    dots.setAttribute('aria-hidden', 'true');
    count.setAttribute('aria-hidden', 'true');
    photos.forEach(pic => {
      const img = image(pic);
      img.draggable = false;
      track.append(img);
      dots.append(elt('i'));
    });
    frame.append(track, count, dots);
    if (opener) {
      opener.parentElement.classList.add('series-card');
      opener.after(arrows);
      frame.append(giftBadge());
    } else {
      frame.append(arrows);
      frame.tabIndex = 0;
      frame.setAttribute('role', 'group');
      frame.setAttribute('aria-label', '左右の矢印キーで表紙を切り替え');
    }

    const limit = i => Math.max(0, Math.min(total - 1, i));
    let active = limit(initial);
    function align(i) {
      active = limit(i);
      const pic = photos[active];
      track.style.transform = 'translate3d(' + (-100 * active) + '%,0,0)';
      count.textContent = (active + 1) + '/' + total;
      prev.disabled = active === 0;
      next.disabled = active === total - 1;
      Array.from(dots.children).forEach((dot, j) => dot.classList.toggle('current', j === active));
      Array.from(track.children).forEach((img, j) => img.setAttribute('aria-hidden', j !== active));
      if (opener) {
        opener.dataset.part = active;
        opener.querySelector('.by').textContent = pic.name;
        opener.setAttribute('aria-label', item.title + '、' + pic.name + '、全' + total + '枚中' + (active + 1) + '枚目。作品を開く');
        frame.querySelector('.badge').hidden = !pic.gift;
      }
    }
    function select(i) {
      const prior = active;
      align(i);
      if (active !== prior) onChange(active);
    }
    prev.onclick = () => select(active - 1);
    next.onclick = () => select(active + 1);
    (opener || frame).addEventListener('keydown', ev => {
      const target = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: total - 1 }[ev.key];
      if (typeof target === 'number') { ev.preventDefault(); select(target); }
    });

    // 縦のスクロールと横のスワイプを判別し、指を離した瞬間に詳細を開かない。
    let drag = null, blockClick = false;
    frame.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0 || ev.target.closest('.cover-move')) return;
      blockClick = false;
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, at: ev.timeStamp, locked: false };
      frame.setPointerCapture(ev.pointerId);
    });
    frame.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      let x = ev.clientX - drag.x;
      const y = ev.clientY - drag.y;
      if (!drag.locked) {
        if (Math.max(Math.abs(x), Math.abs(y)) < 6) return;
        blockClick = true;
        if (Math.abs(y) > Math.abs(x)) { drag = null; return; }
        drag.locked = true;
        frame.classList.add('is-moving');
      }
      if ((active === 0 && x > 0) || (active === total - 1 && x < 0)) x *= .18;
      x = Math.max(-frame.clientWidth, Math.min(frame.clientWidth, x));
      track.style.transform = 'translate3d(calc(' + (-100 * active) + '% + ' + x + 'px),0,0)';
    });
    function finish(ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      const state = drag;
      drag = null;
      frame.classList.remove('is-moving');
      if (!state.locked) return;
      const dx = ev.clientX - state.x;
      const moved = Math.abs(dx) > Math.min(54, frame.clientWidth * .20)
        || (ev.timeStamp - state.at < 240 && Math.abs(dx) > 16);
      select(ev.type === 'pointerup' && moved ? active - Math.sign(dx) : active);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      frame.addEventListener(type, finish);
    }
    frame.addEventListener('click', ev => {
      if (blockClick && ev.detail !== 0 && !ev.target.closest('.cover-move')) {
        ev.preventDefault();
        ev.stopPropagation();
        blockClick = false;
      }
    }, true);
    let wheel = 0, timer, turned = false;
    frame.addEventListener('wheel', ev => {
      if (ev.ctrlKey || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
      ev.preventDefault();
      clearTimeout(timer);
      timer = setTimeout(() => { wheel = 0; turned = false; }, 190);
      wheel += ev.deltaX;
      if (!turned && Math.abs(wheel) > 26) {
        turned = true;
        select(active + Math.sign(wheel));
      }
    }, { passive: false });
    align(active);
    return select;
  }

  function showList() {
    gallery.replaceChildren();
    picks.forEach((item, n) => {
      const li = elt('li');
      const opener = btn('book');
      opener.dataset.pick = n;
      const frame = elt('span', 'frame');
      const caption = elt('span', 'by', item.covers[0].author);
      if (item.covers.length > 1) caption.setAttribute('aria-live', 'polite');
      opener.append(frame, elt('span', 'title', item.title), caption);
      li.append(opener);
      gallery.append(li);
      setupPhotos(frame, item, position(item), i => positions.set(item.title, i), opener);
      opener.onclick = () => {
        go(workHash(item.covers[position(item)]));
        history.replaceState({ fromBest: period }, '', location.href);
      };
    });
  }

  function showDetail(item, slide) {
    selected = item;
    const frame = elt('div', 'big-photo frame');
    detail.querySelector('.big-photo').replaceWith(frame);
    detail.querySelector('h1').textContent = item.title;
    const parts = detail.querySelector('.parts');
    parts.hidden = !item.parts;
    parts.textContent = item.parts || '';

    function showPhoto(i) {
      positions.set(item.title, i);
      const pic = item.covers[i];
      detail.querySelector('.by').textContent = [pic.author, item.volume || pic.volume].filter(Boolean).join('　');
      const voice = detail.querySelector('.voice');
      voice.textContent = pic.memo || '';
      voice.hidden = !pic.memo;
      shelf.hidden = !pic.inShelf;
      shelf.href = '#work/' + encodeURIComponent(pic.name);
      Array.from(choices.children).forEach((b, j) => b.setAttribute('aria-pressed', j === i));
    }
    const select = setupPhotos(frame, item, slide, i => {
      showPhoto(i);
      history.replaceState(history.state, '', workHash(item.covers[i]));
    });
    choices.hidden = item.covers.length === 1;
    choices.replaceChildren();
    if (!choices.hidden) item.covers.forEach((pic, i) => {
      const choice = btn();
      choice.append(thumb(pic), elt('span', '', pic.name));
      choice.onclick = () => select(i);
      choices.append(choice);
    });
    showPhoto(slide);
  }

  function open(which, name) {
    period = which === 'previous' ? 'previous' : 'latest';
    const previous = period === 'previous';
    const label = previous ? '前回' : '今回';
    list.querySelectorAll('[data-period]').forEach(b => b.setAttribute('aria-pressed', b.dataset.period === period));
    const video = list.querySelector('.video');
    video.href = rounds[period].video;
    video.setAttribute('aria-label', label + 'の発表動画を見る');
    list.querySelector('.next-set').textContent = (previous ? '今回' : '前回') + 'の10選を見る　›';
    gallery.setAttribute('aria-label', label + 'の10選');
    // 直リンクは本棚の読み込みが済んだときにもう一度 route() が呼ばれる。
    if (!books.length && !failed) return 'best';
    status.hidden = !failed;
    picks = readPicks();
    const item = name && picks.find(p => p.covers.some(pic => pic.name === name));
    if (item) {
      showDetail(item, item.covers.findIndex(pic => pic.name === name));
      return 'best-work';
    }
    showList();
    return 'best';
  }

  function changePeriod(next) {
    if (next === period) return;
    history.replaceState(null, '', '#best/' + next);
    route(false);
    list.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }
  list.querySelectorAll('[data-period]').forEach(b => b.onclick = () => changePeriod(b.dataset.period));
  list.querySelector('.next-set').onclick = () => changePeriod(period === 'previous' ? 'latest' : 'previous');
  detail.querySelector('[data-best-back]').onclick = () => {
    if (history.state?.fromBest === period) history.back();
    else go('#best/' + period);
  };
  detail.querySelectorAll('[data-step]').forEach(b => {
    b.onclick = () => {
      const next = (picks.indexOf(selected) + picks.length + Number(b.dataset.step)) % picks.length;
      const item = picks[next];
      const slide = position(item);
      history.replaceState(history.state, '', workHash(item.covers[slide]));
      showDetail(item, slide);
      window.scrollTo(0, 0);
    };
  });
  shelf.onclick = ev => {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    go(shelf.hash);
  };
  function loadFailed() {
    failed = true;
    status.textContent = '本棚を読み込めませんでした。時間をおいて開き直してください。';
    if (document.body.dataset.page === 'best') route(true);
  }
  return { open, loadFailed };
})();
