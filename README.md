# super-trump-furlas <a name="super-trump-furlas"></a>

> A serverless, two-player Top Trumps card game for React Native, built on [Autopass][autopass] and `pear-mobile`

Two friends build one shared deck of custom cards, then play it round by round. There is no server: every game is its own Autopass vault, replicated peer to peer, and the vault is the only source of truth for the game state.

- [The app](#the-app)
- [How it uses Autopass](#autopass-usage)
- [Worker protocol](#worker-protocol)
- [DECISIONS](#decisions)
- [Running it](#running)
- [Updates and releases](#version-management)
- [Troubleshooting](#troubleshooting)

## The app <a name="the-app"></a>

| Step           | Screen                | What happens                                                                                                                                                                          |
| -------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start          | **New game**          | Name the game and yourself, then pick a role for the invite you are about to send (`player` or `viewer`). The worker creates a fresh vault and an invite                              |
| Build the deck | **Create cards**      | Both players add cards (name + points) to one shared deck. Cards are single records, so two people adding at once never overwrite each other. You can remove only the cards you added |
| Invite         | **Invite**            | Share the invite link. When a friend pairs, a 6-character check code appears; confirm it matches theirs, or reject them                                                               |
| Join           | **Join game**         | Paste an invite and a display name. Pairing times out after two minutes                                                                                                               |
| Play           | **Play** → **Reveal** | Each round both players pick a card (a pick can be withdrawn until the opponent has picked). Once both picks exist the round is sealed and the reveal screen shows who won            |
| Finish         | **Game over**         | Final score once every card has been played                                                                                                                                           |
| Home           | **Games**             | Every vault on the device as a list with score, opponent and result. Leaving a game closes and deletes its vault on this device                                                       |

A `viewer` joins read-only: they watch the deck and the rounds replicate in but cannot add cards or pick.

> `DECK_SIZE` in `src/hooks/useGames.ts` is currently `3` for debugging; the intended value is `10`.

### Why build a game

A password or notes app is a single-user store with sync bolted on. A turn-based game is the opposite: the _shared_ state is the product, both sides must agree on it without a referee, and each side writes only its own records. That is exactly what a multi-writer, serverless key/value store is good at, so the game is a direct test of the Autopass model rather than a skin over it. It also makes the trust questions concrete: you really do need to know who you are playing against.

## How it uses Autopass <a name="autopass-usage"></a>

One vault per game. Everything the UI shows is derived from the vault's records:

| Record key                 | Written by  | Meaning                                                                     |
| -------------------------- | ----------- | --------------------------------------------------------------------------- |
| `game`                     | host        | Game name, host name, host writer key, creation time                        |
| `player:<writerKey>`       | guest       | Guest display name (written after pairing)                                  |
| `card:<id>`                | any player  | One deck card. The deck is the first `DECK_SIZE` cards sorted by id         |
| `pick:<round>:<writerKey>` | each player | The card id a player picked for a round                                     |
| `hand:<writerKey>`         | host        | Legacy single-hand record, still read for games made before the shared deck |

API use:

- **Add / remove**: `pass.add(key, value, file?)`, `pass.remove(key)` (cards, picks, and withdrawing a pick before the opponent picks)
- **List + live updates**: `pass.list()` and `pass.on('update', …)`. On every update the worker re-reads all vaults and pushes the full state to the UI, which derives the score, rounds and deck with pure functions in `src/utils/` (`play.ts`, `deck.ts`, `gameCard.ts`)
- **Pairing**: `pass.createInvite({ readOnly })` and `Autopass.pair(store, invite, { name })`
- **Writers**: `pass.listWriters()` for the player list, `pass.removeWriter()` to remove a distrusted player
- **Files**: `add(key, value, file)` and a `getFile` request are supported by the worker (the file is base64 over the pipe and never included in the `games` push)

Records come from another device, so every parser in `src/utils/` treats them as untrusted: malformed JSON or wrongly typed fields are skipped instead of crashing the screen.

## Worker protocol <a name="worker-protocol"></a>

The Bare worklet (`workers/main.js`) owns everything that touches the network or disk. React Native owns presentation and the rules of the game. They talk over a `FramedStream` pipe carrying JSON objects with a `type`.

**App → worker**

| `type`                           | Fields                                         | Effect                                                                            |
| -------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `createGame`                     | `ref`, `name`, `playerName`, `cards?`, `role?` | New vault, writes `game`, replies `gameCreated` with an invite                    |
| `createInvite`                   | `ref`, `gameId`, `role`                        | Replaces the open invite with one for the given role                              |
| `join`                           | `invite`, `playerName`                         | Pairs into a vault (2 min timeout), then writes `player:<key>`                    |
| `add` / `remove`                 | `gameId`, `key`, `value`, `file?`, `ref?`      | Vault write; with a `ref`, replies `done`                                         |
| `getFile`                        | `gameId`, `key`                                | Replies `file` with base64 data                                                   |
| `confirmPlayer` / `rejectPlayer` | `gameId`, `writerKey`                          | Records "codes match" locally, or removes the writer / marks the game compromised |
| `leaveGame`                      | `gameId`, `ref?`                               | Closes and deletes the vault on this device; with a `ref`, replies `done`         |
| `applyUpdate`                    | –                                              | Applies a pending OTA update                                                      |

**Worker → app**

| `type`                   | Payload                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `games`                  | Every game: `id`, `writerKey`, `hostKey`, `writable`, `compromised`, `players[]`, `entries[]` (`hasFile`, no bytes) |
| `joining`                | `active`                                                                                                            |
| `gameCreated` / `invite` | `ref`, `invite` (and `id` / `gameId`); the UI matches replies by `ref`                                              |
| `done`                   | `ref`, `action`: the `add`, `remove` or `leaveGame` carrying that `ref` succeeded                                   |
| `file`                   | `gameId`, `key`, `data`                                                                                             |
| `update`                 | `status`: `updating`, `updated`, `incompatible`, `applied`, `failed`                                                |
| `error`                  | `action`, `message`, and `ref` when the failed request carried one                                                  |

Requests run in arrival order so a read sees earlier writes. `join` is the exception: it can take minutes, so it waits for earlier requests but nothing queues behind it. Requests sent without a `ref` get no `done`, which is how the picks in a round stay out of the card toasts. `useWorker` tracks each `add`, `remove` and `leaveGame` sent with a `ref` in `results` (`pending`, then `done` or `error`), and their errors go there rather than to the shared `error`. Every failure becomes an `error` frame naming the action that failed and its `ref`, and one broken vault at boot is reported without stopping the others from opening.

## DECISIONS <a name="decisions"></a>

### 1. Pairing and trust

**The question.** When a user creates or accepts an invite, how do they know who they are pairing with, and how should read-only vs writer access be presented?

**Options considered**

1. **Trust the invite.** Whoever holds the link gets in. Simple, and what most apps do. But an invite is a bearer token: if it leaks into a group chat, a stranger becomes a writer in your game, and nobody can tell.
2. **Trust the display name.** Show the joiner's name. Rejected: the name is self-asserted, so anybody can claim to be "Dad".
3. **Out-of-band code check.** Both devices derive the same short code from the two writer keys; the players compare it over a channel they already trust (a call, in person) before the game proceeds.
4. **Pre-shared passphrase or QR in person.** Strongest, but removes the point of an invite you can send remotely.

**What I chose: option 3.** `workers/verifyCode.js` hashes the host key and the joiner's writer key (sorted, so both sides get the same result) with a domain-separation context and renders 30 bits as 6 Crockford base32 characters, shown as `4F7 · K2Q`. The alphabet drops I, L, O and U so a code read aloud is hard to mishear. The host reads the key from `pass.listWriters()`, which is written from the authenticated pairing handshake, and never from the self-asserted `player:<key>` record. Confirmation is stored in a device-local file, so it is never replicated into the vault and a peer cannot forge it.

If the codes differ, **"They don't"** does two things depending on who you are. The host removes the writer (`removeWriter`). A viewer was never added to the base, so there is nothing to remove, and a guest cannot evict the host; in both cases the game is marked **compromised** locally and the only action left is to leave it.

Roles are chosen _before_ the invite exists (`readOnly` is baked into it), shown as a picker on New game and switchable on the Invite screen, and a read-only player carries a `viewer` badge on the home list.

**What I gave up**

- 30 bits is not a cryptographic fingerprint. It defends against an interloper who has to guess in one attempt, not an attacker who can grind for a colliding key pair offline. It is a social check that is cheap for the humans, not a replacement for verifying the full key.
- Verification is voluntary and per device. Nothing stops a player from tapping "Match" without comparing, and the other device cannot tell.
- A rejected viewer cannot be evicted by the host from the base, only avoided.

**What would change my mind.** If invites were commonly shared in public channels, I would add a one-time, host-approved join (the host must accept before the guest can write) instead of relying on after-the-fact comparison. If users skipped the check in practice, I would make play inert until it was confirmed rather than just prompting.

### 2. The worker boundary

**The question.** What belongs in the Bare worker vs the React Native UI, and what does the message protocol look like?

**Options considered**

1. **Thin worker, rich UI.** Worker exposes raw Autopass calls; the UI owns everything else.
2. **Fat worker.** The worker also knows the game: scores, rounds, who may pick, and pushes ready-made view models.
3. **Worker as storage and trust boundary only.** The worker owns I/O, keys, pairing and anything that must not leak to the UI; the UI owns interpretation of records.

**What I chose: option 3.**

In the worker:

- Corestore directories and file locks, vault lifecycle, and the list of open games (`game-vaults` core)
- Pairing, invites, the timeout, and the authenticated writer list
- Verification codes and the _device-local_ flags (confirmed players, compromised games, vaults left), which must never replicate into the vault
- File bytes, which are only sent on demand

In React Native:

- Game rules: deck selection, rounds, scoring, winner (`src/utils/play.ts`, `deck.ts`, `gameCard.ts`)
- All state shown on screen, held in one zustand store (`useWorker`)

Protocol principles: JSON frames with a `type`; the worker pushes **full state** (`games`) on every vault `update`, and the UI never asks for a diff, so a missed message cannot leave the screen out of step. Bursts of updates are coalesced into one push. Requests are serialized in arrival order. Reply messages that answer a request carry a client-chosen `ref`, so concurrent screens cannot read each other's reply. Errors always say which action failed, and which request when it carried a `ref`.

**What I gave up**

- Full-state pushes are `O(all entries)` on every update. Fine for a three-to-ten card game, but it would need diffs or paging for a large vault.
- Game rules live in the UI, so an old client and a new client could disagree on a score if the rules change. A worker-side rules version in the `game` record would be needed.
- Two players could briefly see different scores while a replica catches up. The UI treats the vault as eventually consistent and does not claim a round is final until both picks exist.
- `src/types.d.ts` hand-declares the pipe types, so the protocol is typed on the UI side only and nothing checks the worker against it at build time.

**What would change my mind.** If a second client (a desktop app, a bot) needed to play, I would move scoring into a shared module used by both sides, or into the worker, so the rules exist once. If vaults got large, I would switch from full pushes to per-game or diffed updates.

## Running it <a name="running"></a>

Built with [Expo][expo] SDK 55 from the [`hello-pear-react-native`][hello-pear-react-native] template. Needs Node >= 20.19.4, and for iOS Xcode >= 26.2 (iOS 15.1+) or for Android API 29+.

```sh
npm install
npm run bundle:bare   # builds src/worker.bundle.js, required before the first run
npm run ios           # or: npm run android
npm test              # prettier, lunte and jest; also runs in CI
```

- **Rebuild the worker by hand.** Rerun `npm run bundle:bare` after changing `workers/` or a package the worker imports. Nothing does it automatically, and the app keeps running the old worker.
- **`upgrade` must be a real link.** An invalid `package.json` `upgrade` kills the worklet at boot, even in development, so `npm run ios` and `npm run android` check it first. Create one with `pear touch`.
- **Worker logs are in the system log**, not Metro: `xcrun simctl spawn booted log stream` on iOS, `adb logcat` on Android.
- **`ios/` and `android/` are generated.** They are gitignored; change `app.json` or the config plugin and run `npm run prebuild`.

## Updates and releases <a name="version-management"></a>

The worker follows the `upgrade` drive with `pear-mobile`. When a newer version arrives, Home offers **Apply update**, which installs the JavaScript bundle under `pear-runtime/ota/` and reloads. Patched native boot code picks that bundle only if its version is greater than the native version, and only in release builds, so test updates with `npm run production:ios` or `npm run production:android`.

`package.json` `version` is the only version to edit, and native and OTA releases share its sequence. Never reuse or lower a published version, and a new native release must be greater than every OTA already published. `pear.json` `updates.minver` is the oldest native version a payload runs on; clients below it skip the payload and see a prompt to update from the store.

| Release         | Steps                                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JavaScript only | Bump `version`, leave `minver`, then `npm run update` and stage                                                                                                     |
| Native          | Set `version` above every earlier release and `minver` to the same value, `npm run prebuild`, build and publish through the stores, then `npm run update` and stage |

### Deploying <a name="deployments"></a>

`npm run update` assembles `dist/`, which is the deployment directory:

```sh
pear stage <upgrade link> dist
pear seed <upgrade link>
```

Provisioning, multisig and release lines are covered by the [Pear deployment docs][pear-deployments]. `productName` must match the `out/<platform>/super-trump-furlas` paths in the `bundle:react-native` and `build` scripts, because the updater looks for `/by-arch/<host>/app/<productName>`.

## Troubleshooting <a name="troubleshooting"></a>

- **The UI renders but no data ever arrives:** the worklet died at boot. Check the system log; the usual cause is an invalid `upgrade` link.
- **A worker change has no effect:** the bundle is stale. Rerun `npm run bundle:bare` and relaunch.
- **The app did not update:** check that `version` was bumped, the drive is seeded, the `upgrade` link is right, and this is a release build.
- **An update downloaded but the old bundle still runs:** native boot needs both `app.bundle` and `package.json` in `pear-runtime/ota/`, and `ios/` and `android/` generated by the current plugin.

## License

Apache-2.0

[autopass]: https://github.com/holepunchto/autopass
[expo]: https://docs.expo.dev
[hello-pear-react-native]: https://github.com/holepunchto/hello-pear-react-native
[pear-deployments]: https://docs.pears.com/how-to/operate-an-app/manual-deployment/deployment/
