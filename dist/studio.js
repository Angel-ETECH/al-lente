"use strict";

const ui = Object.fromEntries([...document.querySelectorAll("[id]")].map(el => [el.id, el]));
const ctx = ui.frame.getContext("2d");
const example = new Image();
const optionButtons = [...document.querySelectorAll("[data-background]")];
let stream, microphone, recorder, videoTrack, customImage, customUrl;
let takeNumber = 0;
let background = "none";
let countdown = false;
let recordingStart = 0;
let playing = false;
let offset = 0;
let previousFrame = 0;
let activeRecording = false;
let openingDevice = false;
let takeNotice = '';
const scriptKey = "encuadre-script";
try { ui.script.value = localStorage.getItem(scriptKey) ?? ui.script.value; } catch {}

function status(message, error = false, external = false) {
  ui.external.hidden = !external;
  ui.feedback.textContent = message;
  ui.feedback.classList.toggle("error", error);
}

function updateControls() {
  ui.camera.disabled = openingDevice || countdown || activeRecording;
  ui.record.disabled = openingDevice;
  const lockComposition = countdown || activeRecording;
  optionButtons.forEach(button => { button.disabled = lockComposition; });
  ui.mirror.disabled = lockComposition;
  ui.cameraVideo.hidden = !stream || background !== "none";
  ui.cameraVideo.classList.toggle("mirrored", ui.mirror.checked);
  ui.record.classList.toggle("active", countdown || activeRecording);
  ui.recordLabel.textContent = countdown ? "Cancelar" : activeRecording ? "Detener" : "Grabar";
  ui.cameraLabel.textContent = stream ? "Apagar cámara" : "Activar cámara";
  ui.cameraState.textContent = activeRecording ? "GRABANDO" : stream ? "CÁMARA ACTIVA" : "CÁMARA APAGADA";
  ui.cameraState.classList.toggle("live", Boolean(stream));
  ui.cameraState.classList.toggle("recording", activeRecording);
  ui.stageLabel.textContent = stream ? "VISTA EN DIRECTO" : "ESCENA DE MUESTRA";
}

function updateScript() {
  const value = ui.script.value.trim();
  const wordCount = value ? value.split(/\s+/u).length : 0;
  ui.words.value = wordCount === 1 ? "1 palabra" : wordCount + " palabras";
  const content = document.createDocumentFragment();
  value.split(/(\n[ \t]*\n+)/u).forEach(block => {
    const pair = block.split("\n");
    if (pair.length === 2 && pair.every(line => line.trim())) {
      const pronunciation = document.createElement("span");
      pronunciation.className = "pronunciation";
      pronunciation.textContent = pair[1];
      content.append(pair[0] + "\n", pronunciation);
    } else {
      content.append(block);
    }
  });
  ui.lines.replaceChildren(content);
  ui.reading.hidden = !value || !ui.overlay.checked;
  ui.play.disabled = !value;
  if (!value) setPlaying(false);
  resetPrompt();
}

function setPlaying(next) {
  playing = next && Boolean(ui.script.value.trim());
  ui.play.classList.toggle("playing", playing);
  ui.playLabel.textContent = playing ? "Pausar guion" : "Leer guion";
}

function resetPrompt() {
  offset = 0;
  ui.lines.style.transform = "";
}

function lengthToScroll() {
  const style = getComputedStyle(ui.lines);
  return Math.max(0, ui.lines.offsetHeight - parseFloat(style.paddingBottom) - parseFloat(style.lineHeight));
}

function drawCover(image, x, y, width, height, mirror = false) {
  const sourceWidth = image.videoWidth || image.naturalWidth;
  const sourceHeight = image.videoHeight || image.naturalHeight;
  if (!sourceWidth || !sourceHeight) return;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  ctx.save();
  ctx.translate(x + (mirror ? width : 0), y);
  if (mirror) ctx.scale(-1, 1);
  ctx.drawImage(image, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2,
    cropWidth, cropHeight, 0, 0, width, height);
  ctx.restore();
}

