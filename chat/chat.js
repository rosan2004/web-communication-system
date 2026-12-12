const socket = io(CHAT_CONFIG.BACKEND_URL);

const nameScreen = document.getElementById("nameScreen");
const chatScreen = document.getElementById("chatScreen");

const visitorNameInput = document.getElementById("visitorName");
const startBtn = document.getElementById("startBtn");

const input = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");
const messages = document.getElementById("chat-messages");
const typingEl = document.getElementById("chat-typing");
const statusEl = document.getElementById("chat-status");

const fileBtn = document.getElementById("file-btn");
const fileInput = document.getElementById("file-input");

const logoutBtn = document.getElementById("logoutBtn");
const clearChatBtn = document.getElementById("clearChatBtn");

const audioCallBtn = document.getElementById("audio-call-btn");
const videoCallBtn = document.getElementById("video-call-btn");

const endCallBtn = document.getElementById("end-call-btn");
const muteBtn = document.getElementById("mute-btn");
const camBtn = document.getElementById("cam-btn");
const switchCamBtn = document.getElementById("switch-cam-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");

const callArea = document.getElementById("call-area");
const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const callStatusEl = document.getElementById("callStatus");

/* ===============================
   Visitor info
=============================== */
let VISITOR_NAME = localStorage.getItem("rosan_visitor_name") || "";
let VISITOR_ID = localStorage.getItem("rosan_visitor_id") || "";

if (!VISITOR_ID) {
  VISITOR_ID = "v_" + Math.random().toString(36).slice(2, 10) + Date.now();
  localStorage.setItem("rosan_visitor_id", VISITOR_ID);
}

/**
 * Check whether a visitor name meets the chat interface requirements.
 * @param {string} name
 * @returns {boolean}
 */
function validName(name) {
  const cleaned = name.trim();
  if (cleaned.length < 3) return false;
  return /^[A-Za-z ]+$/.test(cleaned);
}

/**
 * Switch from the name entry screen to the active chat screen.
 * @returns {void}
 */
function showChatUI() {
  nameScreen.style.display = "none";
  chatScreen.style.display = "flex";
}

/* ===============================
   Time helper
=============================== */
/**
 * Format a timestamp for display in a message bubble.
 * @param {number} ts
 * @returns {string}
 */
function formatTime(ts = Date.now()) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

/* ===============================
   File detection helper
=============================== */
/**
 * Determine whether a message represents an uploaded file.
 * @param {string} text
 * @returns {boolean}
 */
function isFileMessage(text) {
  return text.includes("📎 File:") && text.includes("/uploads/");
}

/**
 * Extract a file name and download URL from a file message.
 * @param {string} text
 * @returns {{fileName: string, fileUrl: string}}
 */
function extractFile(text) {
  const lines = text.split("\n").map(x => x.trim()).filter(Boolean);

  let fileName = "file";
  let fileUrl = "";

  for (const line of lines) {
    if (line.startsWith("📎 File:")) fileName = line.replace("📎 File:", "").trim();
    if (line.startsWith("/uploads/") || line.includes("/uploads/")) fileUrl = line.trim();
  }

  return { fileName, fileUrl };
}

/* ===============================
   ✅ WhatsApp style message bubble + time
   side: "me" | "admin"
=============================== */
/**
 * Render a text or file message in the visitor chat.
 * @param {"me"|"admin"} side
 * @param {string} text
 * @param {number} ts
 * @returns {void}
 */
