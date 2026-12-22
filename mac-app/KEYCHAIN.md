# The Mac's secrets in the Keychain

An app signed with a Developer ID keeps three secrets of its program in her login keychain, and no file of them is left.
Any other app, and the program run without the app, keeps them in files as before.

## What is kept where, under `~/.config/atelier/` (folders 0700, files 0600)

| what | with the store | without it |
|---|---|---|
| this Mac's Ed25519 key for the line | item `machine-key` (its 32-byte seed); the public half in `app/<host>/key.pub` | `machine-key/<host>/key` |
| the line's own sign-in | item `line-signin`, with the host it is for | its entry in `line-signins` |
| the key the state is sealed with | item `seal.key`; what it seals in `app/<host>/machine.json` | `seal.key`, sealing `machine.json` |
| the digest of each program placed | item `programs`, the app's own, never given to the program | `placed.json` beside the program |
| the CLI's sign-ins | the file `credentials` | the same |
| the host key of the app's own sshd | the file `session/host` | the same |
| the host key the vouch named | the file `line/<host>/…/known_hosts`, public | the same |

The CLI's `credentials` stays a file since `atelier` at a terminal runs without the app. The sshd's host key only answers on
127.0.0.1.

## The items

Generic passwords of the service `cloud.atelier.connect`, account `<the host's folder name>/<name>`, made by the app through
`SecItemAdd` (`Sources/Store.swift`), never by the `security` command, whose items any program running that command reads.

- They lie in the login keychain, the file-based one: it needs no entitlement, where the data-protection keychain needs an
  application identifier and a provisioning profile. An item trusts the program that made it alone, by its designated
  requirement: the identifier and the team, the same for every version signed so.
- They are asked to be readable only while the keychain is unlocked, on this device alone, and never synchronised. The
  file-based keychain is never synchronised by iCloud and gives nothing while locked, but it is a file: a backup or a move
  to another Mac carries it, sealed with her login password.
- An item already there is removed and made new, never written into: another program could have made it for itself to read.
- The app opens the store only where its own signature is a Developer ID's, whole, every file in it as signed (checked at
  each start of a run), and it carries its node and its program. It then runs only those two or a program whose digest it
  kept: what her defaults or the environment name in their place is ignored. An app installed alone, its node and program
  beside it, has no store: nothing vouches for those two.

## The two sides

The program asks over the wire it shares with the app, one JSON object a line, and is answered by number
(`connect-store.js`). Only the run the app started has that wire, and the app adds the host itself.

    out  { state: 'store', id }                                          in  { store: { id, done: true } }
    out  { state: 'store', id, get: <name> }                             in  { store: { id, value: <base64> | null } }
    out  { state: 'store', id, put: <name>, value: <base64> }            in  { store: { id, done: true } }
    out  { state: 'store', id, forget: <name> }                          in  { store: { id, done: true } }

`{ id, why }` where it could not be done, `{ id, none: true }` where the app has no store. An app older than 0.32.4 is never
asked. One that says nothing leaves the run its files, unless this host's secrets are in the store already: the run then
ends in one sentence, never making new ones beside them.

**Moved in once** (`connect-kept.js`): each file is read, put, read back, compared, and only then removed. It is not
overwritten first: APFS writes elsewhere, so that would leave the old bytes as they are. A step that fails leaves its file
and says one line; the next start tries again. Files found later were written by a run without the store, an older version
of the program, and take the place of what the store held. Another host's entry in `machine.json` keeps `seal.key` there for
itself, and this host's is sealed with a key of its own.

**The key** is held in the run's memory and offered to ssh by an agent of the run's own (`connect-agent.js`): it lists the
one key and signs an ssh sign-in by it, and refuses every other request and any other bytes. Its socket (0600, in a folder
0700, `agent/key.sock` in the run's door folder) stands only while an ssh of the line may sign in: from before a joining's
ssh starts until her computer's first frame, and for each `atelier ssh` until its stream ends or 30 seconds passed. ssh is
given `IdentityAgent`, `IdentitiesOnly yes` and `IdentityFile` naming the public half, the only way ssh takes an agent's
one key. `app/<host>/agent` points to the socket for as long, so the lines `atelier ssh-config` prints stay true; lines
printed before are refused at the run's door in one sentence.

**The sign-in** is handed to no other process: the run dials the pipe itself, and ssh's ProxyCommand only carries bytes to a
socket that takes one connection.

**Other processes of the program** (a terminal's `atelier connect status`, `forget`, `run off`, `off`, `logout`, `key`,
`atelier ask`, the session road's wrapper) cannot read the seal, so they ask the run at its door with its token. What would
connect without the app says that the app connects this Mac.

**What each act forgets**, as with files: Pause, Disconnect and quitting nothing; `atelier connect logout`, and a sign-in
ended on her Profile page, the sign-in alone.

**Node** starts without any `NODE_…` variable, `OPENSSL_CONF`, `OPENSSL_MODULES`, `SSL_CERT_FILE` or `SSL_CERT_DIR` of the
environment, and with `--disable-sigusr1` where it knows it (the pinned 24.24.0 does).

## What a process of the same user can still do

- Ask the agent to sign an ssh sign-in in the moments its socket stands, and open such a moment itself, since it can read
  the run's token and ask for a stream as `atelier ssh` does. The agent protocol names no connection, so the agent cannot
  tell whose sign-in it signs. The key itself is not copied.
- Use what the program offers at a terminal: a shell in her own computer, a question to her agent, commands switched off, the
  sign-in signed out.
- Take the one connection of a joining's pipe before ssh does: it reaches her computer's ssh server and must still sign in.
- Write files of its own where the program kept them: the next start moves those in, in place of hers. It learns nothing;
  she would find her Mac signed in as another, or asked to approve it again.
- Remove the items or the state: she is asked to approve this Mac again.
- Change the app's or a placed program's files between the app's check at the start and node's reading of them.
- Use her terminal's own sign-in (`credentials`), a file as before.
- Not read an item without macOS asking her, and not attach to the app or its node to read their memory: the hardened runtime
  refuses it without `get-task-allow`, which neither carries. Someone who reads the disk or a backup finds none of the three
  in plain. What was on the disk before may stay in older snapshots and backups: a new key (disconnect this Mac, then remove
  the item `machine-key`) and a new sign-in make those worthless.

## Not built

- Windows' and Linux's stores, which would answer the same words.
- A key in the Secure Enclave, signed for by the app: it never leaves the chip, so even the app could not give it away. The
  chip makes P-256 keys only, so the line's key type changes in the contract and on her computer.
