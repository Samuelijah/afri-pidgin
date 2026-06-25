const STORAGE_KEY = "African_Tori_history";

const micBtn = document.getElementById("micBtn");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const audioPlayer = document.getElementById("audioPlayer");
const chatBox = document.getElementById("chatBox");
const loader = document.getElementById("loader");

let audioContext, mediaStreamSource, processor;
let isRecording = false;
let recordedChunks = [];
let chatHistory = [];

// ── Status helper ──
function setStatus(text, mode) {
  statusText.textContent = text;
  statusDot.className = "status-dot" + (mode ? " " + mode : "");
}

// ── Timestamp ──
function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── base64 ──
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

// ── Load / save ──
function loadHistory() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      chatHistory = JSON.parse(saved);
      chatHistory.forEach(({ role, text, audioB64, time }) =>
        renderMessage(role, text, audioB64, time),
      );
    }
  } catch (e) {
    chatHistory = [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chatHistory));
  } catch (e) {
    chatHistory = chatHistory.slice(4);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chatHistory));
    } catch (_) {}
  }
}

// ── Render one bubble ──
function renderMessage(role, text, audioB64, time) {
  const wrapper = document.createElement("div");
  wrapper.className = "msg " + (role === "user" ? "user" : "assistant");

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = role === "user" ? "You yan" : "Afrika Tori";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  const footer = document.createElement("div");
  footer.className = "msg-footer";

  const ts = document.createElement("span");
  ts.className = "msg-time";
  ts.textContent = time || "";
  footer.appendChild(ts);

  // Hear button on assistant bubbles
  if (role === "assistant" && audioB64) {
    const btn = document.createElement("button");
    btn.className = "replay-btn";
    btn.innerHTML = playIcon() + "Hear";
    let miniPlayer = null;

    btn.addEventListener("click", () => {
      if (miniPlayer && !miniPlayer.paused) {
        miniPlayer.pause();
        miniPlayer.currentTime = 0;
        btn.innerHTML = playIcon() + "Hear";
        btn.classList.remove("speaking");
        return;
      }
      audioPlayer.pause();
      document.querySelectorAll(".replay-btn.speaking").forEach((b) => {
        b.innerHTML = playIcon() + "Hear";
        b.classList.remove("speaking");
      });
      document.querySelectorAll("audio.mini-player").forEach((a) => a.pause());

      if (!miniPlayer) {
        miniPlayer = new Audio(audioB64);
        miniPlayer.classList.add("mini-player");
        miniPlayer.onended = () => {
          btn.innerHTML = playIcon() + "Hear";
          btn.classList.remove("speaking");
        };
        miniPlayer.onerror = () => {
          btn.innerHTML = playIcon() + "Hear";
          btn.classList.remove("speaking");
          setStatus("Playback error", "");
        };
      }
      btn.innerHTML = stopIcon() + "Stop";
      btn.classList.add("speaking");
      miniPlayer.currentTime = 0;
      miniPlayer.play().catch(() => {
        btn.innerHTML = playIcon() + "Hear";
        btn.classList.remove("speaking");
      });
    });

    footer.appendChild(btn);
  }

  wrapper.appendChild(meta);
  wrapper.appendChild(bubble);
  wrapper.appendChild(footer);
  chatBox.appendChild(wrapper);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function appendMessage(role, text, audioB64) {
  const time = nowTime();
  chatHistory.push({ role, text, audioB64: audioB64 || null, time });
  saveHistory();
  renderMessage(role, text, audioB64, time);
}

function playIcon() {
  return `<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style="flex-shrink:0"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
}
function stopIcon() {
  return `<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style="flex-shrink:0"><rect x="6" y="6" width="12" height="12"/></svg>`;
}

// ── Mic ──
micBtn.onclick = async () => {
  if (isRecording) {
    isRecording = false;
    if (processor) processor.disconnect();
    if (mediaStreamSource) mediaStreamSource.disconnect();
    micBtn.classList.remove("recording");
    setStatus("Dey work...", "thinking");
    sendAudio(exportWAV(recordedChunks, audioContext.sampleRate));
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    mediaStreamSource = audioContext.createMediaStreamSource(stream);
    processor = audioContext.createScriptProcessor(4096, 1, 1);
    recordedChunks = [];
    processor.onaudioprocess = (e) => {
      if (!isRecording) return;
      recordedChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    };
    mediaStreamSource.connect(processor);
    processor.connect(audioContext.destination);
    isRecording = true;
    micBtn.classList.add("recording");
    setStatus("Dey record...", "listening");
  } catch (err) {
    console.error("Mic error:", err);
    alert("Abeg allow browser make e use your mic.");
  }
};

// ── Send ──
async function sendAudio(blob) {
  loader.style.display = "block";
  setStatus("Dey send...", "thinking");

  const formData = new FormData();
  formData.append("file", blob, "recording.wav");

  try {
    const response = await fetch(
      "https://sirlaw-dev-afrihealth.hf.space/voice",
      {
        method: "POST",
        body: formData,
      },
    );

    if (!response.ok) {
      let errBody = "";
      try {
        errBody = await response.text();
      } catch (_) {}
      console.error(`Server error ${response.status}:`, errBody);
      throw new Error(`Server ${response.status}: ${errBody.slice(0, 200)}`);
    }

    const inputText = response.headers.get("X-Input-Text");
    const responseText = response.headers.get("X-Response-Text");
    console.log("X-Input-Text:", inputText);
    console.log("X-Response-Text:", responseText);
    if (!inputText) console.warn("X-Input-Text header missing");
    if (!responseText) console.warn("X-Response-Text header missing");

    const audioBlob = await response.blob();
    console.log("Audio blob:", audioBlob.size, audioBlob.type);
    if (audioBlob.size === 0) throw new Error("Server returned empty audio");

    const audioB64 = await blobToBase64(audioBlob);

    if (inputText) appendMessage("user", decodeURIComponent(inputText), null);
    if (responseText)
      appendMessage("assistant", decodeURIComponent(responseText), audioB64);

    audioPlayer.src = audioB64;
    audioPlayer.load();
    audioPlayer.play().catch((e) => {
      console.warn("Autoplay blocked:", e);
      setStatus("Press play to hear", "");
    });

    setStatus("E don ready", "");
  } catch (err) {
    console.error("sendAudio failed:", err);
    setStatus("Error — abeg try again", "");
    appendMessage("assistant", `Error: ${err.message}. Abeg try again.`, null);
  } finally {
    loader.style.display = "none";
  }
}

// ── WAV ──
function exportWAV(chunks, sampleRate) {
  const length = chunks.reduce((s, c) => s + c.length, 0);
  const buffer = new Float32Array(length);
  let offset = 0;
  chunks.forEach((c) => {
    buffer.set(c, offset);
    offset += c.length;
  });
  const wav = new ArrayBuffer(44 + buffer.length * 2);
  const v = new DataView(wav);
  ws(v, 0, "RIFF");
  v.setUint32(4, 36 + buffer.length * 2, true);
  ws(v, 8, "WAVE");
  ws(v, 12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ws(v, 36, "data");
  v.setUint32(40, buffer.length * 2, true);
  for (let i = 0, o = 44; i < buffer.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, buffer[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([v], { type: "audio/wav" });
}
function ws(view, offset, str) {
  for (let i = 0; i < str.length; i++)
    view.setUint8(offset + i, str.charCodeAt(i));
}

// ── Clear ──
document.getElementById("clearBtn").addEventListener("click", () => {
  if (!confirm("You wan clear all chat history?")) return;
  document.querySelectorAll("audio.mini-player").forEach((a) => a.pause());
  audioPlayer.pause();
  chatHistory = [];
  localStorage.removeItem(STORAGE_KEY);
  chatBox.innerHTML = "";
  setStatus("Chat don clear", "");
  setTimeout(() => setStatus("E don ready", ""), 1500);
});

loadHistory();

// ════════════════════════════════════════════════
//  TEXT INPUT — typed messages
//  Sends to /chat endpoint (text-in / audio+text-out).
//  The /voice endpoint is untouched.
// ════════════════════════════════════════════════
const msgInput = document.getElementById("msgInput");
const sendBtn = document.getElementById("sendBtn");

// Enable send button only when there's text
msgInput.addEventListener("input", () => {
  // Auto-resize textarea up to max-height (handled by CSS max-height + overflow)
  msgInput.style.height = "auto";
  msgInput.style.height = Math.min(msgInput.scrollHeight, 120) + "px";

  sendBtn.disabled = msgInput.value.trim().length === 0;
});

// Send on Enter (Shift+Enter = newline)
msgInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (!sendBtn.disabled) sendBtn.click();
  }
});

sendBtn.addEventListener("click", () => {
  const text = msgInput.value.trim();
  if (!text) return;

  msgInput.value = "";
  msgInput.style.height = "auto";
  sendBtn.disabled = true;

  sendText(text);
});

async function sendText(userText) {
  loader.style.display = "block";
  setStatus("Dey think...", "thinking");

  // Show user message immediately
  appendMessage("user", userText, null);

  const formData = new FormData();
  formData.append("text", userText);

  try {
    // ── Point this to your text endpoint ──
    // If your HuggingFace backend has a /chat route that accepts
    // a "text" field and returns the same headers + audio as /voice,
    // change the URL below to: https://sirlaw-dev-afrihealth.hf.space/chat
    const response = await fetch(
      "https://sirlaw-dev-afrihealth.hf.space/chat",
      {
        method: "POST",
        body: formData,
      },
    );

    if (!response.ok) {
      let errBody = "";
      try {
        errBody = await response.text();
      } catch (_) {}
      console.error(`Text endpoint error ${response.status}:`, errBody);
      throw new Error(`Server ${response.status}: ${errBody.slice(0, 200)}`);
    }

    const responseText = response.headers.get("X-Response-Text");
    console.log("X-Response-Text:", responseText);
    if (!responseText) console.warn("X-Response-Text header missing");

    const audioBlob = await response.blob();
    console.log("Audio blob:", audioBlob.size, audioBlob.type);
    if (audioBlob.size === 0) throw new Error("Server returned empty audio");

    const audioB64 = await blobToBase64(audioBlob);

    if (responseText) {
      appendMessage("assistant", decodeURIComponent(responseText), audioB64);
    }

    audioPlayer.src = audioB64;
    audioPlayer.load();
    audioPlayer.play().catch((e) => {
      console.warn("Autoplay blocked:", e);
      setStatus("Press play to hear", "");
    });

    setStatus("E don ready", "");
  } catch (err) {
    console.error("sendText failed:", err);
    setStatus("Error — abeg try again", "");
    appendMessage("assistant", `Error: ${err.message}. Abeg try again.`, null);
  } finally {
    loader.style.display = "none";
  }
}

// ── Theme toggle (light / dark) ──
const themeBtn = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");
const appEl = document.getElementById("app");

function applyTheme(theme) {
  const dark = theme === "dark";
  appEl.setAttribute("data-theme", theme);
  document.body.setAttribute("data-theme", theme);
  themeIcon.setAttribute("name", dark ? "sunny-outline" : "moon-outline");
  themeBtn.setAttribute(
    "aria-label",
    dark ? "Switch to light mode" : "Switch to dark mode",
  );
  themeBtn.setAttribute(
    "title",
    dark ? "Switch to light mode" : "Switch to dark mode",
  );
}

// Restore saved preference
const savedTheme = localStorage.getItem("africhat_theme") || "light";
applyTheme(savedTheme);

themeBtn.addEventListener("click", () => {
  const isDark = appEl.getAttribute("data-theme") === "dark";
  const next = isDark ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem("africhat_theme", next);
});
