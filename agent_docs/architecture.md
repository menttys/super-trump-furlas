# Architecture notes (`src/`, `workers/`, bundling)

> Read before editing `src/`, `workers/` or `index.ts`, or when debugging worklet
> startup, IPC or bundling. Only non-obvious, code-verified facts — the code is the
> reference for everything else. Index: [AGENTS.md](../AGENTS.md).

React Native root (`WorkerProvider` in `src/hooks/useWorker.tsx`, rendered by `src/App.tsx`) ↔ `FramedStream` over the BareKit IPC duplex ↔ Bare
worklet (`workers/main.js`: swarm + corestore + updater + Autopass). The code is small — read it for the wiring; below are only the non-obvious
facts.

- **Two packages expose a `PearRuntime`, and they are not interchangeable.**
  `pear-mobile` has an `exports` condition map: React Native resolves to
  `react-native.js` (a **static** `PearRuntime.run(filename, bundle, argv)` that starts a
  Worklet and returns its IPC), while Bare resolves to `bare.js` (the updater/storage
  class). `pear-runtime-react-native` also ships a runtime class, but its `run` is an
  **instance** method (`new PearRuntime().run(...)`). This project uses `pear-mobile`
  for the runtime and imports `pear-runtime-react-native` only for `./plugin` and
  `./metro-config` — never as a runtime import.
