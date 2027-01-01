export interface TinyAsrWord {
  text?: string
  w?: string
  word?: string
  start?: number
  join?: boolean
}

interface TinyAsrEvent {
  type: "commit" | "replace" | "partial"
  words?: TinyAsrWord[]
  open?: TinyAsrWord[]
  tail?: TinyAsrWord[]
}

export interface TinyAsrOptions {
  wasmUrl?: string
  vadUrl?: string
  /** Custom URL for the default (Amharic) model */
  modelUrl?: string
  /** Optional per-language custom model URLs */
  modelUrls?: Partial<Record<"am" | "en", string>>
  lang?: "am" | "en" | string
  onTranscript?: (transcript: string) => void
  onStatusChange?: (status: "idle" | "loading" | "listening" | "error") => void
  onLoadStage?: (stage: "downloading" | "loading") => void
  onProgress?: (loadedBytes: number, totalBytes: number) => void
  /** Normalized microphone amplitude in [0, 1] emitted while listening */
  onAudioLevel?: (level: number) => void
  onError?: (error: Error) => void
}

export const DEFAULT_TINYASR_WASM_URL =
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/web/tinyasr.wasm"
export const DEFAULT_TINYASR_RELAXED_WASM_URL =
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/web/tinyasr-relaxed.wasm"
export const DEFAULT_TINYASR_MT_WASM_URL =
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/web/tinyasr-mt.wasm"
export const DEFAULT_TINYASR_MT_RELAXED_WASM_URL =
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/web/tinyasr-mt-relaxed.wasm"
export const DEFAULT_TINYASR_VAD_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/silero_vad.onnx.gz"
export const DEFAULT_TINYASR_AM_MODEL_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/am.tzf.gz"
export const DEFAULT_TINYASR_EN_MODEL_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/en-ru-uk.tzf.gz"

const CACHE_NAME = "kewti-tinyasr-v1"

const HELPER_SCRIPT = `
onmessage = (ev) => {
  const w = ev.data;
  const now = () => performance.now() / 1000;
  const e = new WebAssembly.Instance(w.mod, {
    env: {
      memory: w.memory,
      now,
      parallel_for: () => {
        throw new Error("nested parallel step");
      },
    },
  }).exports;
  e.__stack_pointer.value = w.top;
  e.__wasm_init_tls(w.tls);
  const runTask = e.tinyasr_web_task;
  postMessage(1);
  let step = 0;
  for (;;) {
    Atomics.wait(w.ctl, 0, step);
    step = Atomics.load(w.ctl, 0);
    const n = w.ctl[1];
    const task = w.ctl[4];
    const ctx = w.ctl[5];
    for (;;) {
      const i = Atomics.add(w.ctl, 2, 1);
      if (i >= n) break;
      runTask(task, ctx, i);
    }
    Atomics.add(w.ctl, 3, 1);
    Atomics.notify(w.ctl, 3);
  }
};
`

