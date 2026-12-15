/* TriDeck & TriBook Shared Interactive Engine v4.2 - Enhanced Arabic & Turkish Audio */
(function () {
  // Inject no-referrer meta tag so cloud TTS works on GitHub Pages without 403 Referer blocks
  if (!document.querySelector('meta[name="referrer"]')) {
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
  }

  let currentLang = 'ar';
  let isSlideMode = false;
  let currentSlide = 0;
  let activeAudio = null;
  let isSpeaking = false;
  let speechQueue = [];
  let fallbackTimer = null;

  const langConfig = {
    ar: { dir: 'rtl', tts: 'ar', synth: 'ar-SA', slideLabel: 'وضع الشرائح', scrollLabel: 'وضع التمرير', prev: 'السابق', next: 'التالي' },
    tr: { dir: 'ltr', tts: 'tr', synth: 'tr-TR', slideLabel: 'Slayt Modu', scrollLabel: 'Kaydırma Modu', prev: 'Önceki', next: 'Sonraki' },
    en: { dir: 'ltr', tts: 'en', synth: 'en-US', slideLabel: 'Slides Mode', scrollLabel: 'Scroll Mode', prev: 'Previous', next: 'Next' }
  };

  function getSavedLang() {
    try {
      return localStorage.getItem('tribook_lang') || 'ar';
    } catch (e) {
      return 'ar';
    }
  }

  function saveLang(lang) {
    try {
      localStorage.setItem('tribook_lang', lang);
    } catch (e) {}
  }

  window.adjustSpacer = function () {
    const header = document.querySelector('.sticky-header') || document.querySelector('header');
    const spacer = document.getElementById('headerSpacer');
    if (header && spacer) {
      spacer.style.height = (header.offsetHeight + 12) + 'px';
    }
  };

  window.setLang = function (lang) {
    if (!langConfig[lang]) lang = 'ar';
    window.stopAudio();
    currentLang = lang;
    saveLang(lang);

    document.documentElement.lang = lang;
    document.documentElement.dir = langConfig[lang].dir;
    document.body.className = document.body.className.replace(/\blang-(ar|tr|en)\b/g, '').trim() + ' lang-' + lang;

    document.querySelectorAll('.lang-btn').forEach(btn => {
      const btnLang = btn.getAttribute('data-lang') || (btn.textContent.includes('العربية') ? 'ar' : btn.textContent.includes('Türkçe') ? 'tr' : 'en');
      btn.classList.toggle('active', btnLang === lang);
    });

    document.querySelectorAll('[data-lang-block]').forEach(el => {
      el.style.display = (el.getAttribute('data-lang-block') === lang) ? '' : 'none';
    });

    // Support class-based visibility (.lang-content.ar / .tr / .en)
    document.querySelectorAll('.lang-content').forEach(el => {
      el.style.display = el.classList.contains(lang) ? '' : 'none';
    });

    const modeBtn = document.getElementById('modeBtn');
    if (modeBtn) {
      modeBtn.textContent = isSlideMode ? langConfig[lang].scrollLabel : langConfig[lang].slideLabel;
    }

    updateSlideView();
    setTimeout(window.adjustSpacer, 50);
  };

  function getCards() {
    return Array.from(document.querySelectorAll('.card'));
  }

  function buildDots() {
    const dotsWrap = document.getElementById('slideDots');
    if (!dotsWrap) return;
    const cards = getCards();
    dotsWrap.innerHTML = '';
    cards.forEach((_, idx) => {
      const dot = document.createElement('span');
      dot.className = 'dot' + (idx === currentSlide ? ' active' : '');
      dot.onclick = function (e) {
        e.stopPropagation();
        window.goToSlide(idx);
      };
      dotsWrap.appendChild(dot);
    });
  }

  function updateSlideView() {
    const cards = getCards();
    const nav = document.getElementById('slideNav');
    if (!cards.length) return;

    if (!isSlideMode) {
      cards.forEach(c => {
        c.style.display = '';
        c.classList.remove('active-slide');
      });
      if (nav) nav.style.display = 'none';
      return;
    }

    if (currentSlide >= cards.length) currentSlide = 0;
    if (currentSlide < 0) currentSlide = cards.length - 1;

    cards.forEach((c, idx) => {
      if (idx === currentSlide) {
        c.style.display = 'block';
        c.classList.add('active-slide');
      } else {
        c.style.display = 'none';
        c.classList.remove('active-slide');
      }
    });

    if (nav) {
      nav.style.display = 'flex';
      const prevBtn = document.getElementById('prevSlideBtn');
      const nextBtn = document.getElementById('nextSlideBtn');
      if (prevBtn) prevBtn.textContent = langConfig[currentLang].prev;
      if (nextBtn) nextBtn.textContent = langConfig[currentLang].next;
    }

    document.querySelectorAll('#slideDots .dot').forEach((d, idx) => {
      d.classList.toggle('active', idx === currentSlide);
    });
  }

  window.toggleMode = function () {
    window.stopAudio();
    isSlideMode = !isSlideMode;
    document.body.classList.toggle('slide-mode', isSlideMode);
    const modeBtn = document.getElementById('modeBtn');
    if (modeBtn) {
      modeBtn.textContent = isSlideMode ? langConfig[currentLang].scrollLabel : langConfig[currentLang].slideLabel;
    }
    if (isSlideMode) {
      currentSlide = 0;
      buildDots();
    }
    updateSlideView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.goToSlide = function (idx) {
    window.stopAudio();
    const cards = getCards();
    if (!cards.length) return;
    currentSlide = (idx + cards.length) % cards.length;
    updateSlideView();
  };

  window.nextSlide = function () {
    window.goToSlide(currentSlide + 1);
  };

  window.prevSlide = function () {
    window.goToSlide(currentSlide - 1);
  };

  function cleanTextForTTS(rawText) {
    return rawText
      .replace(/ﷺ/g, ' صلى الله عليه وسلم ')
      .replace(/ﷻ/g, ' جل جلاله ')
      .replace(/[•▪◆●■□►▸]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitIntoChunks(text, maxLen) {
    const sentences = text.split(/([.،؛!؟?\n]+)/);
    const chunks = [];
    let current = '';
    for (let i = 0; i < sentences.length; i++) {
      const part = sentences[i];
      if ((current + part).length <= maxLen) {
        current += part;
      } else {
        if (current.trim()) chunks.push(current.trim());
        if (part.length > maxLen) {
          const words = part.split(' ');
          let sub = '';
          words.forEach(w => {
            if ((sub + ' ' + w).length <= maxLen) {
              sub = (sub + ' ' + w).trim();
            } else {
              if (sub) chunks.push(sub);
              sub = w;
            }
          });
          current = sub;
        } else {
          current = part;
        }
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks.filter(c => c.length > 0);
  }

  function clearAudioTimers() {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  }

  window.stopAudio = function () {
    isSpeaking = false;
    speechQueue = [];
    clearAudioTimers();
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.src = '';
      } catch (e) {}
      activeAudio = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
    document.querySelectorAll('.btn-audio.play').forEach(b => b.classList.remove('playing'));
  };

  function speakWithBrowserSynth(fullText, lang, btn) {
    if (!('speechSynthesis' in window)) {
      window.stopAudio();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(fullText);
      const targetCode = langConfig[lang].synth;
      utter.lang = targetCode;
      utter.rate = 0.96;

      const voices = window.speechSynthesis.getVoices() || [];
      const exactMatch = voices.find(v => v.lang && v.lang.toLowerCase() === targetCode.toLowerCase());
      const prefixMatch = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (exactMatch) utter.voice = exactMatch;
      else if (prefixMatch) utter.voice = prefixMatch;

      utter.onend = function () {
        window.stopAudio();
      };
      utter.onerror = function () {
        window.stopAudio();
      };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      window.stopAudio();
    }
  }

  function playNextCloudChunk(lang, fullText, btn) {
    if (!isSpeaking || speechQueue.length === 0) {
      window.stopAudio();
      return;
    }
    const chunk = speechQueue.shift();
    const ttsLang = langConfig[lang].tts;
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=' + encodeURIComponent(ttsLang) + '&client=gtx&q=' + encodeURIComponent(chunk);

    const audio = new Audio();
    audio.setAttribute('referrerpolicy', 'no-referrer');
    audio.preload = 'auto';
    audio.src = url;
    activeAudio = audio;

    let started = false;
    clearAudioTimers();
    fallbackTimer = setTimeout(function () {
      if (!started && isSpeaking) {
        try { audio.pause(); } catch (e) {}
        speakWithBrowserSynth(fullText, lang, btn);
      }
    }, 3000);

    audio.onplaying = function () {
      started = true;
      clearAudioTimers();
    };

    audio.onended = function () {
      clearAudioTimers();
      if (isSpeaking) {
        playNextCloudChunk(lang, fullText, btn);
      }
    };

    audio.onerror = function () {
      clearAudioTimers();
      if (isSpeaking) {
        speakWithBrowserSynth(fullText, lang, btn);
      }
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function () {
        clearAudioTimers();
        if (isSpeaking) {
          speakWithBrowserSynth(fullText, lang, btn);
        }
      });
    }
  }

  window.playCardAudio = function (btn) {
    const wasPlaying = btn && btn.classList.contains('playing');
    window.stopAudio();
    if (wasPlaying) return;

    const card = btn ? btn.closest('.card') : getCards()[currentSlide];
    if (!card) return;

    let activeBlock = card.querySelector('[data-lang-block="' + currentLang + '"]') ||
                      card.querySelector('.lang-content.' + currentLang) ||
                      card;

    const clone = activeBlock.cloneNode(true);
    clone.querySelectorAll('.audio-bar, svg, script, style, .badge').forEach(el => el.remove());
    const text = cleanTextForTTS(clone.innerText || clone.textContent || '');
    if (!text) return;

    isSpeaking = true;
    if (btn) btn.classList.add('playing');

    speechQueue = splitIntoChunks(text, 160);
    playNextCloudChunk(currentLang, text, btn);
  };

  window.speakCard = window.playCardAudio;

  // Preload voices on Android Chrome
  if ('speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = function () {
      window.speechSynthesis.getVoices();
    };
  }

  // Touch Swipe & Tap Navigation in Slide Mode
  let touchStartX = 0;
  let touchStartY = 0;

  document.addEventListener('touchstart', function (e) {
    if (!isSlideMode || e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', function (e) {
    if (!isSlideMode || e.changedTouches.length !== 1) return;
    const target = e.target;
    if (target.closest('button, a, .sticky-header, header, .audio-bar')) return;

    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (currentLang === 'ar') {
        if (dx > 0) window.nextSlide();
        else window.prevSlide();
      } else {
        if (dx < 0) window.nextSlide();
        else window.prevSlide();
      }
    }
  }, { passive: true });

  document.addEventListener('DOMContentLoaded', function () {
    const initial = getSavedLang();
    window.setLang(initial);
    window.adjustSpacer();
    window.addEventListener('resize', window.adjustSpacer);
  });
})();
