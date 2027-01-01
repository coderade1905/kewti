"use client"

import * as React from "react"
import { transliterate } from "./transliterate"
import { Download, Loader2, Mic, StopCircle } from "lucide-react"
import { KewtiSpell } from "../kewti-spell/component"
import { isTinyAsrSupported, TinyAsrRecognizer } from "./tinyasr"

const WAVE_BARS = [0.4, 0.75, 1, 0.85, 0.55]

export interface KewtiInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement> &
    React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "onChange"
> {
  variant?: "input" | "textarea"
  value?: string
  /** Callback for value changes (string based) - Recommended for custom state */
  onValueChange?: (value: string) => void
  /** Standard React change event - Recommended for libraries like react-hook-form */
  onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>
  /** Triggered on Enter (if input) or Enter without Shift (if textarea) */
  onSend?: (value: string) => void
  /** Styles applied to the outer container */
  className?: string
  /** Styles applied to the actual input/textarea element */
  inputClassName?: string
  defaultLanguage?: "am" | "en"
  showVoiceInput?: boolean
  /** Optional custom URL for the TinyASR Amharic model (.tzf.gz) */
  voiceModelUrl?: string
  /** Optional custom URL for the TinyASR English model (.tzf.gz) */
  englishVoiceModelUrl?: string
  /** When true, wraps the input with KewtiSpell */
  spellCheck?: boolean
}

export const KewtiInput = React.forwardRef<
  HTMLInputElement | HTMLTextAreaElement,
  KewtiInputProps
