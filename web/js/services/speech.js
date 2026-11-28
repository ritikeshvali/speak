/* "Listen": read a piece aloud with the device's built-in voice. Tap again to stop. */

export function createSpeech() {
  const synth = window.speechSynthesis;
  return {
    available: !!synth,
    toggle(text) {
      if (!synth) return;
      if (synth.speaking) { synth.cancel(); return; }
      const u = new SpeechSynthesisUtterance(text.replace(/\s+-\s*/g, ", "));
      u.rate = 0.92;
      u.lang = "en-GB";
      synth.speak(u);
    },
    stop: () => synth && synth.cancel(),
  };
}
