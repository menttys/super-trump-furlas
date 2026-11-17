# super-trump-furlas

A two-player Top Trumps game for React Native. There is no server: each game is an [Autopass][autopass] vault, synced peer to peer between the two phones.

- [How it plays](#how-it-plays)
- [Why a game](#why-a-game)
- [Data in the vault](#data-in-the-vault)
- [Worker protocol](#worker-protocol)
- [DECISIONS](#decisions)
- [Running it](#running-it)
- [Updates and releases](#updates-and-releases)
- [Troubleshooting](#troubleshooting)

## How it plays

1. **New game**: name the game and yourself, and choose whether your friend joins as a player or a viewer.
2. **Invite**: share the link. When your friend joins, both phones show a 6-character code. Check that they match.
3. **Create cards**: both players add cards (a name and points) to one shared deck. You can only remove your own cards.
4. **Play**: each round, both players pick a card. You can take your pick back until the other player picks. **Reveal** shows who won.
5. **Game over**: the final score, once every card has been played.

**Home** lists every game on the phone. Leaving a game deletes it from this phone.

A **viewer** can watch the game but can't add cards or pick.

## Why a game

A notes or password app is one person's data with sync added on. In a game, the shared state is the whole point: two people write to it, nobody referees, and you need to know who you're playing. That is what a peer-to-peer, multi-writer store is built for.

## Data in the vault

Each game has its own vault:

| Key                        | Written by  | Holds                                              |
| -------------------------- | ----------- | -------------------------------------------------- |
| `game`                     | host        | Game name, host name and key, creation time        |
| `player:<writerKey>`       | guest       | The guest's display name                           |
| `card:<id>`                | any player  | One card. The deck is the first `DECK_SIZE` by id  |
| `pick:<round>:<writerKey>` | each player | The card a player picked for that round            |
| `hand:<writerKey>`         | host        | Old format, still read for games made before decks |

Records come from another phone, so the app skips anything malformed instead of crashing.

Autopass calls used:

- `add` and `remove` for cards and picks
- `list` and `on('update')` to keep the screens live
- `createInvite({ readOnly })` and `Autopass.pair` for invites
- `listWriters` and `removeWriter` for players

The worker also supports file attachments (`add` with a file, then `getFile`), but no screen uses them yet.

## Worker protocol

The Bare worker (`workers/main.js`) handles storage, networking and pairing. The React Native app handles the screens and the game rules. They exchange JSON messages over a `FramedStream` pipe.

**App → worker**

| `type`                           | Fields                                         | Does                                                     |
| -------------------------------- | ---------------------------------------------- | -------------------------------------------------------- |
| `createGame`                     | `ref`, `name`, `playerName`, `cards?`, `role?` | Creates a vault and replies `gameCreated` with an invite |
| `createInvite`                   | `ref`, `gameId`, `role`                        | Replaces the open invite with one for that role          |
| `join`                           | `invite`, `playerName`                         | Pairs with a game (2 minute timeout)                     |
| `add` / `remove`                 | `gameId`, `key`, `value`, `file?`, `ref?`      | Writes to the vault                                      |
| `getFile`                        | `gameId`, `key`                                | Replies `file`                                           |
| `confirmPlayer` / `rejectPlayer` | `gameId`, `writerKey`                          | Marks the code as matching, or removes the player        |
| `leaveGame`                      | `gameId`, `ref?`                               | Deletes the game from this phone                         |
| `applyUpdate`                    | –                                              | Installs a downloaded app update                         |

**Worker → app**

| `type`                   | Payload                                                                  |
| ------------------------ | ------------------------------------------------------------------------ |
| `games`                  | Every game with its players and records (file contents are not included) |
| `joining`                | `active`                                                                 |
| `gameCreated` / `invite` | `ref`, `invite`, and the game id                                         |
| `done`                   | `ref`, `action`: the request with that `ref` succeeded                   |
| `file`                   | `gameId`, `key`, `data` (base64)                                         |
| `update`                 | `status`: `updating`, `updated`, `incompatible`, `applied` or `failed`   |
| `error`                  | `action`, `message`, and `ref` if the request had one                    |

How it behaves:

- Requests run in the order they arrive. `join` can take minutes, so nothing waits behind it.
- After every vault change the worker sends the full `games` state. The app never patches its state, so a lost message can't leave a screen wrong.
- A `ref` links a reply to its request. `add`, `remove` and `leaveGame` sent with a `ref` get back `done` or `error`. The app uses this to show success or failure for each action.
- Every error says which action failed.

## DECISIONS

### 1. Pairing and trust

**Question.** How do you know who you're pairing with, and how do you show player vs viewer access?

**Options**

- **Trust the invite link.** Simple, but if the link leaks, a stranger can join and nobody notices.
- **Trust the display name.** Anyone can type any name.
- **Compare a short code.** Both phones work out the same code from the two keys, and the players compare it on a call or in person.
- **Meet in person** (QR code or passphrase). The strongest option, but you can no longer invite someone remotely.

**What I chose: comparing a short code.** `workers/verifyCode.js` hashes both keys into 6 characters, shown as `4F7 · K2Q`. The alphabet leaves out I, L, O and U so the code is easy to read aloud. The key comes from Autopass's writer list, which is set during pairing, not from anything the guest wrote. A "Match" is saved only on this phone, so another phone can't fake it.

If the codes don't match, the host removes the player. A guest or viewer can't remove anyone, so the game is marked as compromised and their only option is to leave it.

The role is chosen before the invite is made, because it is part of the invite. Viewers get a badge on Home.

**What I gave up**

- 6 characters (30 bits) stops a casual intruder, not a determined attacker who can try many keys offline.
- Nothing makes players actually compare. They can just tap "Match".
- The host can't remove a viewer, only leave the game.

**What would change my mind.** If invites were often shared in public, I'd make the host approve each join. If people skipped the check, I'd block play until the code is confirmed.

### 2. The worker boundary

**Question.** What belongs in the Bare worker, what belongs in React Native, and how do they talk?

**Options**

- **Thin worker.** It exposes raw Autopass calls and the app does everything else.
- **Fat worker.** It also runs the game rules and sends ready-made data for each screen.
- **In between.** The worker owns storage, networking and trust. The app owns the game rules.

**What I chose: in between.**

- **Worker:** vaults and files on disk, pairing and invites, the writer list, verification codes, and flags that must stay on this phone (confirmed players, compromised games, games left).
- **App:** the game rules (deck, rounds and score, in `src/utils/`) and everything on screen, in one zustand store (`useWorker`).

The worker sends the full state after every change, so the app can't drift out of sync.

**What I gave up**

- Sending the full state gets slow with large vaults. That's fine for a 10-card game.
- The rules live in the app, so two app versions with different rules could disagree on a score.
- The message types are declared only on the app side, so nothing checks the worker against them.

**What would change my mind.** If a second client needed to play (a desktop app or a bot), I'd move the rules into a module both sides share. If vaults got large, I'd send only what changed.

## Running it

Built with [Expo][expo] SDK 55. The peer-to-peer and update setup started from the [`hello-pear-react-native`][hello-pear-react-native] template. You need Node 20.19.4 or later, plus Xcode 26.2+ for iOS or Android API 29+.

```sh
npm install
npm run bundle:bare   # build the worker, needed before the first run
npm run ios           # or: npm run android
npm test              # prettier, lint and jest
```

- Run `npm run bundle:bare` again after changing anything in `workers/`. Otherwise the app keeps running the old worker.
- `upgrade` in `package.json` must be a real Pear link, or the worker crashes on start. Create one with `pear touch`.
- Worker logs go to the system log, not Metro: `xcrun simctl spawn booted log stream` on iOS, `adb logcat` on Android.
- `ios/` and `android/` are generated and gitignored. To regenerate them, run `npm run prebuild`.

## Updates and releases

The app updates itself peer to peer, using Pear's OTA update flow. When an update arrives, Home shows **Apply update**. Updates only apply in release builds (`npm run production:ios` or `npm run production:android`).

To release:

1. Raise `version` in `package.json`. Never reuse or lower it.
2. For a native release, also set `updates.minver` in `pear.json` to the same version, and publish through the app stores.
3. Build and publish the update:

```sh
npm run update
pear stage <upgrade link> dist
pear seed <upgrade link>
```

See the [Pear deployment docs][pear-deployments] for multisig and release lines.

## Troubleshooting

- **The app shows no data:** the worker crashed on start, usually because of a bad `upgrade` link. Check the system log.
- **A worker change does nothing:** run `npm run bundle:bare` and relaunch.
- **The app didn't update:** check that `version` was raised, the link is seeded, and you're on a release build.

## License

Apache-2.0. Based on `hello-pear-react-native` by Holepunch Inc, which is also Apache-2.0. See [NOTICE](NOTICE).

[autopass]: https://github.com/holepunchto/autopass
[expo]: https://docs.expo.dev
[hello-pear-react-native]: https://github.com/holepunchto/hello-pear-react-native
[pear-deployments]: https://docs.pears.com/how-to/operate-an-app/manual-deployment/deployment/
