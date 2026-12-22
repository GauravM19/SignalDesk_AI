# Check the AI service without a model call

The dashboard's **AI service connection** panel has an explicit **Check AI
service** action. It calls the existing Node `/health` route, validates its service
identity and configured mode, and shows demo, Gemini or OpenAI configuration.
There is no check on page load, polling, automatic retry, question submission or
model invocation. Provider keys are not read by this frontend component.

This proves only that the expected HTTP service responded at that moment. A
configured mode does **not** prove valid credentials, model permissions, remaining
free allowance, billing state, provider availability or a successful answer.
Those require separate checks. The UI keeps this limitation beside the action.

Reads are no-store, bounded by a five-second request/body deadline and explicitly
cancellable. Another check clears old mode first; navigation suppresses stale
results. Extra response metadata is ignored, and network/server errors use local
guidance rather than exposing upstream bodies. No URL, source text or user
question is included in the status request.

Tests cover wire shape, all supported modes, malformed/wrong-service responses,
safe failures, cancellation and static component integration. They do not call a
live model or validate a private key, real quota, visual layout or browser CORS.
