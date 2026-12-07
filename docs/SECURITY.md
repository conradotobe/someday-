# Someday threat model

This is a small testnet realm, but the money-handling rules are meant to be taken seriously. This document is here so a reviewer can attack the design rather than guess at it.

## Assets

- ugnot held by the realm for unopened capsules
- the recipient's exclusive right to collect a gift after the unlock time
- the sender's right to cancel before the unlock time
- the confidentiality of private-letter ciphertext (not the confidentiality of metadata)

## Trust assumptions

- Gno's realm boundary and `cur.Previous()` report the actual caller.
- `chain/banker` only moves coins when the realm authorizes the send.
- The RPC node and browser are not malicious. A malicious RPC could lie to the UI; a malicious browser extension could steal a passphrase.
- The user verifies the recipient address and unlock time in Adena before signing.

## Attack paths considered

### Fake payment through an intermediate realm

`unsafe.OriginSend()` describes coins that reached this realm only for a direct user call. `directCaller` rejects calls where `cur.Previous().IsUserCall()` is false. This prevents a contract or `maketx run` frame from presenting an unrelated send envelope as payment.

### Wrong denom or amount

`originUgnot` accepts only positive `ugnot` coins and sums them. A non-ugnot coin panics the transaction. `gift > MaxGiftUgnot` is rejected. State changes and emitted events roll back with the transaction.

### Recipient impersonation

`Open` compares `cur.Previous().Address()` with `c.Recipient`. A different wallet, realm, or run script cannot collect the gift.

### Sender rug pull at unlock

`Cancel` requires both the sender and `now < UnlockAt`. At the boundary, cancellation stops. `Open` remains available to the recipient indefinitely.

### Double open or double cancel

Both functions reject a capsule that is already opened or canceled. The gift accounting is changed once, before the bank send. A second call cannot pass the status check.

### Reentrancy

There are no callbacks into external code. `banker.SendCoins` is the only outbound operation, and it happens after the capsule status and `totalGifts` are updated. There is no user-provided package call.

### State or query abuse

- Title and payload are length-bounded.
- Recent, inbox, and outbox reads cap at 50 entries.
- No function iterates over the entire global capsule map.
- IDs are sequential and never reused.
- Rendering one capsule is constant work.

### Web injection

All chain-provided strings are HTML-escaped in the web app. The gnoweb renderer escapes Markdown control characters and never emits private ciphertext. The app does not use `eval`, inline event handlers, remote scripts, or third-party analytics.

### Passphrase theft or loss

The passphrase stays in the browser. It is not sent to the RPC, stored in localStorage, or included in a URL. PBKDF2 uses 210,000 iterations and a random 16-byte salt; AES-GCM uses a random 12-byte IV. Losing the passphrase loses the letter. A weak passphrase can be brute-forced from public ciphertext, so the UI asks for at least eight characters; longer is better.

## Known limitations

- `block time` is used for unlock decisions. A validator can nudge timestamps within the chain's consensus bounds; do not use this realm for second-critical settlement.
- Public letters are not private before unlock. The UI delay is only a social convention.
- The realm has no recovery path for a lost recipient key or a lost passphrase.
- `totalGifts` tracks gifts, not arbitrary coins sent directly to the realm address. Donated coins are not assigned to any capsule.
- Onyx is a testnet. The deployment and the web app should not be used for valuable assets without a separate review and a mainnet deployment.

## Invariant worth checking

For all capsules, the sum of `Gift` for capsules whose status is `sealed` should equal `totalGifts`. After each `Open` or `Cancel`, that capsule leaves the sealed set and the same amount is subtracted. The tests exercise both transitions.