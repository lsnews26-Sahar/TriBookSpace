(function() {
  var currentLang = 'ar';
  var isSlideMode = false;
  var currentSlideIdx = 0;
  var activeAudio = null;
  var currentUtterance = null;
  var currentBtn = null;
  var stopPlaybackFlag = false;

  var UI = {
    ar: {
      author: "تأليف / مهندسة سحر زكي | باحثة وكاتبة",
      platform: "منصة TriBook Space للكتب التفاعلية",
      slides: "وضع الشرائح",
      scroll: "وضع القراءة",
      pdf: "حفظ PDF / طباعة",
      listen: "🔊 استماع",
      stop: "⏹ إيقاف",
      prev: "السابق",
      next: "التالي",
      home: "الفهرس الرئيسي",
      prevCh: "الفصل السابق",
      nextCh: "الفصل التالي",
      footer: "© جميع الحقوق محفوظة — منصة TriBook Space للكتب التفاعلية | تأليف: م. سحر زكي"
    },
    tr: {
      author: "Yazar / Müh. Sahar Zaki | Araştırmacı ve Yazar",
      platform: "TriBook Space Etkileşimli Kitap Platformu",
      slides: "Slayt Modu",
      scroll: "Okuma Modu",
      pdf: "PDF Kaydet / Yazdır",
      listen: "🔊 Dinle",
      stop: "⏹ Durdur",
      prev: "Önceki",
      next: "Sonraki",
      home: "Ana İçindekiler",
      prevCh: "Önceki Bölüm",
      nextCh: "Sonraki Bölüm",
      footer: "© Tüm Hakları Saklıdır — TriBook Space Etkileşimli Kitap Platformu | Müh. Sahar Zaki"
    },
    en: {
      author: "By Eng. Sahar Zaki | Researcher & Author",
      platform: "TriBook Space Interactive Books Platform",
      slides: "Slides Mode",
      scroll: "Scroll Mode",
      pdf: "Save PDF / Print",
      listen: "🔊 Listen",
      stop: "⏹ Stop",
      prev: "Previous",
      next: "Next",
      home: "Main Index",
      prevCh: "Previous Chapter",
      nextCh: "Next Chapter",
      footer: "© All Rights Reserved — TriBook Space Interactive Books Platform | Eng. Sahar Zaki"
    }
  };

  function adjustSpacer() {
    var hdr = document.getElementById('fixed-header');
    var sp = document.getElementById('header-spacer');
    if (hdr && sp) {
      sp.style.height = (hdr.offsetHeight + 12) + 'px';
    }
  }

  function stopAudio() {
    stopPlaybackFlag = true;
    try {
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.src = "";
        activeAudio = null;
      }
    } catch (e) {}
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {}
    currentUtterance = null;
    if (currentBtn) {
      currentBtn.classList.remove('playing');
      currentBtn.innerHTML = UI[currentLang].listen;
      currentBtn = null;
    }
  }

  function splitSentences(text) {
    var cleaned = text.replace(/ﷺ/g, " صلى الله عليه وسلم ").replace(/\s+/g, " ").trim();
    var parts = cleaned.match(/[^.!?؟؛،
]+[.!?؟؛،
]*/g) || [cleaned];
    var chunks = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      if (p.length <= 160) {
        chunks.push(p);
      } else {
        var words = p.split(' ');
        var cur = '';
        for (var j = 0; j < words.length; j++) {
          if ((cur + ' ' + words[j]).length > 150) {
            if (cur) chunks.push(cur.trim());
            cur = words[j];
          } else {
            cur += (cur ? ' ' : '') + words[j];
          }
        }
        if (cur) chunks.push(cur.trim());
      }
    }
    return chunks;
  }

  function speakNativeFallback(text, lang, btn) {
    if (!('speechSynthesis' in window)) {
      stopAudio();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var cleanText = text.replace(/ﷺ/g, " صلى الله عليه وسلم ");
      var utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = lang === 'ar' ? 'ar-SA' : (lang === 'tr' ? 'tr-TR' : 'en-US');
      utter.rate = 0.95;

      var voices = window.speechSynthesis.getVoices();
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.toLowerCase().indexOf(lang) === 0) {
          utter.voice = voices[i];
          break;
        }
      }

      currentUtterance = utter;
      utter.onend = function() {
        if (currentBtn === btn) stopAudio();
      };
      utter.onerror = function() {
        if (currentBtn === btn) stopAudio();
      };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      stopAudio();
    }
  }

  function playCloudChunks(chunks, idx, lang, btn, fullText) {
    if (stopPlaybackFlag || idx >= chunks.length) {
      if (currentBtn === btn) stopAudio();
      return;
    }
    var q = encodeURIComponent(chunks[idx]);
    var url = "https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=" + lang + "&q=" + q;
    var audio = new Audio();
    try {
      audio.referrerPolicy = "no-referrer";
    } catch (e) {}
    activeAudio = audio;

    var fallbackTriggered = false;
    var timer = setTimeout(function() {
      if (!fallbackTriggered && activeAudio === audio && audio.paused) {
        fallbackTriggered = true;
        try { audio.pause(); } catch (e) {}
        speakNativeFallback(fullText, lang, btn);
      }
    }, 3000);

    audio.onplaying = function() {
      clearTimeout(timer);
    };

    audio.onended = function() {
      clearTimeout(timer);
      if (!stopPlaybackFlag && currentBtn === btn) {
        playCloudChunks(chunks, idx + 1, lang, btn, fullText);
      }
    };

    audio.onerror = function() {
      clearTimeout(timer);
      if (!fallbackTriggered && !stopPlaybackFlag && currentBtn === btn) {
        fallbackTriggered = true;
        speakNativeFallback(fullText, lang, btn);
      }
    };

    audio.src = url;
    var playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function() {
        clearTimeout(timer);
        if (!fallbackTriggered && !stopPlaybackFlag && currentBtn === btn) {
          fallbackTriggered = true;
          speakNativeFallback(fullText, lang, btn);
        }
      });
    }
  }

  function handleSpeakClick(btn, cardEl) {
    if (currentBtn === btn) {
      stopAudio();
      return;
    }
    stopAudio();
    stopPlaybackFlag = false;
    currentBtn = btn;
    btn.classList.add('playing');
    btn.innerHTML = UI[currentLang].stop;

    var block = cardEl.querySelector('.lang-block[data-lang="' + currentLang + '"]');
    if (!block) {
      stopAudio();
      return;
    }
    var titleEl = block.querySelector('.card-title');
    var items = block.querySelectorAll('.bullet-list li');
    var parts = [];
    if (titleEl) parts.push(titleEl.textContent.trim());
    for (var i = 0; i < items.length; i++) {
      parts.push(items[i].textContent.trim());
    }
    var fullText = parts.join('. ');
    var chunks = splitSentences(fullText);

    if (currentLang === 'en') {
      speakNativeFallback(fullText, 'en', btn);
    } else {
      playCloudChunks(chunks, 0, currentLang, btn, fullText);
    }
  }

  function renderSlides() {
    var cards = document.querySelectorAll('.slide-card');
    var nav = document.getElementById('slide-nav');
    var dotsContainer = document.getElementById('slide-dots');
    var counter = document.getElementById('slide-counter');

    if (!cards.length) return;

    if (!isSlideMode) {
      document.body.classList.remove('slide-mode');
      for (var i = 0; i < cards.length; i++) {
        cards[i].classList.remove('active-slide');
      }
      if (nav) nav.style.display = 'none';
      return;
    }

    document.body.classList.add('slide-mode');
    if (nav) nav.style.display = 'flex';

    if (currentSlideIdx < 0) currentSlideIdx = 0;
    if (currentSlideIdx >= cards.length) currentSlideIdx = cards.length - 1;

    for (var j = 0; j < cards.length; j++) {
      if (j === currentSlideIdx) {
        cards[j].classList.add('active-slide');
      } else {
        cards[j].classList.remove('active-slide');
      }
    }

    if (counter) {
      counter.textContent = (currentSlideIdx + 1) + ' / ' + cards.length;
    }

    if (dotsContainer) {
      dotsContainer.innerHTML = '';
      for (var k = 0; k < cards.length; k++) {
        (function(idx) {
          var dot = document.createElement('span');
          dot.className = 'dot' + (idx === currentSlideIdx ? ' active' : '');
          dot.onclick = function(e) {
            e.stopPropagation();
            stopAudio();
            currentSlideIdx = idx;
            renderSlides();
          };
          dotsContainer.appendChild(dot);
        })(k);
      }
    }
  }

  function setLanguage(lang) {
    if (!UI[lang]) lang = 'ar';
    stopAudio();
    currentLang = lang;
    try {
      localStorage.setItem('tribook_lang', lang);
    } catch (e) {}

    document.body.setAttribute('data-lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = (lang === 'ar') ? 'rtl' : 'ltr';

    var langBtns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < langBtns.length; i++) {
      var bLang = langBtns[i].getAttribute('data-lang-btn');
      if (bLang === lang) {
        langBtns[i].classList.add('active');
      } else {
        langBtns[i].classList.remove('active');
      }
    }

    var blocks = document.querySelectorAll('.lang-block');
    for (var j = 0; j < blocks.length; j++) {
      if (blocks[j].getAttribute('data-lang') === lang) {
        blocks[j].classList.add('active');
      } else {
        blocks[j].classList.remove('active');
      }
    }

    var t = UI[lang];
    var authorEl = document.getElementById('hdr-author');
    var platEl = document.getElementById('hdr-platform');
    var modeBtn = document.getElementById('btn-mode');
    var pdfBtn = document.getElementById('btn-pdf');
    var prevBtn = document.getElementById('btn-prev');
    var nextBtn = document.getElementById('btn-next');
    var footerEl = document.getElementById('site-footer');

    if (authorEl) authorEl.textContent = t.author;
    if (platEl) platEl.textContent = t.platform;
    if (modeBtn) modeBtn.textContent = isSlideMode ? t.scroll : t.slides;
    if (pdfBtn) pdfBtn.textContent = t.pdf;
    if (prevBtn) prevBtn.textContent = t.prev;
    if (nextBtn) nextBtn.textContent = t.next;
    if (footerEl) footerEl.textContent = t.footer;

    var speakBtns = document.querySelectorAll('.speak-btn');
    for (var k = 0; k < speakBtns.length; k++) {
      speakBtns[k].innerHTML = t.listen;
    }

    var chLinks = document.querySelectorAll('[data-i18n]');
    for (var m = 0; m < chLinks.length; m++) {
      var key = chLinks[m].getAttribute('data-i18n');
      if (t[key]) chLinks[m].textContent = t[key];
    }

    adjustSpacer();
  }

  function init() {
    var metaRef = document.querySelector('meta[name="referrer"]');
    if (!metaRef) {
      metaRef = document.createElement('meta');
      metaRef.name = 'referrer';
      metaRef.content = 'no-referrer';
      document.head.appendChild(metaRef);
    }

    var langBtns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < langBtns.length; i++) {
      (function(btn) {
        btn.onclick = function() {
          setLanguage(btn.getAttribute('data-lang-btn'));
        };
      })(langBtns[i]);
    }

    var modeBtn = document.getElementById('btn-mode');
    if (modeBtn) {
      modeBtn.onclick = function() {
        stopAudio();
        isSlideMode = !isSlideMode;
        modeBtn.textContent = isSlideMode ? UI[currentLang].scroll : UI[currentLang].slides;
        renderSlides();
      };
    }

    var pdfBtn = document.getElementById('btn-pdf');
    if (pdfBtn) {
      pdfBtn.onclick = function() {
        stopAudio();
        var wasSlide = isSlideMode;
        if (wasSlide) {
          isSlideMode = false;
          renderSlides();
        }
        setTimeout(function() {
          window.print();
          if (wasSlide) {
            isSlideMode = true;
            renderSlides();
          }
        }, 150);
      };
    }

    var prevBtn = document.getElementById('btn-prev');
    if (prevBtn) {
      prevBtn.onclick = function(e) {
        e.stopPropagation();
        stopAudio();
        if (currentSlideIdx > 0) {
          currentSlideIdx--;
          renderSlides();
        }
      };
    }

    var nextBtn = document.getElementById('btn-next');
    if (nextBtn) {
      nextBtn.onclick = function(e) {
        e.stopPropagation();
        stopAudio();
        var total = document.querySelectorAll('.slide-card').length;
        if (currentSlideIdx < total - 1) {
          currentSlideIdx++;
          renderSlides();
        }
      };
    }

    var cards = document.querySelectorAll('.slide-card');
    for (var c = 0; c < cards.length; c++) {
      (function(card) {
        var headerRow = card.querySelector('.card-top-bar');
        if (!headerRow) {
          headerRow = document.createElement('div');
          headerRow.className = 'card-top-bar';
          var badge = card.querySelector('.card-badge');
          if (badge) {
            card.insertBefore(headerRow, badge);
            headerRow.appendChild(badge);
          } else {
            card.insertBefore(headerRow, card.firstChild);
          }
        }
        var existingBtn = headerRow.querySelector('.speak-btn');
        if (!existingBtn) {
          var sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.className = 'speak-btn';
          sBtn.innerHTML = UI[currentLang].listen;
          sBtn.onclick = function(ev) {
            ev.stopPropagation();
            handleSpeakClick(sBtn, card);
          };
          headerRow.appendChild(sBtn);
        }
      })(cards[c]);
    }

    var touchStartX = 0;
    var touchStartY = 0;
    var mainEl = document.querySelector('.main-container') || document.body;

    mainEl.addEventListener('touchstart', function(e) {
      if (!isSlideMode || !e.changedTouches || !e.changedTouches.length) return;
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    mainEl.addEventListener('touchend', function(e) {
      if (!isSlideMode || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].screenX - touchStartX;
      var dy = e.changedTouches[0].screenY - touchStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        var total = document.querySelectorAll('.slide-card').length;
        var goNext = (currentLang === 'ar') ? (dx > 0) : (dx < 0);
        if (goNext && currentSlideIdx < total - 1) {
          stopAudio();
          currentSlideIdx++;
          renderSlides();
        } else if (!goNext && currentSlideIdx > 0) {
          stopAudio();
          currentSlideIdx--;
          renderSlides();
        }
      }
    }, { passive: true });

    var savedLang = 'ar';
    try {
      var st = localStorage.getItem('tribook_lang');
      if (st && UI[st]) savedLang = st;
    } catch (e) {}

    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.getVoices(); } catch (e) {}
    }

    setLanguage(savedLang);
    renderSlides();
    window.addEventListener('resize', adjustSpacer);
    setTimeout(adjustSpacer, 200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
