# Gemini Signature Filter

[Русский](README.md)

A small client-side SillyTavern extension that removes stored encrypted Gemini thought signatures from standard outgoing Chat Completion requests.

## Installation

Open Extensions → Install extension and paste:

```text
https://github.com/Gerodot535/st-gemini-signature-filter
```

Reload SillyTavern. Open Gemini Signature Filter in extension settings. Filtering is enabled by default; the current interface is in Russian.

Hosted installations must allow third-party extensions. No ZIP installation, Termux, or access to config.yaml is required. The installed extension also works in an iPhone browser.

## Behavior

- Removes signature metadata from outgoing Gemini assistant messages and tool calls, plus encrypted `reasoning.encrypted` entries.
- Leaves stored history, message text, plaintext reasoning, presets, and tool arguments unchanged.
- New responses may still contain signatures. They are removed from the next standard outgoing request.
- The toggle is stored in user extension settings. It does not change the shared server configuration.
- Reports removed fields and characters only. It does not display signatures or claim to count tokens.

## Compatibility

Built against the SillyTavern 1.19.0 staging client API, with 23 synthetic checks. Uses the standard `CHAT_COMPLETION_SETTINGS_READY` event; it does not override global fetch.

Supports standard Google AI Studio, Vertex AI, OpenRouter, and compatible connections with Gemini in the model name. Separate requests made directly by other extensions may bypass this event.

Some models and providers require authentic signatures for tool calls or image requests. Disable the filter if such a request fails. The server may add a short validator bypass marker when a signature is absent.

Smaller request payloads do not guarantee proportional context or billing savings. Providers and proxies may account for signatures differently. Model thinking itself remains enabled.

## Author

Gerodot535. Beta 0.1.0-beta.1.