const WORKER_SCRIPT = `
let x = null;
let MEM = null;
let H = 0;
let ctl = null;
let runTask = null;
let S = 0;
let M = 0;
const models = {};
const BEAM = 1;
const SPIN = 2000;

const mem = () => new Uint8Array(MEM.buffer);
function str(p) {
  if (!p) return null;
  const m = mem();
  let e = p;
  while (m[e]) e++;
  return new TextDecoder().decode(m.slice(p, e));
}
function put(b) {
  const p = x.tinyasr_alloc(b.length);
  mem().set(b, p);
  return [p, b.length];
}
function cstr(s) {
  return put(new TextEncoder().encode(s + "\\0"));
}
function free([p, n]) {
  x.tinyasr_dealloc(p, n);
}
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try {
    return f(p);
  } finally {
    x.tinyasr_dealloc(p, a.length * 4);
  }
}
function parallel_for(n, task, ctx) {
  ctl[1] = n;
  ctl[4] = task;
  ctl[5] = ctx;
  Atomics.store(ctl, 2, 0);
  Atomics.store(ctl, 3, 0);
  Atomics.add(ctl, 0, 1);
  Atomics.notify(ctl, 0);
  for (;;) {
    const i = Atomics.add(ctl, 2, 1);
    if (i >= n) break;
    runTask(task, ctx, i);
  }
  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < H; k++) {
    if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
  }
}

async function instantiate(m) {
  const now = () => performance.now() / 1000;
  if (m.mt && m.threads > 1 && self.crossOriginIsolated && typeof SharedArrayBuffer === "function") {
    const helpers = [];
    let src = null;
    let timeout = null;
    try {
      MEM = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });
      ctl = new Int32Array(new SharedArrayBuffer(64));
      const mod = await WebAssembly.compile(m.mt);
      const ex = (await WebAssembly.instantiate(mod, { env: { memory: MEM, now, parallel_for } })).exports;
      runTask = ex.tinyasr_web_task;
      if (!runTask) throw new Error("not a threaded build");
      const STACK = 1 << 20;
      const alloc = ex.tinyasr_alloc;
      src = URL.createObjectURL(new Blob([m.helper], { type: "text/javascript" }));
      await new Promise((resolve, reject) => {
        let up = 0;
        timeout = setTimeout(() => reject(new Error("helper startup timed out")), 10000);
        for (let k = 1; k < m.threads; k++) {
          const w = new Worker(src);
          helpers.push(w);
          w.onerror = w.onmessageerror = (e) => {
            e.preventDefault();
            reject(e);
          };
          w.onmessage = () => {
            if (++up === m.threads - 1) resolve();
          };
          w.postMessage({
            mod,
            memory: MEM,
            ctl,
            top: alloc(STACK) + STACK,
            tls: alloc(ex.__tls_size.value),
          });
        }
      });
      H = helpers.length;
      for (const w of helpers) w.onerror = w.onmessageerror = w.onmessage = null;
      return ex;
    } catch {
      helpers.forEach((w) => w.terminate());
      runTask = null;
    } finally {
      clearTimeout(timeout);
      if (src) URL.revokeObjectURL(src);
    }
  }
  const mod = await WebAssembly.compile(m.wasm);
  const inst = await WebAssembly.instantiate(mod, { env: { now } });
  MEM = inst.exports.memory;
  return inst.exports;
}

let vad = null;

function loadModel(file, buf) {
  if (models[file]) return;
  const a = put(new Uint8Array(buf));
  const v = put(vad);
  const err = x.tinyasr_alloc(256);
  const m = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a);
  free(v);
  const e = str(err);
  x.tinyasr_dealloc(err, 256);
  if (!m) throw new Error(e || "Could not load TinyASR model");
  if (H) x.tinyasr_set_parallel_for(m, x.tinyasr_web_parallel_for(), 0, H + 1);
  models[file] = m;
}

function createSession(lang) {
  const l = cstr(lang || "am");
  const err = x.tinyasr_alloc(512);
  mem()[err] = 0;
  const p = x.tinyasr_session_new(M, l[0], x.tinyasr_clock(), BEAM, 0, err, 512);
  const e = str(err);
  free(l);
  x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(e || "Could not start TinyASR session");
  return p;
}

function stopSession() {
  if (!S) return;
  const raw = str(x.tinyasr_session_finish(S));
  if (raw && raw !== "[]") {
    postMessage({ type: "events", ev: JSON.parse(raw) });
  }
  x.tinyasr_session_free(S);
  S = 0;
}

onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad);
      x = await instantiate(m);
      postMessage({ type: "ready" });
    } else if (m.type === "model") {
      loadModel(m.file, m.buf);
      postMessage({ type: "loaded", file: m.file });
    } else if (m.type === "start") {
      stopSession();
      M = models[m.file];
      S = createSession(m.lang);
      postMessage({ type: "started" });
    } else if (m.type === "audio") {
      if (S) {
        const raw = str(withPcm(m.x, (p) => x.tinyasr_session_push(S, p, m.x.length)));
        if (raw && raw !== "[]") {
          postMessage({ type: "events", ev: JSON.parse(raw) });
        }
      }
    } else if (m.type === "stop") {
      stopSession();
      postMessage({ type: "stopped" });
    }
  } catch (err) {
    postMessage({ type: "error", text: String((err && err.stack) || err) });
  }
};
`

async function gunzipBuffer(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buf, 0, Math.min(2, buf.byteLength))
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return buf
  }
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser does not support DecompressionStream('gzip')")
  }
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))
  ).arrayBuffer()
}

async function fetchWithCache(
  url: string,
  onProgress?: (loaded: number, total: number) => void,
  onCacheMiss?: () => void
): Promise<ArrayBuffer> {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(url)
      if (cached) {
        return await cached.arrayBuffer()
      }
    } catch {
      // Ignore cache read failures (e.g. private browsing restrictions)
    }
  }

  onCacheMiss?.()

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
  }

  const total = Number(res.headers.get("content-length")) || 0
  let buffer: ArrayBuffer

  if (res.body && onProgress) {
    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let loaded = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        loaded += value.byteLength
        onProgress(loaded, total || loaded)
      }
    }
    buffer = await new Blob(chunks as BlobPart[]).arrayBuffer()
  } else {
    buffer = await res.arrayBuffer()
    onProgress?.(buffer.byteLength, total || buffer.byteLength)
  }

  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(
        url,
        new Response(buffer.slice(0), {
          headers: { "Content-Type": "application/octet-stream" },
        })
      )
    } catch {
      // Ignore cache write failures
    }
  }

  return buffer
}

