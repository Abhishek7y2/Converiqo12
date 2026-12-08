# CONVERIQO ENTERPRISE — AI CHATBOT ARCHITECTURE AUDIT
**Module Name:** Converiqo AI Chatbot & Conversational Inference  
**Auditor:** Principal Enterprise Architect & AI/ML Specialist  
**Audit Date:** November 25, 2026  
**Status:** Voice & Playground Functional / WhatsApp Bot Decoupled  

---

## 1. Executive Summary

The AI Chatbot pipeline is architected around full-duplex conversational reasoning combining Large Language Model inference (OpenAI GPT-4o, Anthropic Claude 3.5, and Sarvam 105B Indic) with sub-second neural Text-to-Speech synthesis.

The primary live chatbot engine operates through `POST /api/v1/voice/playground/chat`, where incoming user utterances are dynamically formatted with tenant identity, caller contact details, and grounded RAG knowledge context. However, the WhatsApp channel does not currently route inbound messages to this LLM chatbot loop automatically, and the web FAQ bot service (`faqAiBotService.ts`) references a deprecated `/api/v1/faq-ai` route.

---

## 2. End-to-End Chatbot Data Flow

```
User Message ("Ajay here, looking for a 3BHK")
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ HTTP POST /api/v1/voice/playground/chat                │
│ Controller: voiceAgentController.playgroundChat        │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Context Assembly & Customer Identification             │
│ - Phone Match: Looks up Contact / Lead in PostgreSQL  │
│ - Hydrates {{contact.name}}, {{lead.company}}          │
│ - Injects Grounded Knowledge Base Delimiters           │
│ - Strips Control Characters & Checks Prompt Injection   │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Conversational LLM Inference Engine                   │
│ sarvamVoiceService.generateChatReply()                 │
│ (System Prompt + History + Temperature Clamping)       │
└─────────────────────┬──────────────────────────────────┘
                      │ Clean Reply Text
                      ▼
┌────────────────────────────────────────────────────────┐
│ Neural Speech Synthesis (Sarvam TTS / Cartesia)       │
│ sarvamVoiceService.synthesizeSpeech()                  │
│ Converts text to sub-second Base64 audio/wav           │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Client Response Payload                                │
│ { reply, audioBase64, latency: { llmMs, ttsMs } }      │
└────────────────────────────────────────────────────────┘
```

---

## 3. Context Management & Memory Evaluation

1. **Customer Identification:**
   - [agent.service.ts#L502-L532](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/agent.service.ts#L502-L532) inspects `callerPhone`. It queries `prisma.contact` first, falling back to `prisma.lead`.
   - Hydrates `mergedVariables.contact` (`name`, `email`, `phone`) and `mergedVariables.lead` (`company`, `status`, `score`).
2. **Conversation Memory:**
   - Passed via the `history` array: `Array<{ role: 'user' | 'assistant'; content: string }>`.
   - In-memory conversation state maintained on the client session.
   - Long-term memory persisted as `LeadActivity` records upon call conclusion.
3. **Hallucination & Prompt Injection Control:**
   - Untrusted RAG knowledge blocks are strictly quarantined using provenance wrappers:
     `[Document 1: Brochure.pdf | Page: 3]` to enforce grounding.
   - [prompt-binder.ts#L22](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/prompt-binder.ts#L22) catches jailbreak attempts and wraps them in `[USER_VALUE_QUOTED: "..."]`.

---

## 4. Cross-Channel Chatbot Disconnects

| Channel | Interface / View | Backend Controller | LLM Status | Audit Verdict |
| :--- | :--- | :--- | :---: | :--- |
| **Voice Playground** | `/voice/playground` | `agent.controller.ts:playgroundChat` | GPT-4o / Sarvam 105B | **VERIFIED OPERATIONAL** |
| **Agent Studio Simulator** | `/voice/agents/[id]` | `agent.controller.ts:playgroundChat` | GPT-4o / Sarvam 105B | **VERIFIED OPERATIONAL** |
| **Session Chat** | `/voice/chats/session/[id]` | Client-side Web Speech + Synthesis | SpeechSynthesis Fallback | **PARTIALLY CONNECTED** |
| **WhatsApp Chatbot** | `/whatsapp/inbox` | `whatsapp-webhook.service.ts` | Disconnected | **NO LLM AUTO-REPLY LOOP** |
| **Web FAQ Bot** | `faqAiBotService.ts` | Calls `/api/v1/faq-ai` | 404 Not Found | **DEAD CODE / DISCONNECTED** |

---

## 5. Scoring & Readiness

* **Chatbot Core Inference Engine:** **92 / 100** (Full-duplex Sarvam + LLM sub-second pipeline verified).
* **Cross-Channel Chatbot Routing:** **52 / 100** (WhatsApp and Web FAQ bot disconnected from the central engine).
* **Overall AI Chatbot Score:** **72 / 100**
