import confetti from "confetti";

const btn = document.getElementById("squishBtn");
const text = btn.querySelector(".btn-text");
const popSound = document.getElementById("popSound");
const soundToggle = document.getElementById("soundToggle");
const confettiToggle = document.getElementById("confettiToggle");
const resetBtn = document.getElementById("reset");
const meter = document.getElementById("meter");
const meterFill = meter.querySelector(".meter-fill");
const sizeRange = document.getElementById("sizeRange");
const colorPicker = document.getElementById("colorPicker");
const shapeSelect = document.getElementById("shapeSelect");

const settingsFloating = document.getElementById("settingsFloating");
const settingsToggle = document.getElementById("settingsToggle");
const settingsPanel = document.getElementById("settingsPanel");

let charge = 0;           // 0 to 100
let charging = false;
let chargeInterval = null;
let combo = 0;
let lastClick = 0;

// apply initial shape class
btn.classList.add("round");

/* --- WebAudio charging sound setup --- */
let audioCtx = null;
let chargeOsc = null;
let chargeGain = null;
function ensureAudioContext(){
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    audioCtx = null;
  }
}
function startChargeSound(){
  if (!soundToggle.checked) return;
  ensureAudioContext();
  if (!audioCtx) return;
  // resume if suspended (user gesture may be required)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(()=>{});
  }
  // create oscillator + gain for a low humming charge
  chargeOsc = audioCtx.createOscillator();
  chargeGain = audioCtx.createGain();
  // start with a lower inaudible volume (reduced)
  chargeGain.gain.value = 0.00005;
  chargeOsc.type = 'sine';
  // starting frequency slightly higher but closer to mid (reduced sweep)
  chargeOsc.frequency.value = 220;
  chargeOsc.connect(chargeGain);
  chargeGain.connect(audioCtx.destination);
  chargeOsc.start();
}
function updateChargeSound(charPct){ // 0..100
  if (!audioCtx || !chargeOsc || !chargeGain) return;
  // map percent to frequency and gain (narrower, subtler range)
  const freq = 220 + (charPct / 100) * 380; // 220..600 Hz (reduced sweep)
  const gain = 0.002 + (charPct / 100) * 0.028; // subtle -> gentle (max ~0.03)
  // smooth ramp
  chargeOsc.frequency.linearRampToValueAtTime(freq, audioCtx.currentTime + 0.04);
  chargeGain.gain.linearRampToValueAtTime(gain, audioCtx.currentTime + 0.06);
}
function stopChargeSound(){
  if (!audioCtx || !chargeOsc || !chargeGain) return;
  // ramp down then stop
  try {
    chargeGain.gain.cancelScheduledValues(audioCtx.currentTime);
    chargeGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.06);
    setTimeout(()=>{
      try{ chargeOsc.stop(); }catch(e){}
      try{ chargeOsc.disconnect(); chargeGain.disconnect(); }catch(e){}
      chargeOsc = null;
      chargeGain = null;
    }, 90);
  } catch(e){
    // fallback immediate cleanup
    try{ chargeOsc.stop(); }catch(e){}
    try{ chargeOsc.disconnect(); chargeGain.disconnect(); }catch(e){}
    chargeOsc = null;
    chargeGain = null;
  }
}

/* End WebAudio additions */

// small helper to play sound
function playPop(volume=0.8){
  if (!soundToggle.checked) return;
  // ensure audio context resumed for browsers that require a user gesture
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
  popSound.currentTime = 0;
  popSound.volume = Math.max(0.05, Math.min(1, volume));
  popSound.play().catch(()=>{});
}

// simple confetti burst
function burstConfetti(x=0.5, y=0.4, count=40){
  if (!confettiToggle.checked) return;
  confetti({
    particleCount: count,
    spread: 50,
    startVelocity: 30,
    origin: { x, y }
  });
}

// visual "squish" animation based on intensity
function doSquish(intensity=1){
  const scale = 1 - Math.min(0.22, 0.06 * intensity);
  const textScale = 1 - Math.min(0.22, 0.08 * intensity);
  btn.style.transform = `scale(${scale})`;
  text.style.transform = `scale(${textScale})`;
  setTimeout(()=> {
    btn.style.transform = "";
    text.style.transform = "";
  }, 140);
}

// register a pop event
function pop(intensity=1){
  const now = Date.now();
  if (now - lastClick < 350) combo++;
  else combo = 1;
  lastClick = now;

  // sound louder for stronger pops and combos
  playPop(Math.min(1, 0.35 + 0.25 * intensity + combo * 0.07));
  doSquish(intensity + Math.min(3, combo * 0.4));

  // confetti more for charge or combos
  if (confettiToggle.checked) {
    const originX = 0.5;
    const originY = 0.35 - Math.min(0.15, intensity * 0.03);
    burstConfetti(originX, originY, 12 + Math.round(intensity*16) + combo*4);
  }
}

// Click handling
btn.addEventListener("click", (e) => {
  if (charging) return;
  charge = 0;
  meter.style.display = "none";
  pop(1);
});

// Hold-to-charge behavior
let holdStart = 0;
const CHARGE_RATE = 40; // units per second

function startCharge(){
  if (charging) return;
  charging = true;
  meter.style.display = "block";
  holdStart = performance.now();
  charge = 0;
  meterFill.style.width = "0%";
  // start charging sound
  startChargeSound();
  chargeInterval = requestAnimationFrame(stepCharge);
}