function downsampleTo16k(
  input: Float32Array,
  inputSampleRate: number
): Float32Array {
  if (inputSampleRate === 16000) {
    return input.slice()
  }
  const ratio = inputSampleRate / 16000
  const outLength = Math.floor(input.length / ratio)
  const output = new Float32Array(outLength)
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio
    const idx = Math.floor(pos)
    const frac = pos - idx
    const a = input[idx] ?? 0
    const b = input[idx + 1] ?? a
    output[i] = a + (b - a) * frac
  }
  return output
}

function computeAudioLevel(pcm: Float32Array): number {
  if (pcm.length === 0) return 0
  let sum = 0
  for (let i = 0; i < pcm.length; i++) {
    const sample = pcm[i] ?? 0
    sum += sample * sample
  }
  const rms = Math.sqrt(sum / pcm.length)
  return Math.min(1, rms * 6)
}

function joinWords(words: TinyAsrWord[]): string {
  return words
    .map((w, i) => {
      const token = w.text ?? w.w ?? w.word ?? ""
      if (token === "\n" || token === "\n\n") return token
      return (i > 0 && !w.join ? " " : "") + token
    })
    .join("")
    .trim()
}

export function isTinyAsrSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof WebAssembly !== "undefined" &&
    typeof Worker !== "undefined" &&
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia
  )
}

const AUDIO_WORKLET_CODE = `
class KewtiTinyAsrProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.r = sampleRate / 16000;
    this.t = 0;
    this.p = 0;
    this.q = 0;
    this.o = [];
  }
  process(inputs) {
    const c = inputs[0] && inputs[0][0];
    if (!c) return true;
    const r = this.r;
    const n = c.length;
    const x = new Float32Array(n);
    for (let j = 0; j < n; j++) {
      const a = j > 0 ? c[j - 1] : this.p;
      const b = c[j];
      const d = j + 1 < n ? c[j + 1] : c[j];
      x[j] = r >= 2 ? (a + b + d) / 3 : b;
    }
    let t = this.t;
    while (t < n - 1) {
      const k = Math.floor(t);
      const f = t - k;
      const a = k < 0 ? this.q : x[k];
      this.o.push(a + (x[k + 1] - a) * f);
      t += r;
    }
    this.t = t - n;
    this.p = c[n - 1];
    this.q = x[n - 1];
    if (this.o.length >= 640) {
      const out = Float32Array.from(this.o);
      this.o = [];
      this.port.postMessage(out, [out.buffer]);
    }
    return true;
  }
}
registerProcessor("kewti-tinyasr-processor", KewtiTinyAsrProcessor);
`

export class TinyAsrRecognizer {
  private worker: Worker | null = null
  private workerInitPromise: Promise<void> | null = null
  private loadedModels = new Set<string>()
  private modelLoadPromises = new Map<string, Promise<void>>()
  private stream: MediaStream | null = null
  private audioCtx: AudioContext | null = null
  private workletNode: AudioWorkletNode | null = null
  private silentGain: GainNode | null = null
  private processor: ScriptProcessorNode | null = null
  private source: MediaStreamAudioSourceNode | null = null

  private committedWords: TinyAsrWord[] = []
  private openWords: TinyAsrWord[] = []
  private tailWords: TinyAsrWord[] = []
  private lastTranscript = ""

  private options: TinyAsrOptions

  constructor(options: TinyAsrOptions = {}) {
    this.options = options
  }

  updateOptions(options: Partial<TinyAsrOptions>): void {
    this.options = { ...this.options, ...options }
  }

  private resolveModel(lang: string): { file: string; url: string } {
    if (lang === "en") {
      return {
        file: "en-ru-uk.tzf",
        url: this.options.modelUrls?.en || DEFAULT_TINYASR_EN_MODEL_URL,
      }
    }
    return {
      file: "am.tzf",
      url:
        this.options.modelUrls?.am ||
        this.options.modelUrl ||
        DEFAULT_TINYASR_AM_MODEL_URL,
    }
  }

