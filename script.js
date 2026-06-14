const synth = window.speechSynthesis;

let list = [];
const favVoices = [
  'Microsoft Ryan Online (Natural) - English (United Kingdom)',
  'Microsoft Madhur Online (Natural) - Hindi (India)',
  'Microsoft Eric Online (Natural) - English (United States)',
  'Microsoft Roger Online (Natural) - English (United States)',
  'Microsoft BrianMultilingual Online (Natural) - English (United States)',
];

const getVoices = () => {
  const voices = synth.getVoices();
  const others = voices.filter((voice) => !favVoices.includes(voice.name));
  const favs = voices.filter((voice) => favVoices.includes(voice.name));
  list = [...favs, ...others];
  return list;
};

// UI Elements
const voiceSelect = document.getElementById('voice-select');
const rateInput = document.getElementById('rate-input');
const rateValue = document.getElementById('rate-value');
const pitchInput = document.getElementById('pitch-input');
const pitchValue = document.getElementById('pitch-value');
const textInput = document.getElementById('text-input');
const charCount = document.getElementById('char-count');
const clearBtn = document.getElementById('clear-btn');
const previewBtn = document.getElementById('preview-btn');
const downloadBtn = document.getElementById('download-btn');
const visualizer = document.getElementById('visualizer');
const toastContainer = document.getElementById('toast-container');

// Icons
const iconPlay = previewBtn.querySelector('.icon-play');
const iconStop = previewBtn.querySelector('.icon-stop');
const previewBtnText = previewBtn.querySelector('.btn-text');

let state = {
  text: textInput.value,
  status: 'ready', // 'ready' or 'in-progress'
  voice: '',
  rate: parseFloat(rateInput.value),
  pitch: parseFloat(pitchInput.value)
};

// Toast notification system
const showToast = (message, type = 'info') => {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = '';
  if (type === 'success') icon = '✓';
  if (type === 'error') icon = '✕';
  if (type === 'info') icon = 'ℹ';
  
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

// UI Updaters
const updateCharCount = () => {
  const count = textInput.value.length;
  charCount.textContent = `${count} character${count !== 1 ? 's' : ''}`;
};

const updateButtonStatus = (newStatus) => {
  state.status = newStatus;
  if (newStatus === 'in-progress') {
    previewBtn.className = 'btn btn-primary in-progress';
    previewBtnText.textContent = 'Stop Preview';
    iconPlay.style.display = 'none';
    iconStop.style.display = 'block';
    visualizer.classList.add('active');
  } else {
    previewBtn.className = 'btn btn-primary ready';
    previewBtnText.textContent = 'Play Preview';
    iconPlay.style.display = 'block';
    iconStop.style.display = 'none';
    visualizer.classList.remove('active');
  }
};

const populateVoices = () => {
  const voices = getVoices();
  if (voices.length === 0) {
    // Voices might be loading asynchronously
    setTimeout(populateVoices, 500);
    return;
  }
  
  voiceSelect.innerHTML = '';
  voices.forEach((voice) => {
    const option = document.createElement('option');
    option.value = voice.name;
    // Show local/remote info gracefully
    const typeStr = voice.localService ? '' : ' (Online)';
    option.textContent = `${voice.name}${typeStr}`;
    voiceSelect.appendChild(option);
  });
  
  if (!state.voice) {
     state.voice = voices[0].name;
  }
  
  if (voices.some(v => v.name === state.voice)) {
    voiceSelect.value = state.voice;
  } else {
    state.voice = voices[0].name;
    voiceSelect.value = state.voice;
  }
};

// Initialization
populateVoices();
updateCharCount();
if (speechSynthesis.onvoiceschanged !== undefined) {
  speechSynthesis.onvoiceschanged = populateVoices;
}

// Start backend ping
fetch('https://tex-k2g2.onrender.com/').catch(() => {});

// Event Listeners
voiceSelect.addEventListener('change', (e) => {
    state.voice = e.target.value;
});

rateInput.addEventListener('input', (e) => {
    state.rate = parseFloat(e.target.value);
    rateValue.textContent = `${state.rate.toFixed(1)}x`;
});

pitchInput.addEventListener('input', (e) => {
    state.pitch = parseFloat(e.target.value);
    pitchValue.textContent = state.pitch.toFixed(1);
});

textInput.addEventListener('input', (e) => {
    state.text = e.target.value;
    updateCharCount();
});

clearBtn.addEventListener('click', () => {
    textInput.value = '';
    state.text = '';
    updateCharCount();
    textInput.focus();
});

// Speech Logic
const speak = (text, voiceName, rate, pitch) => {
  return new Promise((resolve, reject) => {
    if (!text.trim()) {
        showToast('Please enter some text to speak', 'error');
        return resolve();
    }
      
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = list.find((v) => v.name === voiceName);
    if (voice) {
        utterance.voice = voice;
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    
    utterance.onend = () => resolve();
    utterance.onerror = (e) => {
        console.error('Speech synthesis error', e);
        resolve(); // resolve anyway to reset UI
    };
    
    synth.speak(utterance);
  });
};

previewBtn.addEventListener('click', async () => {
  if (state.status === 'in-progress') {
    synth.cancel();
    updateButtonStatus('ready');
  } else {
    if (!textInput.value.trim()) {
      showToast('Text is empty!', 'error');
      textInput.focus();
      return;
    }
    
    updateButtonStatus('in-progress');
    state.text = textInput.value;
    state.voice = voiceSelect.value;
    
    await speak(state.text, state.voice, state.rate, state.pitch);
    
    updateButtonStatus('ready');
  }
});

// Download Logic
downloadBtn.addEventListener('click', async () => {
  if (!textInput.value.trim()) {
      showToast('Enter text before downloading', 'error');
      textInput.focus();
      return;
  }

  try {
    const originalContent = downloadBtn.innerHTML;
    downloadBtn.innerHTML = `<span class="btn-text">Generating...</span>`;
    downloadBtn.disabled = true;
    
    const res = await fetch('https://tex-k2g2.onrender.com/audio', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: state.text || textInput.value,
        rate: `+${Math.round(state.rate * 100) - 100}%`,
      }),
    });

    if (!res.ok) throw new Error('Server returned ' + res.status);

    const data = await res.blob();
    const url = window.URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tts_audio.mp3';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Download complete!', 'success');
    
    downloadBtn.innerHTML = originalContent;
    downloadBtn.disabled = false;
  } catch (error) {
    console.error('Download failed:', error);
    showToast('Failed to download audio', 'error');
    
    // Reset button
    downloadBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
      <span class="btn-text">Download Failed</span>
    `;
    setTimeout(() => {
        downloadBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          <span class="btn-text">Download Audio</span>
        `;
        downloadBtn.disabled = false;
    }, 2000);
  }
});

// Prevent accidental navigation when speaking
window.addEventListener('beforeunload', () => {
  if (synth.speaking) {
    synth.cancel();
  }
});
