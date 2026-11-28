/* Experimental: watch the mouth with the camera while you read.

   Runs Google's MediaPipe Face Landmarker in the browser (WebAssembly, GPU if available).
   Video never leaves the device: only a few numbers per frame are kept, and they're not saved.
   Loaded on demand, so people who never turn the camera on download nothing. */

const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const KEY = "speak.cam";
const FRAME_MS = 40;   // about 25 fps: syllables come 4 to 6 a second, so we need several frames per cycle

// face mesh indices: inner upper lip, inner lower lip, forehead top, chin
const UP = 13, LO = 14, TOP = 10, CHIN = 152;

export function createLips() {
  let landmarker = null, loading = null, stream = null, video = null, timer = 0, samples = [], t0 = 0, getLevel = () => 0;

  const load = () => loading ||= (async () => {
    const {FaceLandmarker, FilesetResolver} = await import(`${MP}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
    const opts = delegate => ({baseOptions: {modelAssetPath: MODEL, delegate}, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true});
    try { landmarker = await FaceLandmarker.createFromOptions(files, opts("GPU")); }
    catch (e) { landmarker = await FaceLandmarker.createFromOptions(files, opts("CPU")); }
    return landmarker;
  })().catch(e => { loading = null; throw e; });

  function read(res) {
    const lm = res?.faceLandmarks?.[0];
    if (!lm) return {open: null, jaw: null};
    const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const face = d(TOP, CHIN) || 1;
    const jaw = res.faceBlendshapes?.[0]?.categories?.find(c => c.categoryName === "jawOpen")?.score ?? null;
    return {open: d(UP, LO) / face, jaw};
  }

  function frame() {
    if (!stream) return;
    if (video.readyState >= 2) {
      const now = performance.now();
      let r = {open: null, jaw: null};
      try { r = read(landmarker.detectForVideo(video, now)); } catch (e) {}
      samples.push({t: (now - t0) / 1000, ...r, level: getLevel()});
    }
    timer = setTimeout(frame, FRAME_MS);
  }

  return {
    get enabled() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } },
    set enabled(v) { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} if (v) load().catch(() => {}); },
    supported: !!navigator.mediaDevices?.getUserMedia,
    preload: () => load(),

    /** Open the front camera into `videoEl` and start sampling. `level` returns the current mic level. */
    async start(videoEl, level) {
      await load();
      stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: "user", width: {ideal: 480}, height: {ideal: 360}}, audio: false});
      video = videoEl; getLevel = level || getLevel;
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      samples = []; t0 = performance.now();
      frame();
    },

    /** Stop the camera and return the samples (or null if it never ran). Summarise with core/lipmetrics.js. */
    stop() {
      const had = !!stream;
      release();
      return had ? samples.slice() : null;
    },
    cancel: release,
    samples: () => samples,
  };

  function release() {
    clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (video) video.srcObject = null;
    stream = null;
  }
}