  private async ensureWorkerInitialized(): Promise<Worker> {
    if (this.worker && this.workerInitPromise) {
      await this.workerInitPromise
      return this.worker
    }

    if (!this.workerInitPromise) {
      this.workerInitPromise = (async () => {
        const wasmUrl = this.options.wasmUrl
        const vadUrl = this.options.vadUrl || DEFAULT_TINYASR_VAD_URL

        const fetchWasm = async (): Promise<ArrayBuffer> => {
          if (wasmUrl) return fetchWithCache(wasmUrl)
          try {
            const relaxed = await fetchWithCache(
              DEFAULT_TINYASR_RELAXED_WASM_URL
            )
            if (WebAssembly.validate(relaxed)) {
              return relaxed
            }
          } catch {
            // Fall back to standard WASM if relaxed SIMD is not supported
          }
          return fetchWithCache(DEFAULT_TINYASR_WASM_URL)
        }

        const threads =
          self.crossOriginIsolated && typeof SharedArrayBuffer === "function"
            ? Math.min(4, navigator.hardwareConcurrency || 1)
            : 1

        const fetchMtWasm = async (): Promise<ArrayBuffer | null> => {
          if (threads <= 1) return null
          for (const url of [
            DEFAULT_TINYASR_MT_RELAXED_WASM_URL,
            DEFAULT_TINYASR_MT_WASM_URL,
          ]) {
            try {
              const buf = await fetchWithCache(url)
              if (WebAssembly.validate(buf)) return buf
            } catch {
              // Try next MT build
            }
          }
          return null
        }

        const [wasmBuf, mtBuf, vadGzBuf] = await Promise.all([
          fetchWasm(),
          fetchMtWasm(),
          fetchWithCache(vadUrl),
        ])
        const vadBuf = await gunzipBuffer(vadGzBuf)

        const workerBlob = new Blob([WORKER_SCRIPT], {
          type: "text/javascript",
        })
        const workerUrl = URL.createObjectURL(workerBlob)
        const worker = new Worker(workerUrl)
        this.worker = worker

        await new Promise<void>((resolve, reject) => {
          const handleMessage = (ev: MessageEvent) => {
            const msg = ev.data
            if (msg.type === "ready") {
              worker.removeEventListener("message", handleMessage)
              URL.revokeObjectURL(workerUrl)
              resolve()
            } else if (msg.type === "error") {
              worker.removeEventListener("message", handleMessage)
              URL.revokeObjectURL(workerUrl)
              reject(new Error(msg.text))
            }
          }
          worker.addEventListener("message", handleMessage)
          const transfer: Transferable[] = [wasmBuf, vadBuf]
          if (mtBuf) transfer.push(mtBuf)
          worker.postMessage(
            {
              type: "init",
              wasm: wasmBuf,
              mt: mtBuf,
              threads,
              helper: HELPER_SCRIPT,
              vad: vadBuf,
            },
            transfer
          )
        })

        worker.addEventListener("message", (ev: MessageEvent) => {
          const msg = ev.data
          if (msg.type === "events") {
            this.handleEvents(msg.ev as TinyAsrEvent[])
          } else if (msg.type === "error") {
            const err = new Error(msg.text || "TinyASR worker error")
            console.error("[TinyASR] Worker error:", err)
            this.options.onStatusChange?.("error")
            this.options.onError?.(err)
          }
        })
      })().catch((err) => {
        this.workerInitPromise = null
        this.worker?.terminate()
        this.worker = null
        throw err
      })
    }

    await this.workerInitPromise
    if (!this.worker) {
      throw new Error("TinyASR worker failed to initialize")
    }
    return this.worker
  }

  private async ensureModelLoaded(lang: string): Promise<string> {
    const { file, url } = this.resolveModel(lang)

    if (this.loadedModels.has(file) && this.worker) {
      return file
    }

    const existing = this.modelLoadPromises.get(file)
    if (existing) {
      await existing
      return file
    }

    const loadPromise = (async () => {
      this.options.onStatusChange?.("loading")
      this.options.onLoadStage?.("loading")

      const worker = await this.ensureWorkerInitialized()

      const modelGzBuf = await fetchWithCache(
        url,
        this.options.onProgress,
        () => this.options.onLoadStage?.("downloading")
      )

      // Once downloaded (or loaded from cache), switch to "loading" while decompressing & initializing
      this.options.onLoadStage?.("loading")
      const modelBuf = await gunzipBuffer(modelGzBuf)

      await new Promise<void>((resolve, reject) => {
        const handleLoaded = (ev: MessageEvent) => {
          const msg = ev.data
          if (msg.type === "loaded" && msg.file === file) {
            worker.removeEventListener("message", handleLoaded)
            resolve()
          } else if (msg.type === "error") {
            worker.removeEventListener("message", handleLoaded)
            reject(new Error(msg.text))
          }
        }
        worker.addEventListener("message", handleLoaded)
        worker.postMessage({ type: "model", file, buf: modelBuf }, [modelBuf])
      })

      this.loadedModels.add(file)
    })().catch((err) => {
      this.modelLoadPromises.delete(file)
      this.options.onStatusChange?.("error")
      this.options.onError?.(
        err instanceof Error ? err : new Error(String(err))
      )
      throw err
    })

    this.modelLoadPromises.set(file, loadPromise)
    await loadPromise
    return file
  }

