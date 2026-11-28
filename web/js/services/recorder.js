/* Microphone recording with a live level (0..1) for the meter. */

export function createRecorder() {
  let mr = null, stream = null, ctx = null, raf = 0, chunks = [];

  async function start(onLevel = () => {}) {
    stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true, autoGainControl: true}});
    const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", ""].find(t => !t || MediaRecorder.isTypeSupported(t));
    mr = new MediaRecorder(stream, type ? {mimeType: type} : undefined);
    chunks = [];
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    mr.start(1000);
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const loop = () => {
        an.getFloatTimeDomainData(buf);
        let e = 0;
        for (const v of buf) e += v * v;
        onLevel(Math.min(1, Math.sqrt(e / buf.length) * 8));
        raf = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) {}
  }

  /** Stop and resolve with the recording. */
  function stop() {
    return new Promise(resolve => {
      if (!mr || mr.state === "inactive") return resolve(null);
      mr.onstop = () => { const blob = new Blob(chunks, {type: mr.mimeType || "audio/mp4"}); release(); resolve(blob); };
      mr.stop();
    });
  }

  /** Throw the recording away. */
  function cancel() {
    if (mr && mr.state !== "inactive") { mr.onstop = null; mr.stop(); }
    release();
  }

  function release() {
    cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (ctx) ctx.close().catch(() => {});
    stream = ctx = null;
  }

  return {start, stop, cancel, get recording() { return !!mr && mr.state === "recording"; }};
}