function stepCharge(t){
  const dt = (t - holdStart) / 1000; // seconds
  charge = Math.min(100, dt * CHARGE_RATE);
  meterFill.style.width = `${charge}%`;
  // update charging sound pitch/volume
  updateChargeSound(charge);
  // visual subtle wobble while charging
  const wobble = 1 + Math.sin(dt * 10) * 0.01;
  btn.style.transform = `scale(${1 - 0.02 * (charge/100)} ) rotate(${(charge/100-0.5)*2}deg)`;
  if (charge < 100 && charging){
    chargeInterval = requestAnimationFrame(stepCharge);
  } else {
    // fully charged
    meterFill.style.width = `100%`;
    // small visual pulse
    btn.animate([
      { transform: 'scale(0.98)' },
      { transform: 'scale(1.06)' },
      { transform: 'scale(1)' }
    ], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)'});
    // auto-release at full charge
    releaseCharge();
  }
}

function releaseCharge(){
  if (!charging) return;
  charging = false;
  cancelAnimationFrame(chargeInterval);
  meter.style.display = "none";
  btn.style.transform = "";
  // stop charging sound
  stopChargeSound();
  // intensity based on charge
  const intensity = 1 + (charge / 25); // 1..5
  pop(intensity);
  // reset
  charge = 0;
  meterFill.style.width = "0%";
}

// Pointer / touch support for hold
btn.addEventListener("pointerdown", (e)=>{
  // only care about primary
  if (!e.isPrimary) return;
  startCharge();
});

window.addEventListener("pointerup", (e)=>{
  if (charging) releaseCharge();
});

window.addEventListener("pointercancel", (e)=>{
  if (charging) releaseCharge();
});

// Keyboard accessibility: space or enter triggers
btn.addEventListener("keydown", (e)=>{
  if (e.key === " " || e.key === "Enter"){
    e.preventDefault();
    pop(1);
  }
});

// Reset button
resetBtn.addEventListener("click", ()=>{
  // small reset animation
  btn.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(0.96)' },
    { transform: 'scale(1)' }
  ], { duration: 180, easing: 'ease-out' });
  combo = 0;
  charge = 0;
  meter.style.display = "none";
  meterFill.style.width = "0%";
  // ensure any charging sound stops
  stopChargeSound();
});

// Mobile-friendly: brief vibration if supported
function maybeVibrate(ms=20){
  if (navigator.vibrate) navigator.vibrate(ms);
}

// play small pop on load to warm audio (muted if not enabled)
window.addEventListener('load', ()=> {
  // small gentle welcome animation
  btn.animate([
    { transform: 'translateY(8px)', opacity: 0 },
    { transform: 'translateY(0)', opacity: 1 }
  ], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)'});
});

// size handler
sizeRange.addEventListener("input", (e)=> {
  const px = `${e.target.value}px`;
  document.documentElement.style.setProperty('--btn-size', px);
});

// color handler
colorPicker.addEventListener("input", (e)=> {
  const col = e.target.value;
  document.documentElement.style.setProperty('--accent', col);

  // compute two lighter/darker shades for button background
  function hexToRgb(hex){
    const h = hex.replace('#','');
    return [
      parseInt(h.substring(0,2),16),
      parseInt(h.substring(2,4),16),
      parseInt(h.substring(4,6),16)
    ];
  }
  function rgbToHex(r,g,b){
    return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
  }
  function mixColor(hex, percent){ // percent >0 => lighter, <0 => darker
    const [r,g,b] = hexToRgb(hex);
    const t = percent>0?255:0;
    const p = Math.abs(percent);
    const R = Math.round((t - r)*p + r);
    const G = Math.round((t - g)*p + g);
    const B = Math.round((t - b)*p + b);
    return rgbToHex(R,G,B);
  }

  const bg1 = mixColor(col, 0.40); // lighter
  const bg2 = mixColor(col, 0.15); // slightly lighter
  document.documentElement.style.setProperty('--btn-bg', bg1);
  document.documentElement.style.setProperty('--btn-bg2', bg2);
});

// shape handler
shapeSelect.addEventListener("change", (e)=>{
  btn.classList.remove("round","pill","square");
  btn.classList.add(e.target.value);
});

/* --- New: settings toggle behavior --- */
function openSettings(){
  settingsFloating.classList.add("open");
  settingsPanel.setAttribute("aria-hidden","false");
  settingsToggle.setAttribute("aria-label","关闭设置");
  // focus first interactive element
  const first = settingsPanel.querySelector("input, select, button");
  if (first) first.focus();
}
function closeSettings(){
  settingsFloating.classList.remove("open");
  settingsPanel.setAttribute("aria-hidden","true");
  settingsToggle.setAttribute("aria-label","打开设置");
  settingsToggle.focus();
}

settingsToggle.addEventListener("click", (e)=>{
  e.stopPropagation();
  if (settingsFloating.classList.contains("open")) closeSettings();
  else openSettings();
});

// close when clicking outside panel
document.addEventListener("click", (e)=>{
  if (!settingsFloating.classList.contains("open")) return;
  if (!settingsFloating.contains(e.target)) closeSettings();
});

// close on Escape
document.addEventListener("keydown", (e)=>{
  if (e.key === "Escape" && settingsFloating.classList.contains("open")) {
    closeSettings();
  }
});

// prevent pointer events inside panel from triggering outside-close via pointerdown
settingsPanel.addEventListener("pointerdown", (e)=> {
  e.stopPropagation();
});