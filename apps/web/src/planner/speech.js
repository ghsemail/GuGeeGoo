/**
 * 浏览器语音识别（iPad Safari：webkitSpeechRecognition）
 */

/** @returns {boolean} */
export function speechSupported() {
  const w = window;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * @param {{ onPartial?: (text: string) => void, onFinal: (text: string) => void, onError?: (msg: string) => void }} handlers
 * @returns {{ start: () => void, stop: () => void, isListening: () => boolean }}
 */
export function createSpeechSession(handlers) {
  const Ctor =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) {
    return {
      start: () => handlers.onError?.('这个浏览器不能在这里用麦克风'),
      stop: () => {},
      isListening: () => false,
    };
  }

  const rec = new Ctor();
  rec.lang = 'zh-CN';
  rec.continuous = true;
  rec.interimResults = true;
  let listening = false;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0]?.transcript ?? '';
      if (event.results[i].isFinal) finalText += piece;
      else interim += piece;
    }
    if (interim) handlers.onPartial?.(interim);
    if (finalText) handlers.onFinal(finalText);
  };

  rec.onerror = () => {
    listening = false;
    handlers.onError?.('语音识别没听清，可以再试一次');
  };

  rec.onend = () => {
    listening = false;
  };

  return {
    start() {
      if (listening) return;
      try {
        listening = true;
        rec.start();
      } catch {
        listening = false;
        handlers.onError?.('麦克风忙不过来，稍等一下再点');
      }
    },
    stop() {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      listening = false;
    },
    isListening() {
      return listening;
    },
  };
}