function drawScene() {
  const { width, height } = ui.frame;
  const cameraReady = stream && ui.cameraVideo.readyState >= 2;
  const image = background === "custom" ? customImage : example;
  if (background === "dusk" || (!cameraReady && !image?.naturalWidth)) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#142f2a");
    gradient.addColorStop(.48, "#3b4d43");
    gradient.addColorStop(1, "#9f603a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  } else if (background !== "none" || !cameraReady) {
    ctx.fillStyle = "#18312a";
    ctx.fillRect(0, 0, width, height);
    if (image?.naturalWidth) drawCover(image, 0, 0, width, height);
  }
  if (!cameraReady) return;
  if (background === "none") {
    drawCover(ui.cameraVideo, 0, 0, width, height, ui.mirror.checked);
    return;
  }
  const inset = { x: width - 392, y: height - 244, w: 350, h: 197 };
  ctx.fillStyle = "#101916";
  ctx.fillRect(inset.x - 4, inset.y - 4, inset.w + 8, inset.h + 8);
  drawCover(ui.cameraVideo, inset.x, inset.y, inset.w, inset.h, ui.mirror.checked);
}

function animate(now) {
  const elapsed = previousFrame ? Math.min(now - previousFrame, 50) : 0;
  previousFrame = now;
  if (playing && !ui.reading.hidden) {
    const limit = lengthToScroll();
    offset = Math.min(limit, offset + elapsed * Number(ui.speed.value) * .031);
    ui.lines.style.transform = "translateY(" + -offset + "px)";
    if (offset >= limit) setPlaying(false);
  }
  if (activeRecording) {
    const seconds = Math.floor((now - recordingStart) / 1000);
    ui.timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
  }
  if (!stream || background !== "none" || (activeRecording && ui.mirror.checked)) drawScene();
  requestAnimationFrame(animate);
}

function mediaAvailable(kind) {
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    status("Abre Al Lente en Chrome o Edge para usar la " + kind + ".", true, true);
    return false;
  }
  if (policy?.allowsFeature(kind === "cámara" ? "camera" : "microphone") === false) {
    status("Esta vista bloquea el acceso a tu " + (kind === "cámara" ? "cámara" : "entrada de audio") + ". Abre el sitio en una pestaña del navegador.", true, true);
    return false;
  }
  return true;
}

function deviceError(error, kind) {
  const camera = kind === "cámara";
  const label = camera ? "la cámara" : "el micrófono";
  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    status("Permite el acceso " + (camera ? "a la cámara" : "al micrófono") + " en los permisos del sitio y vuelve a intentarlo.", true, window.self !== window.top);
  } else if (error.name === "NotFoundError") {
    status("No se detectó " + (camera ? "una cámara" : "un micrófono") + ". Conéctalo o habilítalo en Windows.", true);
  } else if (error.name === "NotReadableError") {
    status("No se pudo iniciar " + label + ". Cierra otras apps que puedan estar usándolo y revisa los permisos de Windows.", true);
  } else {
    status("No se pudo iniciar " + label + ". Comprueba que esté disponible y vuelve a intentarlo.", true);
  }
}

async function startCamera() {
  if (stream) return true;
  if (!mediaAvailable("cámara")) return false;
  openingDevice = true;
  updateControls();
  status("Esperando permiso para usar la cámara…", false, window.self !== window.top);
  try {
    const camera = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }
    });
    stream = camera;
    const track = camera.getVideoTracks()[0];
    ui.cameraVideo.srcObject = camera;
    updateControls();
    track.addEventListener("ended", () => {
      if (stream !== camera) return;
      const message = "La cámara se desconectó. Vuelve a activarla.";
      if (activeRecording) takeNotice = message;
      stopCamera();
      status(message, true);
    }, { once: true });
    await ui.cameraVideo.play();
    if (stream !== camera || track.readyState !== "live") throw new DOMException("", "NotReadableError");
    status("Cámara activa. Pulsa Grabar para habilitar el micrófono.");
    return true;
  } catch (error) {
    stopCamera();
    deviceError(error, "cámara");
    return false;
  } finally {
    openingDevice = false;
    updateControls();
  }
}

async function startMicrophone() {
  if (!mediaAvailable("micrófono")) return false;
  openingDevice = true;
  updateControls();
  status("Esperando permiso para usar el micrófono…", false, window.self !== window.top);
  try {
    const input = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!stream) {
      input.getTracks().forEach(track => track.stop());
      return false;
    }
    microphone = input;
    const track = input.getAudioTracks()[0];
    if (track.readyState !== "live") throw new DOMException("", "NotReadableError");
    track.addEventListener("ended", () => {
      if (microphone !== input) return;
      const message = "El micrófono se desconectó. Revisa la conexión y vuelve a grabar.";
      if (activeRecording) {
        takeNotice = message;
        if (recorder.state === "recording") recorder.stop();
      } else {
        cancelCountdown();
      }
      status(message, true);
    }, { once: true });
    return true;
  } catch (error) {
    releaseMicrophone();
    deviceError(error, "micrófono");
    return false;
  } finally {
    openingDevice = false;
    updateControls();
  }
}

