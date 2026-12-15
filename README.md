# Someday

**A letter. A little GNOT. A date worth waiting for.**

Someday is a time capsule you can actually leave on a blockchain without needing a company to keep the lights on. Write a note, pick the day it opens, and optionally attach some GNOT for the recipient. The realm holds both until then.

I built it for the small, human moments that most on-chain apps skip: a note to your future self, a birthday message you write three weeks early, a gift that arrives with the words instead of a separate transaction hash.

![Someday home](docs/screenshot-home.png)

## Try it

| | |
|---|---|
| **Web app** | [https://conradotobe.github.io/someday-/](https://conradotobe.github.io/someday-/) — mainnet, static, no build step, no backend |
| **Mainnet realm** | [gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday](https://gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday) |
| **Network** | Gno.land mainnet (`gnoland-1`) |
| **Onyx demo** | [Open the original testnet demo](https://conradotobe.github.io/someday-/?network=onyx) |
| **Demo video** | [Watch the 2:52 demo on YouTube](https://www.youtube.com/shorts/3iuDOsOZDQU) |

The web app talks directly to a Gno.land mainnet RPC node and Adena. There is no backend, indexer, analytics, or tracking. The original Onyx testnet experience remains available at `?network=onyx`; capsule links preserve the selected network.

## Deployment record

### Gno.land mainnet

- **Network:** Gno.land mainnet (`gnoland-1`)
- **Realm:** [gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday](https://gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday)
- **Deploy transaction:** `chW3sAKeYdJo7eCGQos9o1kS7BKp0VMZ/PHer3CHPZs=` (height 2,216,018)
- **Status:** live; passed GPAS at 2026-12-14 23:05:18 UTC

### Onyx testnet

- **Network:** Onyx testnet (`onyx-1`)
- **Realm:** [gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday](https://onyx.testnets.gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday)
- **Deploy transaction:** `5YHwT+Gzohxv4RiPt47+EjqHJuQ4dhdjmZl8AVd+aik=` (height 1,686,035)
- **Status:** live; passed the chain's package approval check
- **Demo:** the original seeded capsules and completed open-and-collect flows remain available in the app's Onyx mode

## Why a time capsule?

Blockchains are very good at one thing normal web apps are bad at: making a commitment that outlives the person who made it. A time capsule is a natural fit. It does not need a price oracle, a keeper network, or a token with a roadmap.

Someday also fits Gno particularly well. The realm has a readable `Render` page for people who find it in gnoweb, while the static app provides the nicer writing and reading experience. Both use the same on-chain state.

## What it does

- Seal a public letter for any `g1` address.
- Or encrypt the letter in your browser with a passphrase before it touches the chain.
- Choose an unlock time between five minutes and 100 years.
- Attach a GNOT gift. Only the recipient can collect it, and only after the unlock time.
- Cancel a still-locked capsule and reclaim the gift. Once the unlock time arrives, the sender cannot take it back.
- Browse recent capsules, an inbox, and a sent box. Every capsule gets a deterministic postmark generated from its on-chain data.
- Read the realm directly through gnoweb if you do not want to use the web app.

## Screens

| Write a letter | Capsule page |
|---|---|
| ![Write a letter](docs/screenshot-write.png) | ![Capsule page](docs/screenshot-capsule.png) |

## How it fits together

```text
Browser (static HTML/CSS/JS)
  ├─ reads:  RPC vm/qeval -> StatsJSON / RecentJSON / CapsuleJSON
  ├─ writes: Adena DoContract -> Seal / Open / Cancel
  └─ private letters: PBKDF2 + AES-256-GCM, encrypted before the call

Gno realm (realm/someday.gno)
  ├─ capsule records + recipient/sender indexes
  ├─ time and permission checks
  ├─ native ugnot escrow through chain/banker
  ├─ events for explorers and indexers
  └─ markdown gnoweb UI via Render()
```

There is no package dependency in the realm. The JSON encoder is small and lives in the realm because Gno's standard library intentionally does not include `encoding/json`.

## The rules, without the hand-waving

1. `Seal` is a direct-wallet call. It records the sender, recipient, unlock time, and optional ugnot from `unsafe.OriginSend()`.
2. Public letters are stored as plain text. The app hides them until the unlock time, but anyone reading raw chain state can see them earlier. This is a reveal ceremony, not access control.
3. Private letters are ciphertext. The realm cannot decrypt them, and neither can I.
4. `Open` requires the recipient's wallet and `block_time >= unlockAt`. It releases the gift and marks the capsule opened.
5. `Cancel` requires the sender's wallet and `block_time < unlockAt`. It refunds the gift.
6. There is no owner, admin, fee, pause switch, or upgrade key.

### What I deliberately did not pretend to solve

- **Metadata is public.** Sender, recipient, title, unlock time, and gift amount are visible in both modes.
- **A passphrase cannot be recovered.** There is no backdoor or support desk with a master key.
- **A private letter can be decrypted early by anyone who has the passphrase.** The unlock time governs the app and the gift; encryption governs the words. Share the passphrase separately.
- **No attachments yet.** A 4 KB letter is enough for the first version and keeps storage costs understandable.
- **No notifications.** A capsule does not email you. That would require a service, and the point of this version is that it does not need one.

## Security notes

The realm follows the payment pattern used by current Gno examples:

- It rejects indirect calls with `cur.Previous().IsUserCall()` before reading `unsafe.OriginSend()`. An intermediate realm or `maketx run` frame cannot present a send envelope as its own.
- It accepts only `ugnot`, rejects zero or negative amounts, and tracks the sum in `totalGifts`.
- It updates state before sending coins.
- It uses `banker.BankerTypeRealmSend` only inside `Open` and `Cancel`, after the caller and time checks.
- It has no loops over user-controlled unbounded data. Mailbox indexes are per address, and read helpers cap results at 50.
- The web app escapes all chain-provided strings and never inserts the passphrase or decrypted letter into HTML without escaping it.

A longer threat model is in [docs/SECURITY.md](docs/SECURITY.md).

## Tests

The suite covers the happy path and the edges I would actually worry about:

- capsule creation, indexes, and input limits
- direct-wallet and payment handling
- recipient-only opening and gift transfer
- sender-only cancellation and refund
- the exact unlock boundary
- no take-backs after unlock
- public-letter reveal timing
- private ciphertext never being dumped into `Render`
- JSON escaping, empty states, gnoweb pages, and mailboxes

```bash
cd realm
gno test -v ./...
gno lint ./...
```

Current result:

```text
=== RUN   TestSealCreatesCapsule
--- PASS: TestSealCreatesCapsule (0.00s)
=== RUN   TestSealTrimsAndRejectsBadInput
--- PASS: TestSealTrimsAndRejectsBadInput (0.00s)
=== RUN   TestSealAcceptsOnlyUgnot
--- PASS: TestSealAcceptsOnlyUgnot (0.00s)
=== RUN   TestOpenTransfersGift
--- PASS: TestOpenTransfersGift (0.00s)
=== RUN   TestOpenWithoutGift
--- PASS: TestOpenWithoutGift (0.00s)
=== RUN   TestCancelReturnsGift
--- PASS: TestCancelReturnsGift (0.00s)
=== RUN   TestSenderCannotCancelAfterUnlock
--- PASS: TestSenderCannotCancelAfterUnlock (0.00s)
=== RUN   TestPublicLetterWaitsForUnlock
--- PASS: TestPublicLetterWaitsForUnlock (0.00s)
=== RUN   TestPrivateCiphertextNeverRenders
--- PASS: TestPrivateCiphertextNeverRenders (0.00s)
=== RUN   TestReadHelpers
--- PASS: TestReadHelpers (0.00s)
=== RUN   TestRenderHomeAndMailbox
--- PASS: TestRenderHomeAndMailbox (0.00s)
PASS
ok      .	1.6s
```

## Run it locally

You need Git, Python 3, and the Gno toolchain. The helper script installs Gno v1.8.1 if it is missing, fetches the matching standard library, starts `gnodev`, and serves the app with a same-origin RPC proxy.

```bash
git clone https://github.com/conradotobe/someday-.git someday
cd someday
./scripts/dev.sh
```

Then open:

- Web app: http://localhost:8080
- gnoweb: http://localhost:8888/r/someday/someday
- RPC: http://localhost:26657

To seed demo capsules locally, use the key that `gnodev` prints on startup:

```bash
./scripts/seed.sh <local-key-name> gno.land/r/someday/someday
```

For a manual two-terminal setup, see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Deploy to Onyx

1. Install Gno and create a **testnet-only** key:
   ```bash
   gnokey add someday-demo
   gnokey list
   ```
2. Fund the address from [faucet.gno.land](https://faucet.gno.land) (select Onyx).
3. Deploy:
   ```bash
   ./scripts/deploy.sh someday-demo
   ```
   The script uses the address namespace (`gno.land/r/<your-address>/someday`), patches the module path and web config, runs tests, and broadcasts `addpkg`.
4. Seed the demo data:
   ```bash
   ./scripts/seed.sh someday-demo gno.land/r/<your-address>/someday
   ```
5. Serve `web/` from any static host, or open `web/index.html` through a local static server. Set the Onyx RPC and realm path in `web/config.js` if you did not use the deploy script.

## What comes next

The first version is intentionally small. The next useful steps are:

- a public security review and a community-seeded mainnet gallery
- a second realm that turns opened capsules into a public, opt-in gallery
- attachment hashes for letters that are too large to store on-chain
- recipient-side reminders through an opt-in indexer (never a requirement for opening)
- a small cross-realm API so another realm can send a capsule as a gift

## Deployment

Someday is live on Gno.land mainnet at [gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday](https://gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday), with the original testnet deployment preserved on Onyx. To deploy your own copy, follow the steps above. The deploy script defaults to Onyx, patches the address namespace, runs the test suite, and uploads the package. New packages are inert until the chain approver enables them; check the relevant GPAS page and wait for `live` before seeding.

## License

MIT. See [LICENSE](LICENSE).

Built with Gno, a text editor, and a soft spot for letters that arrive late on purpose.