>(
  (
    {
      variant = "input",
      value,
      onValueChange,
      onChange,
      onSend,
      className = "",
      inputClassName = "",
      defaultLanguage = "am",
      style,
      disabled = false,
      onKeyDown,
      showVoiceInput = false,
      voiceModelUrl,
      englishVoiceModelUrl,
      spellCheck = false,
      ...props
    },
    ref
  ) => {
    // Controlled vs Uncontrolled seamlessly handled
    const [internalValue, setInternalValue] = React.useState(value || "")
    const isControlled = value !== undefined
    const currentValue = isControlled ? value : internalValue

    const [options, setOptions] = React.useState<string[]>([])
    const [selectedIndex, setSelectedIndex] = React.useState(0)
    const [language, setLanguage] = React.useState<"am" | "en">(defaultLanguage)
    const [speechSupported, setSpeechSupported] = React.useState(true)
    const [voiceStatus, setVoiceStatus] = React.useState<
      "idle" | "loading" | "listening" | "error"
    >("idle")
    const [loadStage, setLoadStage] = React.useState<"loading" | "downloading">(
      "loading"
    )
    const [modelProgress, setModelProgress] = React.useState<number | null>(null)
    const [audioLevel, setAudioLevel] = React.useState(0)
    const listening = voiceStatus === "listening"
    const isSpeaking = listening && audioLevel > 0.08
    const languageLabel = language === "am" ? "Amharic" : "English"

    const recognitionRef = React.useRef<TinyAsrRecognizer | null>(null)
    const inputRef = React.useRef<
      HTMLTextAreaElement | HTMLInputElement | null
    >(null)

    // Ref synchronization for external usage
    const setRefs = React.useCallback(
      (node: HTMLInputElement | HTMLTextAreaElement | null) => {
        inputRef.current = node
        if (typeof ref === "function") {
          ref(node)
        } else if (ref) {
          ref.current = node
        }
      },
      [ref]
    )

    const valueRef = React.useRef(currentValue)
    const textBeforeRecordingRef = React.useRef("")

    React.useEffect(() => {
      valueRef.current = currentValue
    }, [currentValue])

    const updateValue = (newValue: string) => {
      if (!isControlled) {
        setInternalValue(newValue)
      }
      onValueChange?.(newValue)
    }

    const updateValueRef = React.useRef(updateValue)
    React.useEffect(() => {
      updateValueRef.current = updateValue
    })

    // --- Cursor & scroll helpers ----------------------------------------
    const getSelectionStart = () => {
      const el = inputRef.current
      return el?.selectionStart ?? currentValue.length
    }

    const getTextBeforeCursor = () => currentValue.slice(0, getSelectionStart())
    const getTextAfterCursor = () => currentValue.slice(getSelectionStart())

    const scrollToEnd = React.useCallback(
      (el: HTMLInputElement | HTMLTextAreaElement | null) => {
        if (!el) return
        if (variant === "textarea") {
          el.scrollTop = el.scrollHeight
        } else {
          el.scrollLeft = el.scrollWidth
        }
        el.dispatchEvent(new Event("scroll"))
      },
      [variant]
    )

    const setInputValueRef = React.useRef<
      (
        nextValue: string,
        cursorPos?: number,
        shouldScrollToEnd?: boolean
      ) => void
    >(() => {})

    const suppressNextChangeRef = React.useRef(false)

    const setInputValue = (
      nextValue: string,
      cursorPos?: number,
      shouldScrollToEnd = false
    ) => {
      updateValue(nextValue)

      const el = inputRef.current
      if (!el) {
        onChange?.({
          target: { value: nextValue },
          currentTarget: { value: nextValue },
        } as unknown as React.ChangeEvent<
          HTMLTextAreaElement | HTMLInputElement
        >)
        return
      }

      const nativeSetter = Object.getOwnPropertyDescriptor(
        variant === "textarea"
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype,
        "value"
      )?.set

      nativeSetter?.call(el, nextValue)

      if (onChange) {
        onChange({
          target: el,
          currentTarget: el,
        } as unknown as React.ChangeEvent<
          HTMLTextAreaElement | HTMLInputElement
        >)
      } else {
        suppressNextChangeRef.current = true
        const nativeEvent = new Event("input", { bubbles: true })
        el.dispatchEvent(nativeEvent)
        suppressNextChangeRef.current = false
      }

      if (shouldScrollToEnd) {
        scrollToEnd(el)
      }

      if (cursorPos !== undefined || shouldScrollToEnd) {
        requestAnimationFrame(() => {
          if (cursorPos !== undefined) {
            try {
              el.setSelectionRange(cursorPos, cursorPos)
            } catch {
              // Ignore if element does not support selection ranges
            }
          }
          if (shouldScrollToEnd) {
            scrollToEnd(el)
          }
        })
      }
    }

    React.useEffect(() => {
      setInputValueRef.current = setInputValue
    })

    React.useEffect(() => {
      if (typeof window === "undefined") return

      if (!isTinyAsrSupported()) {
        setSpeechSupported(false)
        return
      }

      const recognizer = new TinyAsrRecognizer({
        lang: defaultLanguage,
        modelUrls: {
          ...(voiceModelUrl ? { am: voiceModelUrl } : {}),
          ...(englishVoiceModelUrl ? { en: englishVoiceModelUrl } : {}),
        },
        onStatusChange: (status) => {
          setVoiceStatus(status)
          if (status !== "loading") {
            setModelProgress(null)
            setLoadStage("loading")
          }
          if (status !== "listening") {
            setAudioLevel(0)
          }
        },
        onLoadStage: (stage) => {
          setLoadStage(stage)
          if (stage === "loading") {
            setModelProgress(null)
          }
        },
        onProgress: (loaded, total) => {
          if (total > 0) {
            setModelProgress(Math.round((loaded / total) * 100))
          }
        },
        onAudioLevel: (level) => {
          setAudioLevel((prev) => prev * 0.35 + level * 0.65)
        },
        onTranscript: (transcript) => {
          if (!transcript) return
          const prefix = textBeforeRecordingRef.current
          const newValue =
            prefix + (prefix && !prefix.endsWith(" ") ? " " : "") + transcript
          setInputValueRef.current(newValue, newValue.length, true)
        },
        onError: (err) => {
          console.error("TinyASR error:", err)
        },
      })

      recognitionRef.current = recognizer

      return () => {
        recognizer.destroy()
        recognitionRef.current = null
      }
    }, [voiceModelUrl, englishVoiceModelUrl])

    // Keep recognizer language in sync with the input language toggle
    React.useEffect(() => {
      recognitionRef.current?.updateOptions({ lang: language })
    }, [language])

    // Auto-expand logic for textarea + keep up with voice scrolling
    React.useEffect(() => {
      if (variant === "textarea" && inputRef.current) {
        const el = inputRef.current as HTMLTextAreaElement
        el.style.height = "auto"
        const newHeight = Math.min(el.scrollHeight, 120)
        el.style.height = `${newHeight}px`
        if (listening) {
          el.scrollTop = el.scrollHeight
        }
      }
    }, [currentValue, variant, listening])

    // Keep input/textarea scrolled to the latest spoken words
    React.useEffect(() => {
      if (!listening || !inputRef.current) return
      const el = inputRef.current
      scrollToEnd(el)
      const raf = requestAnimationFrame(() => scrollToEnd(el))
      return () => cancelAnimationFrame(raf)
    }, [currentValue, listening, scrollToEnd])

    const toggleRecording = async () => {
      const recognizer = recognitionRef.current
      if (!recognizer) return

      if (voiceStatus === "listening") {
        recognizer.stop()
      } else if (voiceStatus !== "loading") {
        textBeforeRecordingRef.current = valueRef.current
        try {
          await recognizer.start(language)
        } catch (err) {
          console.error("TinyASR start error:", err)
        }
      }
    }

    const getCurrentWord = (text: string) => text.match(/(\S+)$/)?.[0] || ""
    const replaceCurrentWord = (text: string, replacement: string) =>
      text.replace(/(\S+)$/, replacement)

    const applyOption = (opt: string) => {
      if (!opt) return
      const el = inputRef.current
      if (!el) return

      const textBeforeCursor = getTextBeforeCursor()
      const textAfterCursor = getTextAfterCursor()
      const currentWord = getCurrentWord(textBeforeCursor)
      const newWordWithSpace = opt + " "
      const newCursorPos =
        textBeforeCursor.length - currentWord.length + newWordWithSpace.length
      const nextValue =
        replaceCurrentWord(textBeforeCursor, newWordWithSpace) + textAfterCursor

      setInputValue(nextValue, newCursorPos)
      el.focus()

      setOptions([])
      setSelectedIndex(0)
    }

    const handleChange = (
      e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
    ) => {
      if (suppressNextChangeRef.current) {
        suppressNextChangeRef.current = false
        return
      }

      const newValue = e.target.value
      const cursor = e.target.selectionStart ?? newValue.length
      const hasOptions = options.length > 0

      if (hasOptions && /^[1-9]$/.test(newValue.slice(cursor - 1, cursor))) {
        const digit = newValue.slice(cursor - 1, cursor)
        const nextIdx = Math.min(Number(digit) - 1, options.length - 1)
        setSelectedIndex(nextIdx)

        const nextOption = options[nextIdx]
        if (nextOption) {
          const textBeforeDigit = newValue.slice(0, cursor - 1)
          const textAfterDigit = newValue.slice(cursor)
          const currentWord = getCurrentWord(textBeforeDigit)

          const cursorPos =
            textBeforeDigit.length - currentWord.length + nextOption.length
          const nextValue =
            replaceCurrentWord(textBeforeDigit, nextOption) + textAfterDigit

          setInputValue(nextValue, cursorPos)
        }
        e.preventDefault()
        return
      }

      updateValue(newValue)
      onChange?.(e)

      if (language !== "am") {
        setOptions([])
        return
      }

      setSelectedIndex(0)
      const textBeforeCursor = newValue.slice(0, cursor)
      const currentWord = getCurrentWord(textBeforeCursor)
      if (!currentWord.trim()) {
        setOptions([])
        return
      }

      const list = transliterate(currentWord)
      const unique = Array.from(new Set([...list, currentWord]))

      if (unique.length > 1) {
        setOptions(unique)
      } else {
        setOptions([])
      }
    }

    const handleKeyDown = (
      e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>
    ) => {
      const hasOptions = options.length > 0

      if (language === "am" && hasOptions) {
        if (e.key === " ") {
          e.preventDefault()
          const option = options[selectedIndex]
          if (option) applyOption(option)
          return
        }

        const isNext = e.key === "ArrowRight" || e.key === "ArrowDown"
        const isPrev = e.key === "ArrowLeft" || e.key === "ArrowUp"

        if (isNext || isPrev) {
          e.preventDefault()
          const step = isNext ? 1 : -1
          const nextIdx =
            (selectedIndex + step + options.length) % options.length
          setSelectedIndex(nextIdx)

          const nextOption = options[nextIdx]
          if (nextOption) {
            const textBeforeCursor = getTextBeforeCursor()
            const textAfterCursor = getTextAfterCursor()
            const currentWord = getCurrentWord(textBeforeCursor)

            const cursorPos =
              textBeforeCursor.length - currentWord.length + nextOption.length
            const nextValue =
              replaceCurrentWord(textBeforeCursor, nextOption) + textAfterCursor

            setInputValue(nextValue, cursorPos)
          }
          return
        }

        if (e.key === "Enter") {
          e.preventDefault()
          const option = options[selectedIndex]
          if (option) applyOption(option)
          return
        }
      }

      if (e.key === "Enter" && !hasOptions) {
        if (onSend && (variant === "input" || !e.shiftKey)) {
          e.preventDefault()
          if (currentValue.trim()) {
            onSend(currentValue)
          }
        }
      }

      onKeyDown?.(e)
    }

    const toggleLanguage = () => {
      if (voiceStatus === "listening") {
        recognitionRef.current?.stop()
      }
      setLanguage((prev) => (prev === "am" ? "en" : "am"))
      setOptions([])
      inputRef.current?.focus()
    }

    const containerClasses = [
      "relative flex w-full items-end gap-2 rounded-md border border-input bg-background px-2 py-1 shadow-sm transition-colors focus-within:ring-1 focus-within:ring-ring focus-within:outline-none disabled:cursor-not-allowed disabled:opacity-50",
      listening && "border-red-500/60 ring-1 ring-red-500/40",
      className,
    ]
      .filter(Boolean)
      .join(" ")

    const sharedClassNames = [
      "w-full flex-1 border-0 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-0 focus-visible:ring-0 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
      variant === "textarea"
        ? "min-h-[40px] w-full resize-none overflow-y-auto"
        : "h-10",
      inputClassName,
    ]
      .filter(Boolean)
      .join(" ")

    const ghostButtonClassNames =
      "inline-flex h-8 w-8 items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 shrink-0"

    // Underlying input or textarea element
    const inputElement =
      variant === "textarea" ? (
        <textarea
          ref={setRefs as React.Ref<HTMLTextAreaElement>}
          className={sharedClassNames}
          value={currentValue}
          onChange={
            handleChange as React.ChangeEventHandler<HTMLTextAreaElement>
          }
          onKeyDown={
            handleKeyDown as React.KeyboardEventHandler<HTMLTextAreaElement>
          }
          disabled={disabled}
          rows={1}
          {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <input
          ref={setRefs as React.Ref<HTMLInputElement>}
          className={sharedClassNames}
          type="text"
          value={currentValue}
          onChange={handleChange as React.ChangeEventHandler<HTMLInputElement>}
          onKeyDown={
            handleKeyDown as React.KeyboardEventHandler<HTMLInputElement>
          }
          disabled={disabled}
          {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
        />
      )

    return (
      <div className={containerClasses} style={style}>
        {voiceStatus === "loading" && (
          <div
            className="absolute right-2 left-2 z-50 animate-in rounded-xl border border-border/80 bg-popover/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur-sm fade-in slide-in-from-bottom-2"
            style={{ bottom: "calc(100% + 8px)" }}
            role="status"
            aria-live="polite"
            data-testid="voice-loading-indicator"
          >
            {loadStage === "downloading" ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500">
                      <Download className="h-3.5 w-3.5 animate-pulse" />
                    </span>
                    <div className="flex flex-col leading-tight">
                      <span className="font-medium text-popover-foreground">
                        Downloading {languageLabel} voice model
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        One-time download (~37 MB) · cached locally
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-orange-500 tabular-nums">
                    {modelProgress !== null ? `${modelProgress}%` : "0%"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-150"
                    style={{ width: `${Math.max(4, modelProgress ?? 4)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-popover-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-500" />
                  <span>Loading...</span>
                </div>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500/60"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </span>
              </div>
            )}
          </div>
        )}

        {listening && (
          <div
            className="absolute right-2 left-2 z-50 flex animate-in items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-popover px-3 py-2 text-xs shadow-lg fade-in slide-in-from-bottom-2"
            style={{ bottom: "calc(100% + 8px)" }}
            role="status"
            aria-live="polite"
            data-testid="voice-speaking-indicator"
          >
            <div className="flex items-center gap-2 font-medium text-popover-foreground">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
              <span>{isSpeaking ? "Speaking..." : "Listening..."}</span>
            </div>

            <div className="flex h-5 items-center gap-1" aria-hidden="true">
              {WAVE_BARS.map((weight, i) => {
                const level = Math.max(
                  0.15,
                  Math.min(1, audioLevel * weight * 1.25)
                )
                const heightPx = Math.round(4 + level * 16)
                return (
                  <span
                    key={i}
                    className={[
                      "w-1 rounded-full transition-all duration-75",
                      isSpeaking ? "bg-red-500" : "animate-pulse bg-red-400/60",
                    ].join(" ")}
                    style={{
                      height: `${heightPx}px`,
                      animationDelay: `${i * 120}ms`,
                    }}
                  />
                )
              })}
            </div>
          </div>
        )}

        {options.length > 0 && language === "am" && !listening && (
          <div
            className="absolute left-4 z-50 flex max-w-[calc(100%-2rem)] animate-in flex-wrap items-center gap-1 overflow-auto rounded-xl border bg-popover px-2 py-1.5 shadow-lg fade-in slide-in-from-bottom-2"
            style={{ bottom: "calc(100% + 8px)" }}
          >
            {options.map((opt, idx) => {
              const optionButtonClasses = [
                "rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
                idx === selectedIndex
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              ]
                .filter(Boolean)
                .join(" ")

              return (
                <div className="grid grid-rows-2" key={idx}>
                  <span className="flex justify-center text-xs text-zinc-400">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      applyOption(opt)
                      inputRef.current?.focus()
                    }}
                    className={optionButtonClasses}
                  >
                    <span>{opt}</span>
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <div className="mb-1 flex shrink-0 items-center justify-center">
          <button
            type="button"
            className={ghostButtonClassNames}
            onClick={toggleLanguage}
            disabled={disabled}
            title={
              language === "am" ? "Switch to English" : "Switch to Amharic"
            }
          >
            <span className="text-[10px] font-bold">
              {language === "am" ? "አማ" : "EN"}
            </span>
          </button>
        </div>

        {/* Conditionally wrap with KewtiSpell if spellCheck is enabled */}
        {spellCheck ? (
          <div className="relative w-full flex-1">
            <KewtiSpell>{inputElement}</KewtiSpell>
          </div>
        ) : (
          inputElement
        )}

        {speechSupported && (
          <div className="mb-1 flex shrink-0 items-center justify-center">
            <button
              type="button"
              onClick={toggleRecording}
              disabled={disabled || voiceStatus === "loading"}
              className={ghostButtonClassNames}
              style={{ display: showVoiceInput === true ? "flex" : "none" }}
              title={
                voiceStatus === "loading"
                  ? loadStage === "downloading"
                    ? `Downloading ${languageLabel} voice model${modelProgress !== null ? ` (${modelProgress}%)` : "..."}`
                    : "Loading..."
                  : listening
                    ? `Stop ${languageLabel} voice input`
                    : `Start ${languageLabel} voice input (TinyASR)`
              }
            >
              {voiceStatus === "loading" ? (
                <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
              ) : listening ? (
                <span className="relative flex items-center justify-center">
                  <span
                    className="pointer-events-none absolute inline-flex h-7 w-7 rounded-full bg-red-500/20 transition-transform duration-75"
                    style={{
                      transform: `scale(${1 + audioLevel * 0.45})`,
                    }}
                  />
                  <StopCircle className="relative h-5 w-5 animate-pulse text-red-500" />
                </span>
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          </div>
        )}
      </div>
    )
  }
)

KewtiInput.displayName = "KewtiInput"