/**
 * 极轻量原生 Text-to-Speech (TTS) 发音工具
 * 依赖浏览器标准 Web Speech API，零体积、零网络开销
 */
export function playEnglishPronunciation(text: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel(); // 停止当前正在播放的声音
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9; // 略微放慢语速，适合英语学习听清音标
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
