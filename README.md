# Afri Web Project

A minimal static web UI for a Pidgin-language voice assistant demo. It records a short voice clip, sends it to a remote voice-processing endpoint, and shows/plays back the assistant response.

**Quick summary:** Open `index.html` in a browser (served or file://). Click the microphone, speak, then stop to send audio to the configured server. The assistant reply appears as text and audio.

## Files

- `index.html` — Main HTML structure and UI elements (chat container, mic button, status, audio player).
- `script.js` — All interactive logic: recording, WAV encoding, sending audio, rendering messages, and localStorage history.
- `styles.css` — Visual styling and responsive layout.

## How it works (high level)

- When the user clicks the microphone in the sidebar, the browser requests the microphone permission and starts capturing audio via the Web Audio API.
- Audio samples are collected into small Float32Array chunks while recording.
- When recording stops, the code converts the float samples to a WAV Blob (`exportWAV`) and sends it with `fetch` to the voice server (`sendAudio`).
- The server is expected to return an audio payload (audio file) and may include helpful headers (`X-Input-Text`, `X-Response-Text`) with transcribed and response texts — these are used to populate the chat bubbles.
- Chat history (messages with optional base64 audio) is saved to `localStorage` under the storage key so it persists across reloads.

## `script.js` — simplified explanation

Key pieces and what they do:

- `STORAGE_KEY` — localStorage key used for chat history. Change to clear or namespace stored data.
- DOM references: `micBtn`, `status`, `audioPlayer`, `chatBox`, `loader` — used to wire UI actions and feedback.
- Recording state: uses `AudioContext`, a `ScriptProcessor` to collect `Float32Array` audio chunks, and `recordedChunks` to store them.
- `blobToBase64(blob)` — helper that converts a Blob (audio) into a data URL string usable as an `audio.src`.
- `loadHistory()` / `saveHistory()` — load and persist `chatHistory` (array of {role, text, audioB64}). If localStorage fills, `saveHistory()` trims older entries.
- `renderMessage(role, text, audioB64)` — create and append a chat bubble to the UI. Assistant bubbles include a small replay button when `audioB64` is present.
- `appendMessage(role, text, audioB64)` — push to history, save, and render.
- `exportWAV(chunks, sampleRate)` — pack recorded Float32 samples into a WAV file Blob (PCM16), including RIFF headers.
- `sendAudio(blob)` — uploads the WAV as `FormData` to the server URL. On success it reads reply headers `X-Input-Text` and `X-Response-Text`, reads the response body as audio, converts it to base64, and appends both user and assistant messages to the chat. It also loads the assistant audio into the main player.
- `clearBtn` — clears history, stops audio, and removes stored data after confirmation.

Where to change behavior

- Server endpoint: edit the URL inside `sendAudio()` (search for `fetch("https://sirlaw-dev-afrihealth.hf.space/voice")`) to point to your backend.
- Recording parameters: the script uses a `ScriptProcessor` buffer size of `4096`. You can experiment with different sizes or migrate to `AudioWorklet` for lower-latency/modern code paths.
- Storage policy: the script attempts to save all messages. To limit size, modify `saveHistory()` to trim more aggressively.

## Running locally

Easier method — run a simple static server from the project folder:

```bash
python -m http.server 8000
# open http://localhost:8000 in your browser
```

Notes: The app contacts an external voice-processing endpoint by default. If you run locally without CORS support on your backend, you may see network/CORS errors in the console.

## Troubleshooting

- If the microphone doesn't start: check browser permission prompts and that the page is served via HTTPS or localhost (some browsers require secure context for `getUserMedia`).
- If no assistant reply appears: open DevTools Console — the script logs detailed server errors and response headers used to populate messages.
- Playback blocked: many browsers block autoplay; press the play button in the audio control when prompted.

## Contributing

If you'd like improvements, please open a PR or issue. Useful contributions:

- Add tests or CI for the recording/encoding pipeline.
- Swap `ScriptProcessor` to `AudioWorklet` for better performance.
- Add feature flags to switch between remote/local backends.

## License

No license is included. Add a `LICENSE` file to set terms.