- **The `.bundle` extension in `'/worker.bundle'` is load-bearing, and it is Bare that
  requires it, not BareKit.** `Worklet.start()` only type-checks the filename and
  forwards it to the native `startBytes`/`startUTF8`; it never inspects the extension.
  The Bare runtime embedded in BareKit resolves `.bundle` as a Bare bundle rather than
  as plain JavaScript (BareKit's own default worklet name is `bare:/worklet.bundle`).
  The string is an identity, not a path on disk — the bytes come from the imported
  `src/worker.bundle.js`.
- **The IPC duplex emits plain `Uint8Array`, not Buffers** (`BareKitIPC._read` does
  `this.push(new Uint8Array(data))`). `data.toString()` on the React Native side yields
  a comma-joined byte list, not text — decode with `b4a.toString(data)`. In React
  Native, `b4a` resolves through its `"react-native"` export condition to
  `react-native.js`, which falls back to the pure-JS `browser.js` because
  `react-native-b4a` is not installed. `FramedStream` itself needs no mobile variant: it
  only depends on `streamx` and `b4a`, and the BareKit IPC object already is a `streamx`
  Duplex.
- `workers/main.js` holds the worker body in-project (copied from `hello-pear-worker`),
  so its dependencies are this repo's dependencies and it requires `pear-mobile` directly.
- **One vault per game.** An Autopass invite grants a whole vault, so a game is only
  private if it has its own. Creating or joining a game uses a new `app-storage/game-<time>`
  directory (`Autopass.pair()` also hangs on a store that already booted a vault). The
  `game-vaults` core in the worker's corestore lists the directories, and boot reopens all
  of them. Each open vault has its own RocksDB and Hyperswarm, so cost grows per game. A
  failed join leaves its empty directory behind.
- Vault records: `game` holds `{ name, host, hostWriterKey, createdAt, stats? }` (`stats` are the host's custom card stats, Overall is implicit; absent in older games, which keep a single `points` value) and `player:<writerKey>`
  holds `{ name }` for a guest. Comparing `hostWriterKey` with the local `writerKey` gives
  the device's role; see `src/utils/gameCard.ts`. Both players add to one shared deck, one `card:<id>` record per card (`{ id, name, points, author }`, plus `values` per stat id and `overall` when the game has stats, `points` then mirroring `overall`; `src/utils/deck.ts` keeps the first `DECK_SIZE` by id); older games kept it in the host's `hand:<writerKey>` (`{ cards: [...] }`), which is still read as a fallback and each round's choice in `pick:<round>:<writerKey>`: a seal `{ seal }` (`sha256(cardId + salt)`, `src/utils/seal.ts`), or `{ cardId }` in games played before seals. Once both players have picked, each device writes `reveal:<round>:<writerKey>` (`{ cardId, salt }`) from `useAutoReveal`, and a mismatching reveal scores nothing. The card and salt are kept in memory only (`src/hooks/useSeals.ts`), so a restart before the reveal loses that round's secret. In games with stats the round's leader (host on odd rounds) writes `lead:<round>` (`{ statId }`) with their pick; `src/utils/play.ts` derives round, score and locked state from them. A pick can be removed until both players have picked.
- **Roles and the confirm code.** A viewer joins through a `readOnly` invite: Autopass lists
  them in its writers list but never makes them a base writer, so `pass.writable` is false and
  they cannot add the `player:` record (their name comes from the writers list, set from the
  `name` passed to `Autopass.pair`). The `code` for each player is `deriveCode(pass.key, writerKey)`
  from `workers/verifyCode.js` (sorted keys, BLAKE2b, 30 bits, base32), where the joiner's key comes
  from that writers list, which the host writes from the authenticated pairing handshake; the key
  inside `player:<key>` is self-asserted and unused. The host's writer key equals `pass.key`.
  Autopass records carry no author, so `apply` attribution is not available through its API.
  `confirmPlayer`, the compromised flag and left vault directories live in
  `<storage>/local-state.json`, never in the vault. `confirmPlayer` also writes a
  `confirm:<host|guest>:<playerWriterKey>` record, surfaced as `peerConfirmed`, so each side knows
  when to move on to the cards. It has no author, so it only paces the flow and is never a trust
  signal; a viewer cannot write it, so the host treats a viewer as `peerConfirmed`. `rejectPlayer` calls `pass.removeWriter` only
  for a writable player on the host; Autobase would throw on removing a viewer, so every other case
  sets `compromised`. A removed writer still holds the vault encryption key and can read it.
- Worker requests run one at a time in arrival order so a read sees earlier writes;
  `join` runs outside that queue because it can take up to its 2 minute timeout.
- `bare-pack` runs with `--linked` and four `--host` targets, so native addons resolve
  to `linked:` specifiers that `react-native-bare-kit` has prelinked as xcframeworks /
  `.so`s. Adding a worker dependency with a native addon that BareKit does not already
  vendor will bundle fine and then fail to link at runtime.
- Worklets are **suspended and resumed with the app**: `react-native-bare-kit` registers
  a global `AppState` listener that calls `suspend()` on `background` and `resume()` on
  `active` for every live worklet. Backgrounded P2P work stops; do not assume the swarm
  keeps replicating while the app is not foregrounded.
- **Nothing terminates the worklet.** `useWorker.tsx`'s effect cleanup destroys the pipe but
  never calls `worklet.terminate()`, and the effect holds no reference to the worklet —
  `PearRuntime.run()` returns only the IPC. Every effect re-run (Fast Refresh, a remount)
  starts another worklet against the same storage directory, so two Corestores contend
  for the same files. Restart the app rather than trusting a hot reload when debugging
  worker behavior.
- The pipe protocol is JSON; see the contract in [AGENTS.md](../AGENTS.md). Worker failures
  are sent as `error` frames, and `useWorker.tsx` also logs them with `console.error`.
- `console.log` inside the worklet does not reach the Metro console — BareKit writes it
  to the system log (`bare` identifier): `xcrun simctl spawn booted log stream` on iOS,
  `adb logcat` on Android. A worker that dies at boot therefore looks like a UI that
  simply never updates.
- **A stall is usually the network, not the code, and the two look identical.** An
  update that never arrives most often means the machine seeding it is unreachable:
  `pear seed <link> --json` prints `firewalled` and `natType`, and `natType: "Random"`
  is symmetric NAT, which defeats holepunching. Mobile networks make this more likely,
  not less. Before debugging app logic, confirm replication works at all.
