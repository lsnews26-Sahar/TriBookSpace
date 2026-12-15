let currentLang = 'ar';
let isSlidesMode = false;
let currentSlide = 0;
let currentAudio = null;

const UI_LABELS = {
  ar: {
    author: 'تأليف / مهندسة سحر زكي | باحثة وكاتبة',
    platform: 'منصة TriBook Space للكتب التفاعلية',
    slidesBtn: 'وضع الشرائح',
    scrollBtn: 'عرض التمرير',
    pdfBtn: 'حفظ PDF / طباعة',
    listen: '🔊 استماع',
    stop: '⏹ إيقاف',
    prev: 'السابق',
    next: 'التالي',
    toc: 'الفهرس الرئيسي',
    prevCh: 'الفصل السابق',
    nextCh: 'الفصل التالي'
  },
  tr: {
    author: 'Yazar / Müh. Sahar Zaki | Araştırmacı & Yazar',
    platform: 'TriBook Space Etkileşimli Kitap Platformu',
    slidesBtn: 'Slayt Modu',
    scrollBtn: 'Kaydırma Görünümü',
    pdfBtn: 'PDF Kaydet / Yazdır',
    listen: '🔊 Dinle',
    stop: '⏹ Durdur',
    prev: 'Önceki',
    next: 'Sonraki',
    toc: 'Ana İçindekiler',
    prevCh: 'Önceki Bölüm',
    nextCh: 'Sonraki Bölüm'
  },
  en: {
    author: 'By Eng. Sahar Zaki | Researcher & Author',
    platform: 'TriBook Space Interactive Books',
    slidesBtn: 'Slides Mode',
    scrollBtn: 'Scroll View',
    pdfBtn: 'Save PDF / Print',
    listen: '🔊 Listen',
    stop: '⏹ Stop',
    prev: 'Previous',
    next: 'Next',
    toc: 'Main Index',
    prevCh: 'Previous Chapter',
    nextCh: 'Next Chapter'
  }
};

function adjustSpacer() {
  const hdr = document.getElementById('fixedHeader');
  const spc = document.getElementById('headerSpacer');
  if (hdr && spc) {
    spc.style.height = (hdr.offsetHeight + 10) + 'px';
  }
}

function stopAudio() {
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
  } catch (e) {}
}

function speakCard(btn) {
  stopAudio();
  const card = btn.closest('.card');
  if (!card) return;
  const title = card.querySelector('h2') ? card.querySelector('h2').innerText : '';
  const items = Array.from(card.querySelectorAll('li')).map(li => li.innerText).join('. ');
  const fullText = (title + '. ' + items).trim();
  if (!fullText) return;

  const langCode = currentLang === 'ar' ? 'ar' : (currentLang === 'tr' ? 'tr' : 'en');
  if (langCode === 'ar' || langCode === 'tr') {
    playCloudTTS(fullText, langCode);
  } else {
    try {
      if ('speechSynthesis' in window) {
        const utt = new SpeechSynthesisUtterance(fullText);
        utt.lang = 'en-US';
        utt.rate = 0.95;
        window.speechSynthesis.speak(utt);
      } else {
        playCloudTTS(fullText, 'en');
      }
    } catch (e) {
      playCloudTTS(fullText, 'en');
    }
  }
}

function playCloudTTS(text, lang) {
  const chunks = [];
  const sentences = text.split(/[.،؛!؟\n]+/).map(s => s.trim()).filter(Boolean);
  for (const s of sentences) {
    if (s.length <= 160) {
      chunks.push(s);
    } else {
      for (let i = 0; i < s.length; i += 160) {
        chunks.push(s.slice(i, i + 160));
      }
    }
  }
  let idx = 0;
  function nextChunk() {
    if (idx >= chunks.length) return;
    const q = encodeURIComponent(chunks[idx]);
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + lang + '&q=' + q;
    currentAudio = new Audio(url);
    currentAudio.onended = () => { idx++; nextChunk(); };
    currentAudio.onerror = () => { idx++; nextChunk(); };
    currentAudio.play().catch(() => {});
  }
  nextChunk();
}

