# Student tutor configuration

Changing a coding assistant does not change the student tutor or owner report triage. The [quiz](src/app/components/QuizInterface.tsx) provides context to [useHintSystem](src/app/hooks/useHintSystem.ts). Sending a message invokes the authenticated POST handler at [api/hint.ts](api/hint.ts). The response contains text and source. Check the [chat panel](src/app/components/AIChatPanel.tsx) for rendering and error states. This flow does not require two wrong attempts.

## Read the configuration without exposing secrets

The handler uses HINT_AI_PROVIDER if configured. Otherwise detectProvider chooses the first configured key in the order below, then static. An unknown explicit provider selects static. Static replies still use the server route. Model defaults and retirement handling live in the adapters. Check them directly before changing configuration.

| Provider | Server key name | Model override |
| --- | --- | --- |
| groq | GROQ_API_KEY | GROQ_HINT_MODEL |
| openai | OPENAI_API_KEY | OPENAI_HINT_MODEL |
| google or gemini | GOOGLE_GENAI_API_KEY | GOOGLE_HINT_MODEL |
| nvidia or nim | NVIDIA_API_KEY | NVIDIA_HINT_MODEL |
| static | none | none |

Keep keys on the server. Check authorization, quota and allowed data before any approved live test. Historical [migration notes](docs/AI_TUTOR_MODEL_MIGRATION.md) do not establish which model is deployed today. The existing telemetry uses NVIDIA-specific fallback labels, so do not infer the resolved model from those logs alone.

[Report triage](server/triage-provider.ts) uses TRIAGE_CLASSIFIER_MODEL and TRIAGE_MEDICAL_MODEL separately. It has its own permissions, review steps and costs. No coding task implicitly authorizes provider calls or account changes.

## Local checks

Run `npm test -- src/app/hooks/useHintSystem.test.ts src/app/components/AIChatPanel.test.tsx src/test/reports/groq-tutor.test.ts src/test/reports/nvidia-model.test.ts src/test/reports/provider-response.test.ts src/test/reports/api-security-fixes.test.ts`. Mocked results establish local behavior only. Confirm live availability separately when authorized.