function releaseMicrophone() {
  microphone?.getTracks().forEach(track => track.stop());
  microphone = null;
}

function cancelCountdown() {
  countdown = false;
  ui.count.hidden = true;
  releaseMicrophone();
  updateControls();
}

function stopCamera() {
  if (recorder?.state === "recording") recorder.stop();
  cancelCountdown();
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  ui.cameraVideo.srcObject = null;
  updateControls();
}

function finishRecording(chunks, mimeType, failed) {
  activeRecording = false;
  releaseMicrophone();
  recorder = null;
  videoTrack?.stop();
  videoTrack = null;
  setPlaying(false);
  updateControls();
  if (failed) return;
  const video = new Blob(chunks, { type: mimeType });
  if (!video.size) {
    status("La toma quedó vacía. Intenta grabar de nuevo durante unos segundos.", true);
    return;
  }
  const downloadUrl = URL.createObjectURL(video);
  const name = "Toma " + ++takeNumber;
  const filename = "al-lente-toma-" + takeNumber + (mimeType.includes("mp4") ? ".mp4" : ".webm");
  ui.download.href = downloadUrl;
  ui.download.download = filename;
  const item = document.createElement("li");
  const details = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = name;
  const info = document.createElement("small");
  info.textContent = ui.timer.textContent + " · " + (video.size / 1024 / 1024).toFixed(1) + " MB";
  details.append(title, info);
  const preview = document.createElement("button");
  preview.type = "button";
  preview.textContent = "Ver";
  preview.setAttribute("aria-label", "Ver " + name);
  preview.addEventListener("click", () => {
    ui.takeTitle.textContent = name;
    ui.takeVideo.src = downloadUrl;
    ui.takeDialog.showModal();
  });
  const save = document.createElement("a");
  save.href = downloadUrl;
  save.download = filename;
  save.textContent = "Descargar";
  save.setAttribute("aria-label", "Descargar " + name);
  item.append(details, preview, save);
  ui.takeList.prepend(item);
  ui.takeEmpty.hidden = true;
  ui.takeCount.textContent = takeNumber;
  ui.takeCount.hidden = false;
  ui.download.hidden = false;
  status(takeNotice ? takeNotice + " Puedes descargar la parte grabada." : "Toma lista. Descarga tu video.", Boolean(takeNotice));
}