function setLanguage(lang) {
  stopAudio();
  currentLang = lang;
  try { localStorage.setItem('tribook_lang', lang); } catch (e) {}

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.remove('theme-ar', 'theme-tr', 'theme-en');
  document.body.classList.add('theme-' + lang);

  ['ar', 'tr', 'en'].forEach(l => {
    const b = document.getElementById('btn-' + l);
    if (b) b.classList.toggle('active', l === lang);
  });

  const t = UI_LABELS[lang];
  const authEl = document.getElementById('authorLine');
  const platEl = document.getElementById('platformLine');
  const modeEl = document.getElementById('modeBtn');
  const pdfEl = document.getElementById('pdfBtn');
  if (authEl) authEl.innerText = t.author;
  if (platEl) platEl.innerText = t.platform;
  if (modeEl) modeEl.innerText = isSlidesMode ? t.scrollBtn : t.slidesBtn;
  if (pdfEl) pdfEl.innerText = t.pdfBtn;

  const prevS = document.getElementById('prevSlideBtn');
  const nextS = document.getElementById('nextSlideBtn');
  if (prevS) prevS.innerText = t.prev;
  if (nextS) nextS.innerText = t.next;

  const tocL = document.getElementById('navToc');
  const prevC = document.getElementById('navPrevCh');
  const nextC = document.getElementById('navNextCh');
  if (tocL) tocL.innerText = t.toc;
  if (prevC) prevC.innerText = t.prevCh;
  if (nextC) nextC.innerText = t.nextCh;

  renderCards();
  adjustSpacer();
}

function renderCards() {
  const container = document.getElementById('cardsContainer');
  if (!container || !window.CHAPTER_DATA) return;
  const cards = window.CHAPTER_DATA[currentLang] || window.CHAPTER_DATA['ar'];
  const t = UI_LABELS[currentLang];

  container.innerHTML = cards.map((c, idx) => `
    <article class="card ${idx === currentSlide ? 'active-slide' : ''}" data-index="${idx}">
      <span class="card-badge">${c.badge}</span>
      <h2>${c.title}</h2>
      <ul>${c.points.map(p => `<li>${p}</li>`).join('')}</ul>
      ${c.svg ? `<div class="visual-box">${c.svg}</div>` : ''}
      ${c.tocHtml ? c.tocHtml : ''}
      <div class="audio-bar">
        <button type="button" class="audio-btn" onclick="speakCard(this)">${t.listen}</button>
        <button type="button" class="audio-btn stop" onclick="stopAudio()">${t.stop}</button>
      </div>
    </article>
  `).join('');

  renderDots(cards.length);
}

function renderDots(count) {
  const dotsWrap = document.getElementById('dotsWrap');
  if (!dotsWrap) return;
  dotsWrap.innerHTML = Array.from({ length: count }, (_, i) =>
    `<span class="dot ${i === currentSlide ? 'active' : ''}" onclick="goToSlide(${i})"></span>`
  ).join('');
}

function toggleSlidesMode() {
  isSlidesMode = !isSlidesMode;
  document.body.classList.toggle('slides-mode', isSlidesMode);
  const modeEl = document.getElementById('modeBtn');
  const t = UI_LABELS[currentLang];
  if (modeEl) modeEl.innerText = isSlidesMode ? t.scrollBtn : t.slidesBtn;
  updateSlideView();
}

function updateSlideView() {
  const cards = document.querySelectorAll('.card');
  if (!cards.length) return;
  if (currentSlide >= cards.length) currentSlide = 0;
  if (currentSlide < 0) currentSlide = cards.length - 1;
  cards.forEach((c, i) => c.classList.toggle('active-slide', i === currentSlide));
  renderDots(cards.length);
}

function goToSlide(idx) {
  stopAudio();
  currentSlide = idx;
  updateSlideView();
}

function changeSlide(delta) {
  stopAudio();
  currentSlide += delta;
  updateSlideView();
}

let touchStartX = 0;
document.addEventListener('touchstart', e => {
  if (!isSlidesMode) return;
  touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

document.addEventListener('touchend', e => {
  if (!isSlidesMode) return;
  const diff = e.changedTouches[0].screenX - touchStartX;
  if (Math.abs(diff) > 45) {
    const isRtl = currentLang === 'ar';
    if (diff < 0) {
      changeSlide(isRtl ? -1 : 1);
    } else {
      changeSlide(isRtl ? 1 : -1);
    }
  }
}, { passive: true });

window.addEventListener('resize', adjustSpacer);
window.addEventListener('DOMContentLoaded', () => {
  let saved = 'ar';
  try { saved = localStorage.getItem('tribook_lang') || 'ar'; } catch (e) {}
  setLanguage(saved);
});
