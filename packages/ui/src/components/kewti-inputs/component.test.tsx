import { describe, it, expect, vi, beforeAll } from "vitest"
import { render, screen, act, fireEvent } from "@testing-library/react"
import * as React from "react"
import { KewtiInput } from "./component"

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

let capturedOptions: any = null
let capturedInstance: any = null

vi.mock("./tinyasr", () => ({
  isTinyAsrSupported: () => true,
  TinyAsrRecognizer: class {
    constructor(opts: any) {
      capturedOptions = opts
      capturedInstance = this
    }
    updateOptions = vi.fn()
    start = vi.fn()
    stop = vi.fn()
    destroy = vi.fn()
  },
}))

describe("KewtiInput voice input", () => {
  it("updates controlled input with value + onChange + spellCheck", () => {
    function Wrapper() {
      const [text, setText] = React.useState("")
      return (
        <KewtiInput
          placeholder="Speak here"
          value={text}
          spellCheck={true}
          showVoiceInput={true}
          onChange={(e) => setText(e.target.value)}
        />
      )
    }

    render(<Wrapper />)
    const input = screen.getByPlaceholderText("Speak here") as HTMLInputElement

    act(() => {
      capturedOptions.onTranscript("ሰላም")
    })

    expect(input.value).toBe("ሰላም")
  })

  it("keeps scrolling to the end when spoken words exceed input width", () => {
    render(<KewtiInput placeholder="Speak long" showVoiceInput={true} />)
    const input = screen.getByPlaceholderText("Speak long") as HTMLInputElement

    Object.defineProperty(input, "scrollWidth", {
      configurable: true,
      value: 480,
    })

    act(() => {
      capturedOptions.onStatusChange("listening")
      capturedOptions.onTranscript(
        "ሰላም እንዴት ነህ ዛሬ በጣም ጥሩ ቀን ነው እና ብዙ ቃላት እየተናገርኩ ነው"
      )
    })

    expect(input.scrollLeft).toBe(480)
  })

  it("keeps scrolling to the bottom when spoken words exceed textarea height", () => {
    render(
      <KewtiInput
        variant="textarea"
        placeholder="Speak multiline"
        showVoiceInput={true}
      />
    )
    const textarea = screen.getByPlaceholderText(
      "Speak multiline"
    ) as HTMLTextAreaElement

    Object.defineProperty(textarea, "scrollHeight", {
      configurable: true,
      value: 320,
    })

    act(() => {
      capturedOptions.onStatusChange("listening")
      capturedOptions.onTranscript(
        "ሰላም እንዴት ነህ ዛሬ በጣም ጥሩ ቀን ነው እና ብዙ ቃላት እየተናገርኩ ነው"
      )
    })

    expect(textarea.scrollTop).toBe(320)
  })

  it("shows listening and speaking animation states based on audio level", () => {
    render(<KewtiInput placeholder="Animate me" showVoiceInput={true} />)

    expect(screen.queryByTestId("voice-speaking-indicator")).toBeNull()

    act(() => {
      capturedOptions.onStatusChange("listening")
    })

    const indicator = screen.getByTestId("voice-speaking-indicator")
    expect(indicator.textContent).toContain("Listening...")

    act(() => {
      capturedOptions.onAudioLevel(0.6)
    })

    expect(indicator.textContent).toContain("Speaking...")

    act(() => {
      capturedOptions.onStatusChange("idle")
    })

    expect(screen.queryByTestId("voice-speaking-indicator")).toBeNull()
  })

  it("shows download progress when downloading and switches to Loading... once downloaded", () => {
    render(<KewtiInput placeholder="Model loading" showVoiceInput={true} />)

    act(() => {
      capturedOptions.onStatusChange("loading")
      capturedOptions.onLoadStage("downloading")
      capturedOptions.onProgress(50, 100)
    })

    const banner = screen.getByTestId("voice-loading-indicator")
    expect(banner.textContent).toContain("Downloading Amharic voice model")
    expect(banner.textContent).toContain("50%")

    act(() => {
      capturedOptions.onLoadStage("loading")
    })

    expect(banner.textContent).toContain("Loading...")
    expect(banner.textContent).not.toContain("Downloading Amharic voice model")
  })

  it("switches TinyASR language between Amharic and English when toggled", () => {
    render(<KewtiInput placeholder="Toggle lang" showVoiceInput={true} />)

    const langButton = screen.getByTitle("Switch to English")
    fireEvent.click(langButton)

    expect(capturedInstance.updateOptions).toHaveBeenCalledWith({ lang: "en" })

    const micButton = screen.getByTitle("Start English voice input (TinyASR)")
    fireEvent.click(micButton)

    expect(capturedInstance.start).toHaveBeenCalledWith("en")

    act(() => {
      capturedOptions.onStatusChange("listening")
    })

    fireEvent.click(screen.getByTitle("Switch to Amharic"))
    expect(capturedInstance.stop).toHaveBeenCalled()
    expect(capturedInstance.updateOptions).toHaveBeenCalledWith({ lang: "am" })
  })
})