function addMsg(side, text, ts = Date.now()) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + (side === "me" ? "me" : "admin");

  const content = document.createElement("div");
  content.style.whiteSpace = "pre-wrap";

  if (isFileMessage(text)) {
    const { fileName, fileUrl } = extractFile(text);

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; gap:10px; align-items:center;">
        <div style="display:flex; flex-direction:column; gap:4px;">
          <b>📎 ${fileName}</b>
          <span style="font-size:11px; opacity:0.75;">${fileUrl}</span>
        </div>

        <a href="${fileUrl}" target="_blank"
           style="text-decoration:none; padding:8px 12px; border-radius:999px;
                  background:#25d366; color:#0b141a; font-weight:bold; font-size:13px;">
          Download
        </a>
      </div>
    `;
  } else {
    content.innerText = text;
  }

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.style.alignSelf = "flex-end";
  meta.innerText = formatTime(ts);

  bubble.appendChild(content);
  bubble.appendChild(meta);

  messages.appendChild(bubble);
  messages.scrollTop = messages.scrollHeight;
}

/* ===============================
   Send text message
=============================== */
/**
 * Send the current text input as a visitor message.
 * @returns {void}
 */
function sendMessage() {
  if (!VISITOR_NAME) {
    alert("Enter name first!");
    return;
  }

  const msg = input.value.trim();
  if (!msg) return;

  socket.emit("visitor-message", {
    visitorId: VISITOR_ID,
    name: VISITOR_NAME,
    msg
  });

  addMsg("me", msg, Date.now());
  input.value = "";
}

/* ===============================
   Load history
=============================== */
/**
 * Load and render persisted messages for the current visitor.
 * @returns {Promise<void>}
 */
async function loadHistory() {
  try {
    const res = await fetch(`/history/${VISITOR_ID}`);
    const data = await res.json();

    messages.innerHTML = "";

    if (!Array.isArray(data)) return;

    data.forEach((m) => {
      const side = m.from === "visitor" ? "me" : "admin";
      addMsg(side, m.text, m.createdAt || Date.now());
    });

  } catch (e) {
    console.log("❌ History load failed");
  }
}

/* ✅ auto open chat if name already saved */
if (VISITOR_NAME) {
  showChatUI();
  socket.emit("visitor-register", { visitorId: VISITOR_ID, name: VISITOR_NAME });
  loadHistory();
}

/* ✅ Start Chat */
startBtn.onclick = () => {
  const name = visitorNameInput.value.trim();

  if (!validName(name)) {
    alert("Enter a valid name (only letters, min 3 characters).");
    return;
  }

  VISITOR_NAME = name;
  localStorage.setItem("rosan_visitor_name", name);

  showChatUI();
  socket.emit("visitor-register", { visitorId: VISITOR_ID, name: VISITOR_NAME });
  loadHistory();
};

/* ✅ Change name */
logoutBtn.onclick = () => {
  localStorage.removeItem("rosan_visitor_name");
  VISITOR_NAME = "";
  chatScreen.style.display = "none";
  nameScreen.style.display = "block";
};

/* ✅ Clear chat */
if (clearChatBtn) {
  clearChatBtn.onclick = async () => {
    const ok = confirm("Clear all your chat history? This cannot be undone.");
    if (!ok) return;

    try {
      await fetch(`/history/${VISITOR_ID}`, { method: "DELETE" });
      messages.innerHTML = "";
      alert("Chat cleared ✅");
    } catch {
      alert("Failed to clear chat ❌");
    }
  };
}

/* ✅ send msg */
sendBtn.onclick = sendMessage;

input.addEventListener("keypress", (e) => {
  socket.emit("typing");
  if (e.key === "Enter") sendMessage();
});

/* ✅ receive admin reply */
socket.on("admin-msg", ({ visitorId, msg, messageId }) => {
  if (visitorId !== VISITOR_ID) return;

  addMsg("admin", msg, Date.now());

  // ✅ Delivered + seen
  if (messageId) {
    socket.emit("message-delivered", { messageId });

    setTimeout(() => {
      socket.emit("message-seen", { messageId });
    }, 800);
  }
});

/* ✅ receive admin file (ONLY ONCE) */
socket.on("admin-file", ({ visitorId, fileName, fileUrl }) => {
  if (visitorId !== VISITOR_ID) return;
  addMsg("admin", `📎 File: ${fileName}\n${fileUrl}`, Date.now());
});

/* ✅ typing indicator */
socket.on("admin-typing", () => {
  typingEl.style.display = "block";
  setTimeout(() => (typingEl.style.display = "none"), 2000);
});

/* ✅ status */
socket.on("connect", () => {
  statusEl.innerText = "🟢 Online";
});

socket.on("disconnect", () => {
  statusEl.innerText = "⚫ Offline";
});

/* ✅ File upload (to Telegram) */
fileBtn.onclick = () => fileInput.click();

fileInput.onchange = async () => {
  if (!VISITOR_NAME) {
    alert("Enter name first!");
    return;
  }

  const file = fileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("visitorId", VISITOR_ID);
  formData.append("name", VISITOR_NAME);

  try {
    await fetch("/upload", { method: "POST", body: formData });
    addMsg("me", `📎 Sent: ${file.name}`, Date.now());
  } catch {
    addMsg("me", "❌ Upload failed", Date.now());
  }

  fileInput.value = "";
};

/* ===============================
   ✅ PRIVATE CALL + TIMER + FULLSCREEN
=============================== */
let pc = null;
let localStream = null;
let pendingVideoMode = false;

let isMuted = false;
let isCamOff = false;
let currentFacingMode = "user";

let callTimerInterval = null;
let callStartTime = null;

const rtcConfig = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

/**
 * Show or hide the WebRTC call interface.
 * @param {boolean} show
 * @returns {void}
 */
function showCallUI(show) {
  callArea.style.display = show ? "grid" : "none";
}

/**
 * Display a call status message.
 * @param {string} text
 * @returns {void}
 */
function setCallStatus(text) {
  callStatusEl.style.display = "block";
  callStatusEl.innerText = text;
}

/**
 * Hide and clear the call status message.
 * @returns {void}
 */
function clearCallStatus() {
  callStatusEl.style.display = "none";
  callStatusEl.innerText = "";
}

/**
 * Start and periodically update the active call timer.
 * @returns {void}
 */
function startCallTimer() {
  callStartTime = Date.now();

  if (callTimerInterval) clearInterval(callTimerInterval);

  callTimerInterval = setInterval(() => {
    const sec = Math.floor((Date.now() - callStartTime) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    callStatusEl.style.display = "block";
    callStatusEl.innerText = `✅ In call  ${mm}:${ss}`;
  }, 1000);
}

/**
 * Stop and reset the active call timer.
 * @returns {void}
 */
function stopCallTimer() {
  if (callTimerInterval) clearInterval(callTimerInterval);
  callTimerInterval = null;
  callStartTime = null;
}

/**
 * Request an audio or video call from the visitor.
 * @param {boolean} isVideo
 * @returns {void}
 */
function requestCall(isVideo) {
  if (!VISITOR_NAME) {
    alert("Enter name first!");
    return;
  }

  pendingVideoMode = isVideo;

  socket.emit("call-request", {
    visitorId: VISITOR_ID,
    name: VISITOR_NAME,
    type: isVideo ? "video" : "audio"
  });

  setCallStatus("📞 Ringing...");
}

audioCallBtn.onclick = () => requestCall(false);
videoCallBtn.onclick = () => requestCall(true);

/**
 * Acquire local media and create the visitor WebRTC peer connection.
 * @param {boolean} isVideo
 * @returns {Promise<void>}
 */
async function startWebRTC(isVideo) {
  localStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: isVideo ? { facingMode: currentFacingMode } : false
  });

  localVideo.srcObject = localStream;

  pc = new RTCPeerConnection(rtcConfig);

  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

  pc.ontrack = (event) => {
    remoteVideo.srcObject = event.streams[0];
    remoteVideo.muted = false;
    remoteVideo.play().catch(() => {});
  };

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("webrtc-ice-candidate", {
        visitorId: VISITOR_ID,
        candidate: event.candidate
      });
    }
  };

  showCallUI(true);

  isMuted = false;
  isCamOff = false;

  muteBtn.innerText = "🎤";
  camBtn.innerText = "📷";
  switchCamBtn.innerText = "🔄";
  fullscreenBtn.innerText = "⛶";
  endCallBtn.innerText = "📴";

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  socket.emit("webrtc-offer", { visitorId: VISITOR_ID, offer });
}

/**
 * Close the active WebRTC call and release browser media tracks.
 * @returns {void}
 */
function stopCall() {
  socket.emit("end-call", { visitorId: VISITOR_ID });

  stopCallTimer();

  if (pc) pc.close();
  pc = null;

  if (localStream) {
    localStream.getTracks().forEach(t => t.stop());
    localStream = null;
  }

  localVideo.srcObject = null;
  remoteVideo.srcObject = null;

  showCallUI(false);
  clearCallStatus();
}

endCallBtn.onclick = stopCall;

socket.on("call-status", async ({ status }) => {
  if (status === "ringing") setCallStatus("📞 Ringing...");
  if (status === "accepted") {
    setCallStatus("✅ Accepted ✅ Connecting...");
    try {
      await startWebRTC(pendingVideoMode);
    } catch (e) {
      alert("Call failed: " + e.message);
      stopCall();
    }
  }
  if (status === "rejected") {
    setCallStatus("❌ Rejected");
    setTimeout(() => clearCallStatus(), 1500);
    stopCall();
  }
});

socket.on("webrtc-answer", async ({ answer }) => {
  if (!pc) return;
  await pc.setRemoteDescription(new RTCSessionDescription(answer));
  startCallTimer();
});

socket.on("webrtc-ice-candidate", async ({ candidate }) => {
  try {
    if (pc && candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
  } catch (err) {
    console.error("ICE error:", err);
  }
});

socket.on("call-ended", () => {
  stopCall();
});

/* ✅ Mute */
muteBtn.onclick = () => {
  if (!localStream) return;
  const audioTracks = localStream.getAudioTracks();
  if (!audioTracks.length) return;

  isMuted = !isMuted;
  audioTracks.forEach(t => (t.enabled = !isMuted));

  muteBtn.innerText = isMuted ? "🔇" : "🎤";
};

/* ✅ Camera On/Off */
camBtn.onclick = () => {
  if (!localStream) return;
  const videoTracks = localStream.getVideoTracks();
  if (!videoTracks.length) return;

  isCamOff = !isCamOff;
  videoTracks.forEach(t => (t.enabled = !isCamOff));

  camBtn.innerText = isCamOff ? "🚫" : "📷";
};

/* ✅ Switch Camera */
switchCamBtn.onclick = async () => {
  if (!pc || !localStream) return;

  const oldVideoTracks = localStream.getVideoTracks();
  if (!oldVideoTracks.length) {
    alert("Start a video call first!");
    return;
  }

  try {
    currentFacingMode = currentFacingMode === "user" ? "environment" : "user";

    let newStream = null;

    // ✅ Try facingMode switching first
    try {
      newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: currentFacingMode } },
        audio: false
      });
    } catch (e1) {
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: currentFacingMode },
          audio: false
        });
      } catch (e2) {
        newStream = null;
      }
    }

    // ✅ If facingMode failed → fallback to enumerateDevices
    if (!newStream) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter(d => d.kind === "videoinput");

      if (cams.length < 2) {
        alert("Only 1 camera available on this device ❌");
        return;
      }

      const currentLabel = oldVideoTracks[0].label || "";
      let nextCam = cams.find(c => !currentLabel.includes(c.label));

      if (!nextCam) nextCam = cams[0];

      newStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: nextCam.deviceId } },
        audio: false
      });
    }

    const newVideoTrack = newStream.getVideoTracks()[0];

    // ✅ Replace WebRTC outgoing track
    const sender = pc.getSenders().find(s => s.track && s.track.kind === "video");
    if (sender) {
      await sender.replaceTrack(newVideoTrack);
    }

    // ✅ Stop old track
    oldVideoTracks.forEach(t => t.stop());

    // ✅ Update local stream
    localStream.removeTrack(oldVideoTracks[0]);
    localStream.addTrack(newVideoTrack);

    localVideo.srcObject = localStream;
    localVideo.play().catch(()=>{});

  } catch (e) {
    alert("Camera switch not supported on this device/browser ❌");
    console.log("Switch camera failed:", e);
  }
};


/* ✅ Fullscreen */
fullscreenBtn.onclick = async () => {
  try {
    const stage = document.querySelector(".call-stage");
    if (!stage) return;

    if (!document.fullscreenElement) {
      await stage.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    alert("Fullscreen not supported in this browser.");
  }
};
