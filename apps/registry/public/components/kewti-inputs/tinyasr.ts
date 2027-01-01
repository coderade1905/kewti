export interface TinyAsrWord {
  text: string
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
  modelUrl?: string
  lang?: string
  onTranscript?: (transcript: string) => void
  onStatusChange?: (status: "idle" | "loading" | "listening" | "error") => void
  onProgress?: (loadedBytes: number, totalBytes: number) => void
  onError?: (error: Error) => void
}

export const DEFAULT_TINYASR_WASM_URL =
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/web/tinyasr.wasm"
export const DEFAULT_TINYASR_VAD_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/silero_vad.onnx.gz"
export const DEFAULT_TINYASR_AM_MODEL_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/am.tzf.gz"

const CACHE_NAME = "kewti-tinyasr-v1"

const WORKER_SCRIPT = `
let x = null;
let MEM = null;
let S = 0;
let M = 0;
const models = {};
const BEAM = 1;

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
  if (raw) {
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
      const now = () => performance.now() / 1000;
      const mod = await WebAssembly.compile(m.wasm);
      const inst = await WebAssembly.instantiate(mod, { env: { now } });
      x = inst.exports;
      MEM = x.memory;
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
        if (raw) {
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
  onProgress?: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(url)
      if (cached) {
        const buf = await cached.arrayBuffer()
        onProgress?.(buf.byteLength, buf.byteLength)
        return buf
      }
    } catch {
      // Ignore cache read failures (e.g. private browsing restrictions)
    }
  }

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

function joinWords(words: TinyAsrWord[]): string {
  return words
    .map((w, i) => {
      if (w.text === "\n" || w.text === "\n\n") return w.text
      return (i > 0 && !w.join ? " " : "") + w.text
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
  private initPromise: Promise<void> | null = null
  private modelLoaded = false
  private stream: MediaStream | null = null
  private audioCtx: AudioContext | null = null
  private workletNode: AudioWorkletNode | null = null
  private silentGain: GainNode | null = null
  private processor: ScriptProcessorNode | null = null
  private source: MediaStreamAudioSourceNode | null = null

  private committedWords: TinyAsrWord[] = []
  private openWords: TinyAsrWord[] = []
  private tailWords: TinyAsrWord[] = []

  private options: TinyAsrOptions

  constructor(options: TinyAsrOptions = {}) {
    this.options = options
  }

  updateOptions(options: Partial<TinyAsrOptions>): void {
    this.options = { ...this.options, ...options }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.modelLoaded && this.worker) return
    if (this.initPromise) return this.initPromise

    this.initPromise = (async () => {
      this.options.onStatusChange?.("loading")

      const wasmUrl = this.options.wasmUrl || DEFAULT_TINYASR_WASM_URL
      const vadUrl = this.options.vadUrl || DEFAULT_TINYASR_VAD_URL
      const modelUrl = this.options.modelUrl || DEFAULT_TINYASR_AM_MODEL_URL

      const [wasmBuf, vadGzBuf] = await Promise.all([
        fetchWithCache(wasmUrl),
        fetchWithCache(vadUrl),
      ])
      const vadBuf = await gunzipBuffer(vadGzBuf)

      const workerBlob = new Blob([WORKER_SCRIPT], { type: "text/javascript" })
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
        worker.postMessage(
          { type: "init", wasm: wasmBuf, vad: vadBuf },
          [wasmBuf, vadBuf]
        )
      })

      worker.addEventListener("message", (ev: MessageEvent) => {
        const msg = ev.data
        if (msg.type === "events") {
          this.handleEvents(msg.ev as TinyAsrEvent[])
        } else if (msg.type === "error") {
          const err = new Error(msg.text || "TinyASR worker error")
          this.options.onStatusChange?.("error")
          this.options.onError?.(err)
        }
      })

      const modelGzBuf = await fetchWithCache(modelUrl, this.options.onProgress)
      const modelBuf = await gunzipBuffer(modelGzBuf)

      await new Promise<void>((resolve, reject) => {
        const handleLoaded = (ev: MessageEvent) => {
          const msg = ev.data
          if (msg.type === "loaded") {
            worker.removeEventListener("message", handleLoaded)
            resolve()
          } else if (msg.type === "error") {
            worker.removeEventListener("message", handleLoaded)
            reject(new Error(msg.text))
          }
        }
        worker.addEventListener("message", handleLoaded)
        worker.postMessage(
          { type: "model", file: "am.tzf", buf: modelBuf },
          [modelBuf]
        )
      })

      this.modelLoaded = true
    })().catch((err) => {
      this.initPromise = null
      this.options.onStatusChange?.("error")
      this.options.onError?.(
        err instanceof Error ? err : new Error(String(err))
      )
      throw err
    })

    return this.initPromise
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
    this.options.onTranscript?.(transcript)
  }

  async start(): Promise<void> {
    if (!isTinyAsrSupported()) {
      throw new Error("Audio recording or WebAssembly is not supported")
    }

    await this.ensureInitialized()

    this.committedWords = []
    this.openWords = []
    this.tailWords = []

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
      file: "am.tzf",
      lang: this.options.lang || "am",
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
      let loggedAudio = false
      workletNode.port.onmessage = (ev: MessageEvent<Float32Array>) => {
        if (!this.worker || !ev.data) return
        if (!loggedAudio) {
          loggedAudio = true
          let peak = 0
          for (let i = 0; i < ev.data.length; i++) {
            const v = Math.abs(ev.data[i] ?? 0)
            if (v > peak) peak = v
          }
          console.debug("[TinyASR] AudioWorklet streaming", {
            sampleRate: ctx.sampleRate,
            chunkLength: ev.data.length,
            peak,
          })
        }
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
    this.options.onStatusChange?.("idle")
  }

  destroy(): void {
    this.stop()
    this.worker?.terminate()
    this.worker = null
    this.initPromise = null
    this.modelLoaded = false
  }
}