function beginRecording() {
  try {
    const useComposition = background !== "none" || ui.mirror.checked;
    if (useComposition) {
      if (!ui.frame.captureStream) throw new Error("Canvas capture unavailable");
      drawScene();
      videoTrack = ui.frame.captureStream(30).getVideoTracks()[0];
    }
    const media = new MediaStream([videoTrack ?? stream.getVideoTracks()[0], ...microphone.getAudioTracks()]);
    const formats = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = formats.find(type => MediaRecorder.isTypeSupported(type));
    recorder = new MediaRecorder(media, mimeType ? { mimeType } : {});
    const chunks = [];
    let failed = false;
    recorder.addEventListener("dataavailable", event => {
      if (event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener("error", () => {
      failed = true;
      status("La toma se interrumpió. Intenta grabar de nuevo.", true);
    });
    recorder.addEventListener("stop", () => finishRecording(chunks, chunks[0]?.type || recorder.mimeType, failed), { once: true });
    takeNotice = "";
    recorder.start(1000);
    activeRecording = true;
    recordingStart = performance.now();
    ui.timer.textContent = "00:00";
    setPlaying(ui.overlay.checked);
    status("Grabando. Pulsa Detener cuando termines.");
  } catch {
    videoTrack?.stop();
    releaseMicrophone();
    videoTrack = null;
    recorder = null;
    status("No se pudo iniciar la grabación. Prueba en Chrome o Edge.", true);
  } finally {
    updateControls();
  }
}

ui.camera.addEventListener("click", () => {
  if (!stream) return startCamera();
  stopCamera();
  status("Cámara apagada. Puedes seguir ensayando el guion.");
});

ui.record.addEventListener("click", async () => {
  if (activeRecording) {
    if (recorder.state === "recording") {
      recorder.stop();
      status("Preparando el video…");
    }
    return;
  }
  if (countdown) {
    cancelCountdown();
    status("Grabación cancelada.");
    return;
  }
  if (!window.MediaRecorder) {
    status("Este navegador no puede grabar el visor. Prueba en Chrome o Edge.", true);
    return;
  }
  if (!(await startCamera()) || !(await startMicrophone())) return;
  setPlaying(false);
  resetPrompt();
  if (!ui.countdownEnabled.checked) {
    beginRecording();
    return;
  }
  countdown = true;
  const attempt = Symbol();
  ui.count.attempt = attempt;
  ui.count.hidden = false;
  status("La grabación empieza en tres segundos.");
  updateControls();
  for (let remaining = 3; remaining > 0; remaining--) {
    ui.count.textContent = remaining;
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (!countdown || ui.count.attempt !== attempt) return;
  }
  countdown = false;
  ui.count.hidden = true;
  beginRecording();
});

ui.play.addEventListener("click", () => {
  if (ui.reading.hidden) {
    ui.overlay.checked = true;
    updateScript();
  }
  if (!playing && offset >= lengthToScroll() - 1) resetPrompt();
  setPlaying(!playing);
});

ui.reset.addEventListener("click", () => { setPlaying(false); resetPrompt(); });
ui.script.addEventListener("input", () => {
  try { localStorage.setItem(scriptKey, ui.script.value); } catch {}
  updateScript();
});
ui.overlay.addEventListener("change", () => { if (!ui.overlay.checked) setPlaying(false); updateScript(); });
ui.speed.addEventListener("input", () => { ui.speedValue.value = Number(ui.speed.value).toFixed(2).replace(/0$/, "") + "×"; });
ui.size.addEventListener("input", () => {
  ui.sizeValue.value = ui.size.value + " px";
  ui.stage.style.setProperty("--script-size", ui.sizeValue.value);
});
ui.position.addEventListener("input", () => {
  ui.positionValue.value = ui.position.value + " %";
  ui.stage.style.setProperty("--position", ui.position.value + "%");
});

function selectBackground(next) {
  background = next;
  updateControls();
  optionButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.background === next)));
  status(next === "none" ? "Video de cámara a pantalla completa." : "Fondo seleccionado. Tu cámara aparece en un recuadro.");
}

ui.choices.addEventListener("click", event => {
  const option = event.target.closest("[data-background]");
  if (!option) return;
  if (option.dataset.background === "custom") ui.imageFile.click();
  else selectBackground(option.dataset.background);
});

ui.imageFile.addEventListener("change", async () => {
  const file = ui.imageFile.files[0];
  ui.imageFile.value = "";
  if (!file) return;
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (customUrl) URL.revokeObjectURL(customUrl);
    customUrl = url;
    customImage = image;
    ui.customThumb.style.backgroundImage = "url(" + url + ")";
    ui.customThumb.querySelector("b").hidden = true;
    selectBackground("custom");
  } catch {
    URL.revokeObjectURL(url);
    status("No se pudo abrir la imagen. Prueba con JPG, PNG o WebP.", true);
  }
});

ui.mirror.addEventListener("change", updateControls);

ui.takeDialog.addEventListener("close", () => {
  ui.takeVideo.removeAttribute("src");
  ui.takeVideo.load();
});

document.addEventListener("keydown", event => {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing ||
      ui.takeDialog.open || event.target.closest("input, textarea, select, [contenteditable]")) return;
  const control = { g: ui.record, p: ui.play, r: ui.reset }[event.key.toLowerCase()];
  if (!control || control.disabled) return;
  event.preventDefault();
  control.click();
});

ui.fullscreen.hidden = !document.fullscreenEnabled;
ui.fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await ui.stage.requestFullscreen();
  } catch { status("El navegador no pudo abrir el visor a pantalla completa.", true); }
});
document.addEventListener("fullscreenchange", () => {
  ui.fullscreen.setAttribute("aria-label", document.fullscreenElement ? "Salir de pantalla completa" : "Ver visor en pantalla completa");
});

example.src = "studio.webp";
updateScript();
updateControls();
requestAnimationFrame(animate);




