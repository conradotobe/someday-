# Two-minute demo script

Record at 1080p. Keep the wallet and the browser side by side. Use the Onyx deployment at `https://conradotobe.github.io/someday-/?network=onyx`, not localhost, unless you are explicitly showing the local developer flow. The whole thing should feel like one continuous story, not a tour of every button.

## 0:00–0:15 — The hook

**Show:** the Someday home page.

**Say:**

> “Most apps want your attention right now. Someday is for something you want to say later. It’s a time capsule on Gno.land: a letter, an unlock date, and optionally a little GNOT.”

## 0:15–0:45 — Write the letter

**Show:** click **Write a letter**. Use the 5-minute demo option, enter the recipient, a title, and a short note. Attach 0.25 GNOT.

**Say:**

> “I’m writing this to my future self. I’ll give it five minutes so you don’t have to wait a year for the demo. The gift is locked in the realm too, and only this recipient can collect it.”

## 0:45–1:05 — Private mode and the wallet call

**Show:** switch to **Private · encrypted**, type a passphrase, seal the capsule, and approve it in Adena.

**Say:**

> “For a private letter, the browser encrypts the words before the transaction is signed. Only ciphertext goes on-chain. The passphrase never leaves this page, so there’s no reset button — and no server that can read the letter.”

## 1:05–1:25 — Prove it is real

**Show:** the transaction in Adena, then the realm on gnoweb. Open the gnoweb capsule page and the `CapsuleSealed` event.

**Say:**

> “This isn’t a mockup. The capsule is in the realm, the gift is in escrow, and the unlock rule is in the contract. Gnoweb can read the same state without my web app.”

## 1:25–1:45 — The unlock boundary

**Show:** the capsule page. If the five minutes are not up, show the countdown and explain; cut to the already-seeded capsule that is ready.

**Say:**

> “Before the unlock time, the recipient can’t open it and the gift can’t move. I can cancel before then, but once the time arrives, that door closes. The recipient can open it whenever they come back.”

## 1:45–2:00 — Open and collect

**Show:** connect the recipient wallet, click **Open & collect**, approve, and show the gift and opened state.

**Say:**

> “That’s the whole product. A small human ritual, with the rules written where everyone can check them. Someday: some things are worth waiting for.”

## Recording checklist

- [ ] The Onyx realm has at least two capsules, one ready to open.
- [ ] Both wallets are funded and already connected to the site.
- [ ] The private passphrase is short enough to type on camera but not reused anywhere.
- [ ] Browser zoom is 100%, notifications are off, and no seed phrase is visible.
- [ ] The video is under three minutes and the link is viewable without login.