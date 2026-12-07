type AudioContextCtor = typeof AudioContext;

let sharedAudioCtx: AudioContext | null = null;
let activeAlarmTimer: ReturnType<typeof setInterval> | null = null;
let activeAlarmStopTimeout: ReturnType<typeof setTimeout> | null = null;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

export function unlockAudio(): void {
  try {
    if (!sharedAudioCtx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return;
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
  } catch {
    // AudioContext blocked or unavailable
  }
}

export function stopAlarm(): void {
  if (activeAlarmTimer) {
    clearInterval(activeAlarmTimer);
    activeAlarmTimer = null;
  }
  if (activeAlarmStopTimeout) {
    clearTimeout(activeAlarmStopTimeout);
    activeAlarmStopTimeout = null;
  }
}

export function playSingleLoudBeep(): void {
  try {
    unlockAudio();
    if (!sharedAudioCtx) return;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.85, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.05, sharedAudioCtx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + 0.24);
  } catch {
    // Ignore audio errors
  }
}

export function playAlarm5Seconds(muted = false): void {
  if (muted) return;
  stopAlarm();
  playSingleLoudBeep();
  activeAlarmTimer = setInterval(playSingleLoudBeep, 420);
  activeAlarmStopTimeout = setTimeout(stopAlarm, 5000);
}
