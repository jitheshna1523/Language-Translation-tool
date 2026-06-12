// app.js - Language Translation Tool Logic

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const sourceText = document.getElementById('source-text');
  const targetText = document.getElementById('target-text');
  const targetTransliteration = document.getElementById('target-transliteration');
  
  const sourceDropdown = document.getElementById('source-dropdown');
  const targetDropdown = document.getElementById('target-dropdown');
  
  const swapBtn = document.getElementById('swap-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  
  // Settings Button and Modal Elements
  const settingsBtn = document.getElementById('settings-btn');
  const modalBackdrop = document.getElementById('settings-modal-backdrop');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const cancelSettingsBtn = document.getElementById('cancel-settings-btn');
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  
  const engineSelect = document.getElementById('engine-select');
  const googleKeyInput = document.getElementById('google-api-key');
  const azureKeyInput = document.getElementById('azure-api-key');
  const azureRegionInput = document.getElementById('azure-region');
  const sourceVoiceSelect = document.getElementById('source-voice-select');
  const targetVoiceSelect = document.getElementById('target-voice-select');
  
  // Action Buttons
  const micBtn = document.getElementById('mic-btn');
  const clearBtn = document.getElementById('clear-btn');
  const readSourceBtn = document.getElementById('read-source-btn');
  const readTargetBtn = document.getElementById('read-target-btn');
  const copyTargetBtn = document.getElementById('copy-target-btn');
  
  // Dashboard Panels
  const historyListEl = document.getElementById('history-list');
  const favoritesListEl = document.getElementById('favorites-list');
  const clearHistoryBtn = document.getElementById('clear-history-btn');
  const clearFavoritesBtn = document.getElementById('clear-favorites-btn');
  const loadingOverlay = document.getElementById('loading-overlay');
  
  // Character counter
  const charCounter = document.getElementById('char-counter');

  // Application State & Settings
  let currentSourceLang = 'auto';
  let currentTargetLang = 'es';
  let detectedLangCode = ''; // Stores detected lang if source is 'auto'
  let translationHistory = [];
  try {
    translationHistory = JSON.parse(localStorage.getItem('lingo_history')) || [];
  } catch (e) {
    console.error('Failed to parse translation history from localStorage:', e);
    translationHistory = [];
  }
  let speechRecognition = null;
  let isRecording = false;

  // Settings Panel Config
  let currentEngine = localStorage.getItem('lingo_engine') || 'google-free';
  let googleApiKey = localStorage.getItem('lingo_google_key') || '';
  let azureApiKey = localStorage.getItem('lingo_azure_key') || '';
  let azureRegion = localStorage.getItem('lingo_azure_region') || '';
  let selectedSourceVoice = localStorage.getItem('lingo_src_voice') || 'default';
  let selectedTargetVoice = localStorage.getItem('lingo_tgt_voice') || 'default';

  // Initialize Speech Synthesis Voices
  let voices = [];
  function loadVoices() {
    voices = window.speechSynthesis.getVoices();
    populateVoiceDropdowns();
  }
  loadVoices();
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  // --- 1. SETUP THEME ---
  const savedTheme = localStorage.getItem('lingo_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('lingo_theme', newTheme);
    updateThemeIcon(newTheme);
  });

  function updateThemeIcon(theme) {
    themeToggleBtn.innerHTML = theme === 'dark' 
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>` 
      : `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
  }

  // --- 2. SETTINGS DIALOG CONTROL ---
  function updateModalFieldsVisibility() {
    const engine = engineSelect.value;
    document.getElementById('google-key-group').classList.toggle('show', engine === 'google-cloud');
    document.getElementById('azure-fields-group').classList.toggle('show', engine === 'azure-translator');
  }

  engineSelect.addEventListener('change', updateModalFieldsVisibility);

  function populateVoiceDropdowns() {
    if (!voices || voices.length === 0) return;
    
    // Resolve language codes
    const srcCode = currentSourceLang === 'auto' ? (detectedLangCode || 'en') : currentSourceLang;
    const srcSpeechCode = LANGUAGES[srcCode]?.speechCode || srcCode;
    const tgtSpeechCode = LANGUAGES[currentTargetLang]?.speechCode || currentTargetLang;

    // Populate Source Voice Select
    sourceVoiceSelect.innerHTML = '<option value="default">Default Browser Voice</option>';
    // Populate Target Voice Select
    targetVoiceSelect.innerHTML = '<option value="default">Default Browser Voice</option>';

    voices.forEach(voice => {
      const voiceLangLower = voice.lang.toLowerCase();
      
      // Source languages voice matching
      if (voiceLangLower.includes(srcSpeechCode.toLowerCase()) || 
          voiceLangLower.startsWith(srcSpeechCode.split('-')[0].toLowerCase())) {
        const opt = document.createElement('option');
        opt.value = voice.name;
        opt.textContent = `${voice.name} (${voice.lang})`;
        if (voice.name === selectedSourceVoice) opt.selected = true;
        sourceVoiceSelect.appendChild(opt);
      }
      
      // Target languages voice matching
      if (voiceLangLower.includes(tgtSpeechCode.toLowerCase()) || 
          voiceLangLower.startsWith(tgtSpeechCode.split('-')[0].toLowerCase())) {
        const opt = document.createElement('option');
        opt.value = voice.name;
        opt.textContent = `${voice.name} (${voice.lang})`;
        if (voice.name === selectedTargetVoice) opt.selected = true;
        targetVoiceSelect.appendChild(opt);
      }
    });
  }

  // Open modal
  settingsBtn.addEventListener('click', () => {
    engineSelect.value = currentEngine;
    googleKeyInput.value = googleApiKey;
    azureKeyInput.value = azureApiKey;
    azureRegionInput.value = azureRegion;
    
    updateModalFieldsVisibility();
    populateVoiceDropdowns();
    
    modalBackdrop.classList.add('show');
  });

  const closeModal = () => modalBackdrop.classList.remove('show');
  closeSettingsBtn.addEventListener('click', closeModal);
  cancelSettingsBtn.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  saveSettingsBtn.addEventListener('click', () => {
    currentEngine = engineSelect.value;
    googleApiKey = googleKeyInput.value.trim();
    azureApiKey = azureKeyInput.value.trim();
    azureRegion = azureRegionInput.value.trim();
    selectedSourceVoice = sourceVoiceSelect.value;
    selectedTargetVoice = targetVoiceSelect.value;

    localStorage.setItem('lingo_engine', currentEngine);
    localStorage.setItem('lingo_google_key', googleApiKey);
    localStorage.setItem('lingo_azure_key', azureApiKey);
    localStorage.setItem('lingo_azure_region', azureRegion);
    localStorage.setItem('lingo_src_voice', selectedSourceVoice);
    localStorage.setItem('lingo_tgt_voice', selectedTargetVoice);

    closeModal();
    performTranslation();
  });

  // --- 3. INITIALIZE SEARCHABLE DROPDOWNS ---
  function initDropdown(dropdownEl, isSource) {
    const trigger = dropdownEl.querySelector('.dropdown-trigger');
    const searchInput = dropdownEl.querySelector('.dropdown-search input');
    const optionsContainer = dropdownEl.querySelector('.dropdown-options');

    function renderOptions(filter = '') {
      optionsContainer.innerHTML = '';
      
      Object.keys(LANGUAGES).forEach(code => {
        if (!isSource && code === 'auto') return;

        const lang = LANGUAGES[code];
        const matchFilter = lang.name.toLowerCase().includes(filter.toLowerCase()) || 
                            lang.nativeName.toLowerCase().includes(filter.toLowerCase()) ||
                            code.toLowerCase().includes(filter.toLowerCase());
        
        if (matchFilter) {
          const option = document.createElement('div');
          option.className = 'dropdown-option';
          if ((isSource && currentSourceLang === code) || (!isSource && currentTargetLang === code)) {
            option.classList.add('selected');
          }
          
          option.dataset.code = code;
          option.innerHTML = `
            <span>${lang.name}</span>
            <span class="native-name">${lang.nativeName}</span>
          `;
          
          option.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isSource) {
              currentSourceLang = code;
            } else {
              currentTargetLang = code;
            }
            updateDropdownTriggerText(dropdownEl, code);
            dropdownEl.classList.remove('active');
            searchInput.value = '';
            
            renderOptions();
            
            // Sync available local synthesis speech profiles in settings
            populateVoiceDropdowns();
            
            performTranslation();
          });
          
          optionsContainer.appendChild(option);
        }
      });

      if (optionsContainer.children.length === 0) {
        optionsContainer.innerHTML = `<div class="dropdown-option" style="cursor:default; pointer-events:none; opacity:0.6;">No matches found</div>`;
      }
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.custom-dropdown').forEach(d => {
        if (d !== dropdownEl) d.classList.remove('active');
      });
      dropdownEl.classList.toggle('active');
      if (dropdownEl.classList.contains('active')) {
        searchInput.focus();
      }
    });

    searchInput.addEventListener('input', (e) => {
      renderOptions(e.target.value);
    });

    dropdownEl.querySelector('.dropdown-menu').addEventListener('click', (e) => {
      e.stopPropagation();
    });

    renderOptions();
    updateDropdownTriggerText(dropdownEl, isSource ? currentSourceLang : currentTargetLang);
  }

  function updateDropdownTriggerText(dropdownEl, code) {
    const triggerText = dropdownEl.querySelector('.dropdown-trigger span');
    triggerText.textContent = LANGUAGES[code] ? LANGUAGES[code].name : code;
  }

  initDropdown(sourceDropdown, true);
  initDropdown(targetDropdown, false);

  window.addEventListener('click', () => {
    document.querySelectorAll('.custom-dropdown').forEach(d => d.classList.remove('active'));
  });

  // --- 4. TRANSLATION CORE LOGIC ---
  const debouncedTranslate = debounce(() => {
    performTranslation();
  }, 500);

  sourceText.addEventListener('input', () => {
    const len = sourceText.value.length;
    charCounter.textContent = `${len}/5000`;
    
    if (len === 0) {
      targetText.value = '';
      targetTransliteration.textContent = '';
      targetTransliteration.classList.remove('active');
      detectedLangCode = '';
      return;
    }
    
    debouncedTranslate();
  });

  async function performTranslation() {
    const text = sourceText.value.trim();
    if (!text) {
      targetText.value = '';
      targetTransliteration.textContent = '';
      targetTransliteration.classList.remove('active');
      return;
    }

    loadingOverlay.classList.add('active');

    try {
      let resultText = '';
      let detectedSrc = '';
      let translitText = '';

      if (currentEngine === 'google-cloud' && googleApiKey) {
        const res = await translateGoogleCloud(text, currentSourceLang, currentTargetLang, googleApiKey);
        resultText = res.translatedText;
        detectedSrc = res.detectedSourceLanguage || '';
      } else if (currentEngine === 'azure-translator' && azureApiKey) {
        const res = await translateAzure(text, currentSourceLang, currentTargetLang, azureApiKey, azureRegion);
        resultText = res.translatedText;
        detectedSrc = res.detectedSourceLanguage || '';
      } else if (currentEngine === 'mymemory') {
        const res = await translateMyMemory(text, currentSourceLang, currentTargetLang);
        resultText = res.translatedText;
        detectedSrc = res.detectedSourceLanguage || '';
      } else {
        // Default Google Free (handles romanization)
        const res = await translateGoogleFree(text, currentSourceLang, currentTargetLang);
        resultText = res.translatedText;
        detectedSrc = res.detectedSourceLanguage || '';
        translitText = res.transliteration || '';
      }

      targetText.value = resultText;
      
      // Update phonetic transliteration display
      if (translitText && translitText.toLowerCase().trim() !== resultText.toLowerCase().trim()) {
        targetTransliteration.textContent = translitText;
        targetTransliteration.classList.add('active');
      } else {
        targetTransliteration.textContent = '';
        targetTransliteration.classList.remove('active');
      }

      // Update Auto-detect display if source is auto
      if (currentSourceLang === 'auto' && detectedSrc) {
        detectedLangCode = detectedSrc;
        const detectedName = LANGUAGES[detectedLangCode] ? LANGUAGES[detectedLangCode].name : detectedLangCode;
        updateDropdownTriggerText(sourceDropdown, `auto`);
        sourceDropdown.querySelector('.dropdown-trigger span').innerHTML = `Auto (${detectedName})`;
        
        // Update browser voice selectors
        populateVoiceDropdowns();
      }

      saveToHistory(text, resultText, currentSourceLang === 'auto' ? (detectedLangCode || 'auto') : currentSourceLang, currentTargetLang);

    } catch (error) {
      console.error('Translation error:', error);
      targetText.value = `Error: ${error.message || 'Could not complete translation.'}`;
      targetTransliteration.textContent = '';
      targetTransliteration.classList.remove('active');
    } finally {
      loadingOverlay.classList.remove('active');
    }
  }

  // --- INDIVIDUAL TRANSLATION SERVICE API CALLS ---
  
  // 1. Google Translate Free (Web API with Transliteration)
  async function translateGoogleFree(text, sl, tl) {
    // dt=t: standard translations, dt=rm: phonetic letters (romanization)
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Google Free service unavailable');
    
    const result = await response.json();
    let translatedText = '';
    let translitText = '';
    
    if (result && result[0]) {
      // Join all translation segments
      translatedText = result[0].map(segment => segment[0]).filter(Boolean).join('');
      
      // Search for the transliteration segment (where index 0 is null/empty, and index 2 holds romanization)
      const translitSegment = result[0].find(segment => !segment[0] && segment[2]);
      if (translitSegment) {
        translitText = translitSegment[2];
      }
    }
    
    return {
      translatedText: translatedText || 'Translation empty.',
      detectedSourceLanguage: result[2] || '',
      transliteration: translitText
    };
  }

  // 2. MyMemory Translation API (Free Public API)
  async function translateMyMemory(text, sl, tl) {
    const fromLang = sl === 'auto' ? 'All' : sl;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${fromLang}|${tl}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('MyMemory service unavailable');
    
    const result = await response.json();
    if (result && result.responseData) {
      return {
        translatedText: result.responseData.translatedText || '',
        detectedSourceLanguage: result.responseData.detectedSourceLanguage || ''
      };
    }
    throw new Error('Invalid response from MyMemory API');
  }

  // 3. Google Cloud Translation API (v2 Enterprise)
  async function translateGoogleCloud(text, sl, tl, apiKey) {
    const url = `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: [text],
        target: tl,
        format: 'text',
        source: sl === 'auto' ? undefined : sl
      })
    });
    
    if (!response.ok) {
      const errRes = await response.json().catch(() => ({}));
      const msg = errRes.error?.message || 'Google Cloud Translation error';
      throw new Error(msg);
    }
    
    const result = await response.json();
    if (result && result.data && result.data.translations && result.data.translations[0]) {
      const trans = result.data.translations[0];
      return {
        translatedText: trans.translatedText,
        detectedSourceLanguage: trans.detectedSourceLanguage || ''
      };
    }
    throw new Error('Invalid Google Cloud response');
  }

  // 4. Microsoft Azure Translator API (v3 Enterprise)
  async function translateAzure(text, sl, tl, apiKey, region) {
    const fromParam = sl === 'auto' ? '' : `&from=${sl}`;
    const url = `https://api.cognitive.microsofttranslator.com/translate?api-version=3.0${fromParam}&to=${tl}`;
    
    const headers = {
      'Ocp-Apim-Subscription-Key': apiKey,
      'Content-Type': 'application/json'
    };
    if (region) {
      headers['Ocp-Apim-Subscription-Region'] = region;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify([{ Text: text }])
    });

    if (!response.ok) {
      const errRes = await response.json().catch(() => ({}));
      const msg = errRes.error?.message || 'Microsoft Azure Translation error';
      throw new Error(msg);
    }

    const result = await response.json();
    if (result && result[0] && result[0].translations && result[0].translations[0]) {
      const trans = result[0].translations[0];
      const detected = result[0].detectedLanguage?.language || '';
      return {
        translatedText: trans.text,
        detectedSourceLanguage: detected
      };
    }
    throw new Error('Invalid Microsoft Azure response');
  }

  // Debouncer helper
  function debounce(func, delay) {
    let timeout;
    return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), delay);
    };
  }

  // --- 5. SWAP LANGUAGES FEATURE ---
  swapBtn.addEventListener('click', () => {
    let newSource = currentTargetLang;
    let newTarget = currentSourceLang;

    if (newTarget === 'auto') {
      newTarget = detectedLangCode || 'en';
    }

    currentSourceLang = newSource;
    currentTargetLang = newTarget;

    const tempText = sourceText.value;
    sourceText.value = targetText.value;
    targetText.value = tempText;

    updateDropdownTriggerText(sourceDropdown, currentSourceLang);
    updateDropdownTriggerText(targetDropdown, currentTargetLang);

    initDropdown(sourceDropdown, true);
    initDropdown(targetDropdown, false);

    charCounter.textContent = `${sourceText.value.length}/5000`;

    // Re-sync browser voice dropdowns
    populateVoiceDropdowns();

    performTranslation();
  });

  // --- 6. TEXT-TO-SPEECH (TTS) ---
  function speakText(text, lang, isSourceVoice = false) {
    if (!text.trim()) return;
    
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voiceCode = LANGUAGES[lang] ? LANGUAGES[lang].speechCode : lang;
    utterance.lang = voiceCode;

    // Apply custom voice if selected in configurations
    const desiredVoiceName = isSourceVoice ? selectedSourceVoice : selectedTargetVoice;
    
    if (desiredVoiceName && desiredVoiceName !== 'default' && voices.length > 0) {
      const customVoice = voices.find(voice => voice.name === desiredVoiceName);
      if (customVoice) {
        utterance.voice = customVoice;
      }
    } else if (voices.length > 0 && voiceCode) {
      const matchedVoice = voices.find(voice => 
        voice.lang.toLowerCase() === voiceCode.toLowerCase() || 
        voice.lang.toLowerCase().startsWith(voiceCode.split('-')[0].toLowerCase())
      );
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    }

    window.speechSynthesis.speak(utterance);
  }

  readSourceBtn.addEventListener('click', () => {
    let lang = currentSourceLang;
    if (lang === 'auto') {
      lang = detectedLangCode || 'en';
    }
    speakText(sourceText.value, lang, true);
  });

  readTargetBtn.addEventListener('click', () => {
    speakText(targetText.value, currentTargetLang, false);
  });

  // --- 7. SPEECH-TO-TEXT (STT) VOICE INPUT ---
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    speechRecognition = new SpeechRecognition();
    speechRecognition.continuous = false;
    speechRecognition.interimResults = false;

    speechRecognition.onstart = () => {
      isRecording = true;
      micBtn.classList.add('recording');
    };

    speechRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      sourceText.value += (sourceText.value ? ' ' : '') + transcript;
      charCounter.textContent = `${sourceText.value.length}/5000`;
      performTranslation();
    };

    speechRecognition.onerror = (e) => {
      console.error('Speech recognition error:', e);
      isRecording = false;
      micBtn.classList.remove('recording');
    };

    speechRecognition.onend = () => {
      isRecording = false;
      micBtn.classList.remove('recording');
    };
  } else {
    micBtn.style.opacity = '0.4';
    micBtn.title = 'Speech recognition not supported in this browser';
    micBtn.style.cursor = 'not-allowed';
  }

  micBtn.addEventListener('click', () => {
    if (!speechRecognition) {
      alert('Speech Recognition is not supported in this browser. Please try Chrome, Edge, or Safari.');
      return;
    }

    if (isRecording) {
      speechRecognition.stop();
    } else {
      let speechLang = currentSourceLang;
      if (speechLang === 'auto') {
        speechLang = 'en-US';
      } else {
        speechLang = LANGUAGES[currentSourceLang]?.speechCode || 'en-US';
      }
      speechRecognition.lang = speechLang;
      speechRecognition.start();
    }
  });

  // --- 8. UTILITY ACTIONS (COPY, CLEAR) ---
  clearBtn.addEventListener('click', () => {
    sourceText.value = '';
    targetText.value = '';
    targetTransliteration.textContent = '';
    targetTransliteration.classList.remove('active');
    charCounter.textContent = '0/5000';
    detectedLangCode = '';
    if (currentSourceLang === 'auto') {
      updateDropdownTriggerText(sourceDropdown, 'auto');
    }
    window.speechSynthesis.cancel();
  });

  copyTargetBtn.addEventListener('click', () => {
    const text = targetText.value;
    if (!text) return;

    navigator.clipboard.writeText(text).then(() => {
      showTooltip(copyTargetBtn, 'Copied!');
    }).catch(err => {
      console.error('Failed to copy text: ', err);
    });
  });

  function showTooltip(buttonEl, message) {
    const tooltip = buttonEl.querySelector('.tooltip-feedback');
    tooltip.textContent = message;
    tooltip.classList.add('show');
    setTimeout(() => {
      tooltip.classList.remove('show');
    }, 2000);
  }

  // --- 9. TRANSLATION HISTORY & FAVORITES (LOCALSTORAGE) ---
  function saveToHistory(sourceVal, targetVal, sl, tl) {
    if (!sourceVal.trim() || !targetVal.trim()) return;
    
    const isDuplicate = translationHistory.some(item => 
      item.sourceText.toLowerCase().trim() === sourceVal.toLowerCase().trim() &&
      item.sl === sl &&
      item.tl === tl
    );

    if (isDuplicate) return;

    const historyItem = {
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      sourceText: sourceVal,
      translatedText: targetVal,
      sl: sl,
      tl: tl,
      isFavorite: false,
      timestamp: new Date().toISOString()
    };

    translationHistory.unshift(historyItem);
    
    if (translationHistory.length > 25) {
      translationHistory.pop();
    }

    localStorage.setItem('lingo_history', JSON.stringify(translationHistory));
    renderDashboard();
  }

  function renderDashboard() {
    historyListEl.innerHTML = '';
    favoritesListEl.innerHTML = '';

    const favorites = translationHistory.filter(item => item.isFavorite);
    const historyOnly = translationHistory.filter(item => !item.isFavorite);

    if (favorites.length === 0) {
      favoritesListEl.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <span>Saved translations will show up here</span>
        </div>
      `;
    } else {
      favorites.forEach(item => {
        favoritesListEl.appendChild(createDashboardItemNode(item));
      });
    }

    if (historyOnly.length === 0) {
      historyListEl.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>No recent translations found</span>
        </div>
      `;
    } else {
      historyOnly.forEach(item => {
        historyListEl.appendChild(createDashboardItemNode(item));
      });
    }
  }

  function createDashboardItemNode(item) {
    const itemNode = document.createElement('div');
    itemNode.className = 'dash-item';
    
    const slName = LANGUAGES[item.sl] ? LANGUAGES[item.sl].name : item.sl;
    const tlName = LANGUAGES[item.tl] ? LANGUAGES[item.tl].name : item.tl;
    
    itemNode.innerHTML = `
      <div class="dash-item-meta">
        <div class="dash-item-langs">
          <span>${slName}</span>
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          <span>${tlName}</span>
        </div>
        <div class="dash-item-actions" onclick="event.stopPropagation()">
          <button class="btn-small-icon fav-btn ${item.isFavorite ? 'fav-active' : ''}" title="${item.isFavorite ? 'Unsave' : 'Save'}">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="${item.isFavorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="btn-small-icon copy-btn" title="Copy translated text">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
          </button>
          <button class="btn-small-icon delete-btn" title="Delete record">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
      <div class="dash-item-text">${escapeHtml(item.sourceText)}</div>
      <div class="dash-item-translated">${escapeHtml(item.translatedText)}</div>
    `;

    const favBtn = itemNode.querySelector('.fav-btn');
    const copyBtn = itemNode.querySelector('.copy-btn');
    const deleteBtn = itemNode.querySelector('.delete-btn');

    favBtn.addEventListener('click', () => {
      item.isFavorite = !item.isFavorite;
      localStorage.setItem('lingo_history', JSON.stringify(translationHistory));
      renderDashboard();
    });

    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(item.translatedText).then(() => {
        copyBtn.style.color = '#10b981';
        setTimeout(() => { copyBtn.style.color = ''; }, 1500);
      });
    });

    deleteBtn.addEventListener('click', () => {
      translationHistory = translationHistory.filter(h => h.id !== item.id);
      localStorage.setItem('lingo_history', JSON.stringify(translationHistory));
      renderDashboard();
    });

    itemNode.addEventListener('click', () => {
      sourceText.value = item.sourceText;
      targetText.value = item.translatedText;
      charCounter.textContent = `${item.sourceText.length}/5000`;
      
      currentSourceLang = item.sl;
      currentTargetLang = item.tl;

      updateDropdownTriggerText(sourceDropdown, currentSourceLang);
      updateDropdownTriggerText(targetDropdown, currentTargetLang);
      
      initDropdown(sourceDropdown, true);
      initDropdown(targetDropdown, false);
      
      populateVoiceDropdowns();

      // Trigger translation to retrieve phonetics/transliteration if using Google Free
      performTranslation();
      
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    return itemNode;
  }

  clearHistoryBtn.addEventListener('click', () => {
    translationHistory = translationHistory.filter(item => item.isFavorite);
    localStorage.setItem('lingo_history', JSON.stringify(translationHistory));
    renderDashboard();
  });

  clearFavoritesBtn.addEventListener('click', () => {
    translationHistory = translationHistory.filter(item => !item.isFavorite);
    localStorage.setItem('lingo_history', JSON.stringify(translationHistory));
    renderDashboard();
  });

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
  }

  renderDashboard();
});
