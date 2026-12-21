// Photo/video processing: watermarks, thumbnails, backup copies and downloads.
import { Capacitor } from '@capacitor/core';

const BASE = import.meta.env.BASE_URL || './';
let badgePromise = null;
function badge() {
  badgePromise ||= loadImage(BASE + 'wm-badge.jpg');
  return badgePromise;
}

export function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Could not read that picture.'));
    img.src = typeof src === 'string' ? src : URL.createObjectURL(src);
  });
}
const toBlob = (canvas, type = 'image/jpeg', q = 0.9) => new Promise((r) => canvas.toBlob(r, type, q));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Draws the Nelipot watermark onto a canvas of size w x h.
export function drawWatermark(ctx, w, h, logo, text = 'Nelipot Nails') {
  const short = Math.min(w, h);
  // faint centred script mark
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(short * 0.13)}px "Great Vibes", cursive`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.translate(w / 2, h / 2); ctx.rotate(-0.35);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = short * 0.01;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  // logo badge bottom-right
  const bw = Math.round(short * 0.26), bh = Math.round(bw * (logo.height / logo.width));
  const m = Math.round(short * 0.03);
  ctx.save();
  ctx.globalAlpha = 0.92;
  roundRect(ctx, w - bw - m, h - bh - m, bw, bh, bw * 0.08);
  ctx.clip();
  ctx.drawImage(logo, w - bw - m, h - bh - m, bw, bh);
  ctx.restore();
}

// Returns a watermarked JPEG (long edge max 2048px).
export async function watermarkPhoto(file, text) {
  const [img, logo] = await Promise.all([loadImage(file), badge()]);
  const scale = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  drawWatermark(ctx, w, h, logo, text);
  return toBlob(c);
}

export async function thumbnail(source, max = 520) {
  const img = source instanceof HTMLVideoElement || source instanceof HTMLCanvasElement ? source : await loadImage(source);
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  const s = Math.min(1, max / Math.max(iw, ih));
  const c = document.createElement('canvas'); c.width = Math.round(iw * s); c.height = Math.round(ih * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return toBlob(c, 'image/jpeg', 0.8);
}

// Re-records a video with the watermark burned in. Runs at normal playback speed.
export async function watermarkVideo(file, text, onProgress = () => {}) {
  const logo = await badge();
  const video = document.createElement('video');
  video.src = URL.createObjectURL(file);
  video.muted = false; video.playsInline = true; video.crossOrigin = 'anonymous';
  await new Promise((res, rej) => { video.onloadedmetadata = res; video.onerror = () => rej(new Error('This video format cannot be read on this device.')); });
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.round(video.videoWidth * scale / 2) * 2, h = Math.round(video.videoHeight * scale / 2) * 2;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const stream = c.captureStream(30);
  // keep the sound, without playing it out loud
  try {
    const ac = new AudioContext();
    const src = ac.createMediaElementSource(video);
    const dest = ac.createMediaStreamDestination();
    src.connect(dest);
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  } catch { /* video without sound */ }
  const types = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!mimeType) throw new Error('This device cannot record video in the browser. Please upload from the Android app or Chrome.');
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let poster = null;
  const draw = () => {
    ctx.drawImage(video, 0, 0, w, h);
    drawWatermark(ctx, w, h, logo, text);
    if (!poster && video.currentTime > 0.2) { poster = document.createElement('canvas'); poster.width = w; poster.height = h; poster.getContext('2d').drawImage(c, 0, 0); }
    onProgress(Math.min(1, video.currentTime / (video.duration || 1)));
    if (!video.ended) requestAnimationFrame(draw);
  };
  const done = new Promise((res) => { rec.onstop = res; });
  rec.start(500);
  await video.play();
  draw();
  await new Promise((res) => { video.onended = res; });
  draw();
  rec.stop();
  await done;
  if (!poster) { poster = document.createElement('canvas'); poster.width = w; poster.height = h; poster.getContext('2d').drawImage(c, 0, 0); }
  const blob = new Blob(chunks, { type: mimeType.split(';')[0] });
  return { blob, ext: mimeType.includes('mp4') ? 'mp4' : 'webm', thumb: await thumbnail(poster), duration: video.duration };
}

// Backup copy for OneDrive: the photo with its caption and client details printed underneath.
export async function photoWithCaption(blob, lines) {
  const img = await loadImage(blob);
  const w = img.naturalWidth, h = img.naturalHeight;
  const fs = Math.max(18, Math.round(w * 0.028)), pad = Math.round(fs * 0.9);
  const strip = pad * 2 + lines.length * fs * 1.45;
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round(h + strip);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  ctx.fillStyle = '#1b1b1b'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    ctx.font = `${i === 0 ? '600 ' : ''}${fs}px Poppins, Arial, sans-serif`;
    ctx.fillText(l, pad, h + pad + i * fs * 1.45, w - pad * 2);
  });
  return toBlob(c, 'image/jpeg', 0.9);
}

// Saves a file for the user: browser download on the web, Documents folder + share sheet on Android.
export async function saveFile(blob, filename) {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
    const res = await Filesystem.writeFile({ path: `Nelipot Nails/${filename}`, data, directory: Directory.Documents, recursive: true });
    try { await Share.share({ title: filename, url: res.uri }); } catch { /* user closed share sheet */ }
    return 'Saved to Documents/Nelipot Nails';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'Downloaded';
}
