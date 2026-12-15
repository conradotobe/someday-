# DoraHacks submission draft

Mainnet deployment link: https://gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday
Mainnet realm or package path: gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday

Copy these fields into DoraHacks with the two mainnet lines at the top of Details. Keep the project name as **Someday** — it does not start with “Gno”.

## One-liner

Someday is a time capsule on Gno.land: write a letter, choose when it opens, and attach a GNOT gift that only the recipient can collect.

## Short description

Most on-chain apps are built for right now. Someday is built for later.

It lets you seal a letter for any Gno address, choose an unlock time from five minutes to 100 years, and optionally attach GNOT. Public letters become readable at the unlock time. Private letters are encrypted in the browser before the transaction, so only ciphertext reaches the chain. The recipient opens the capsule with their wallet and collects the gift; the sender can cancel before the unlock, but cannot take it back afterward.

The realm has no admin, fee, pause switch, or upgrade key. The web app is static, has no backend, and can read the realm directly through gnoweb. It includes native GNOT escrow, on-chain events, recipient/sender indexes, a markdown gnoweb UI, and a tested set of read helpers.

## What makes it different

Someday is not another task board or escrow dashboard. It is a small consumer ritual that only makes sense on a chain that can keep a promise: a note to a future self, a birthday message written early, a gift that arrives with the words. The same realm is usable from a polished browser app and from plain gnoweb, with no indexer in between.

## Technical notes

- Gno v1.8.1 realm with direct-wallet payment checks and native ugnot escrow
- 11 tests covering permissions, gift transfer, refunds, time boundaries, privacy rendering, JSON, and gnoweb pages
- Browser-side PBKDF2 + AES-256-GCM for private letters
- No realm package dependencies and no unbounded global iteration
- Static HTML/CSS/JS app using Adena and `vm/qeval`; no backend or tracking

## Links

- Mainnet gnoweb realm: https://gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday
- Mainnet web app: https://conradotobe.github.io/someday-/
- Onyx testnet realm: https://onyx.testnets.gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday
- Onyx demo mode: https://conradotobe.github.io/someday-/?network=onyx
- Public repository: https://github.com/conradotobe/someday-
- Demo video: https://www.youtube.com/shorts/3iuDOsOZDQU

## Suggested tags

Gno.land, Social, Consumer, Time Capsule, Privacy, GNOT

## Live deployment

The realm is live on **Gno.land mainnet** at `gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday`. Deploy transaction: `chW3sAKeYdJo7eCGQos9o1kS7BKp0VMZ/PHer3CHPZs=` at height 2,216,018; GPAS passed at 2026-12-14 23:05:18 UTC.

The original Onyx testnet deployment remains available for the seeded demo. Use the app's `?network=onyx` mode for testnet capsules; the default app and the mainnet links above are for Gno.land mainnet.

## Team

Solo build.