  private handleEvents(events: TinyAsrEvent[]): void {
    for (const ev of events) {
      if (ev.type === "commit" && ev.words) {
        this.committedWords.push(...ev.words)
        this.openWords = []
        this.tailWords = []
      } else if (ev.type === "replace" && ev.words) {
        this.committedWords = [...ev.words]
        this.openWords = []
        this.tailWords = []
      } else if (ev.type === "partial") {
        this.openWords = ev.open || []
        this.tailWords = ev.tail || []
      }
    }

    const transcript = joinWords([
      ...this.committedWords,
      ...this.openWords,
      ...this.tailWords,
    ])
    if (!transcript || transcript === this.lastTranscript) {
      return
    }
    this.lastTranscript = transcript
    this.options.onTranscript?.(transcript)
  }

  async start(lang?: string): Promise<void> {
    if (!isTinyAsrSupported()) {
      throw new Error("Audio recording or WebAssembly is not supported")
    }

    const activeLang = lang || this.options.lang || "am"
    const modelFile = await this.ensureModelLoaded(activeLang)

    this.committedWords = []
    this.openWords = []
    this.tailWords = []
    this.lastTranscript = ""

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
    })
    this.stream = stream

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext
    const ctx = new AudioCtx()
    this.audioCtx = ctx

    if (ctx.state === "suspended") {
      await ctx.resume()
    }

    this.worker?.postMessage({
      type: "start",
      file: modelFile,
      lang: activeLang,
    })

    const source = ctx.createMediaStreamSource(stream)
    this.source = source

    if (ctx.audioWorklet) {
      const workletBlob = new Blob([AUDIO_WORKLET_CODE], {
        type: "text/javascript",
      })
      const workletUrl = URL.createObjectURL(workletBlob)
      try {
        await ctx.audioWorklet.addModule(workletUrl)
      } finally {
        URL.revokeObjectURL(workletUrl)
      }
      const workletNode = new AudioWorkletNode(ctx, "kewti-tinyasr-processor")
      const silentGain = ctx.createGain()
      silentGain.gain.value = 0
      this.workletNode = workletNode
      this.silentGain = silentGain
      workletNode.port.onmessage = (ev: MessageEvent<Float32Array>) => {
        if (!this.worker || !ev.data) return
        this.options.onAudioLevel?.(computeAudioLevel(ev.data))
        this.worker.postMessage({ type: "audio", x: ev.data }, [ev.data.buffer])
      }
      source.connect(workletNode)
      workletNode.connect(silentGain)
      silentGain.connect(ctx.destination)
    } else {
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      this.processor = processor
      processor.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.worker) return
        const input = event.inputBuffer.getChannelData(0)
        const pcm16k = downsampleTo16k(input, ctx.sampleRate)
        this.options.onAudioLevel?.(computeAudioLevel(pcm16k))
        this.worker.postMessage({ type: "audio", x: pcm16k }, [pcm16k.buffer])
      }
      source.connect(processor)
      processor.connect(ctx.destination)
    }

    this.options.onStatusChange?.("listening")
  }

  stop(): void {
    this.workletNode?.port.close()
    this.workletNode?.disconnect()
    this.silentGain?.disconnect()
    this.workletNode = null
    this.silentGain = null
    this.processor?.disconnect()
    this.source?.disconnect()
    this.processor = null
    this.source = null

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }

    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {})
      this.audioCtx = null
    }

    this.worker?.postMessage({ type: "stop" })
    this.options.onAudioLevel?.(0)
    this.options.onStatusChange?.("idle")
  }

  destroy(): void {
    this.stop()
    this.worker?.terminate()
    this.worker = null
    this.workerInitPromise = null
    this.loadedModels.clear()
    this.modelLoadPromises.clear()
  }
}