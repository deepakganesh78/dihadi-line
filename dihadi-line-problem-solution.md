# Dihadi Line: Problem Statement and Solution

*A voice-first prototype for daily-wage construction workers in India. Pilot languages: Hindi and mixed Hindi-English only. No other language is claimed until tested.*

---

## Problem Statement

Daily-wage construction workers in India are paid on a verbal promise: "650 a day, three days, I'll pay at the end." Nothing is written down. When pay is delayed, short, or denied, the worker has only memory against a contractor's, often in a city far from home, and often unable to read or write the forms that would make a claim.

This hurts in three ways:

- **Disputes are unwinnable.** Without dates, wages, or payments on record, helplines and unions have nothing concrete to act on.
- **Welfare access is blocked.** Schemes for construction workers usually ask for proof of work history, which verbal work never produces. Rules vary by state, so we make no promise about acceptance.
- **Typing and forms exclude the people who need them most.** Existing record-keeping apps assume literacy, quiet surroundings, and a standard language. Migrants who speak Bhojpuri, Odia, or Bengali and mix it with Hindi are poorly served.

**The core question:** can a worker keep a trustworthy record of a verbal deal, the days worked, and the payments received, using only their voice, on the phone they already have?

---

## Users

Daily-wage construction workers in India, including migrants who may speak Hindi, Bhojpuri, Odia or Bengali, sometimes mixing languages and using regional accents. They may have limited literacy and work in noisy places.

---

## Solution: Dihadi Line

A voice-first, mobile-friendly web prototype where the worker speaks and the app listens, repeats back, and saves only after the worker confirms.

### The core flow, end to end

1. **Speak the deal.** The app greets the worker: *"Namaste. Aaj ka kaam darj karein ya purana hisaab sunein?"* The worker says, for example, *"Gupta ji ke yahan chinai, 650 roz, teen din."* The app asks for any missing detail one at a time (employer name and phone number, work type, daily wage, expected days) and never guesses a wage or phone number.
2. **Read back and confirm.** The app reads the deal aloud with large text. It is saved only after the worker says "haan". Status: *employer confirmation pending*.
3. **Optional employer confirmation (simulated).** A simulated call plays the deal and takes "haan" or "nahin", with buttons to simulate each response. Only "haan" marks the deal confirmed. Otherwise it stays labelled as the worker's claim. Confirming the deal never confirms days worked.
4. **Log each evening.** "Aaj kaam ho gaya" logs a day. "Gupta ji ne 1,000 diye" logs a payment. Amounts are confirmed before saving.
5. **Know the balance.** "Mera hisaab" reads out days, payments, and balance. Example: 3 days × ₹650 − ₹1,000 = **₹950**.
6. **Share on the worker's terms.** A dated summary shows which details the employer confirmed. The worker can set a simulated reminder and share the summary with a union or labour helpline, only with their consent. Acceptance as welfare-board evidence depends on local rules; registration is not promised.

### Designed for noise, accents, and low literacy

- Large microphone button, spoken replies, and large-text transcripts that preserve mixed-language phrases.
- Names, numbers, and amounts are read back, with correction allowed before saving.
- Unclear speech gets: *"Mujhe theek se sunai nahin diya. Dobara boliye."* After two failed attempts, the app switches to large tap controls and manual entry.
- Records persist when the demo is reopened.
- Basic-phone calling experience is simulated, and every employer call and message is labelled a simulation.

### Trust and privacy principles

- Worker-only claims and employer-confirmed facts are always visibly different.
- The worker controls whether a summary is shared, and this is explained before recording.
- Consent is asked before simulated employer contact and before any sharing.
- Employer confirmation is optional, which limits retaliation risk. It is never recorded without the employer's explicit agreement.

---

## What It Depends On

| Dependency | Notes |
|---|---|
| Speech recognition and text-to-speech | Hindi and mixed Hindi-English accuracy in noisy conditions is the main technical risk. Tap fallbacks and read-back confirmation contain it. |
| A real employer-contact channel (IVR or SMS) | Needed for a live pilot. The prototype only simulates this. |
| A partner (local union or NGO) | For onboarding workers and handling shared summaries. |
| Repo requirements | Code must be public and run without secret keys, so use browser speech APIs or a documented mock mode by default. |

---

## Who Benefits and How We Would Know It Worked

**Who benefits:** Construction workers who agree to daily wages verbally, especially migrants and people who struggle with written forms. We would aim to pilot with 100 workers over three months through a local union or NGO. This is a target, not a projected result.

**What changes:** Today, a worker relies on memory when pay is delayed or disputed. With Dihadi Line, they can speak their agreed wage, record each day worked, and track payments, then share a dated summary with someone helping them resolve a dispute or apply for welfare. The summary does not guarantee payment or acceptance as official proof.

### Success targets (targets, not results)

- At least **60 of 100** workers record work on four or more weeks.
- At least **50 of 100** correctly explain their recorded balance when asked.
- With consent, compare workers' reported experience of tracking wages before and after the pilot.
- Record how often summaries helped resolve disputes.

**What the prototype can and cannot show:** The web prototype can test whether people understand and complete the voice flow. It cannot yet prove real-world outcomes.

### Launch plan

- **Phase 1 (weeks 1-4):** Test with 10-15 workers through a partner union or NGO. Measure task completion and where speech recognition fails.
- **Phase 2 (months 2-4):** Pilot with up to 100 workers over three months.

---

## Risks and Honest Limits

- **Retaliation or refusal.** Contractors may refuse to confirm deals or retaliate against workers who keep records. Employer confirmation stays optional, and worker-only claims are clearly labelled.
- **Data exposure.** Workers could be exposed if private information is shared without permission. Sharing is consent-gated, and nothing is shared by default.
- **Overclaiming.** A summary does not guarantee payment or welfare registration. Acceptance depends on local rules.
- **Language coverage.** Only Hindi and mixed Hindi-English are piloted. Bhojpuri, Odia, and Bengali are not claimed until tested.

---

## Suggested 3-Minute Demo Script

One continuous story:

1. Greeting and consent screen explaining the worker controls sharing.
2. A deal spoken in mixed Hindi-English: *"Gupta ji ke yahan chinai, 650 roz, teen din."*
3. A deliberate noisy failure that triggers the retry, then the large tap-control fallback.
4. Read-back and worker confirmation; status shows *employer confirmation pending*.
5. Simulated employer call and "haan"; status updates to confirmed (deal only, not days worked).
6. A day logged, then a ₹1,000 payment.
7. "Mera hisaab" reads out 3 days, ₹1,000 paid, balance ₹950.
8. End on the consent screen before sharing a dated summary.

The failure-and-recovery moment is what makes the demo believable.
