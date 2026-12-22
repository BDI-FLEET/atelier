# The Mac's secrets in the Keychain: a design note

## What the Mac holds today, all files of its user, folders 0700, files 0600, under `~/.config/atelier/`

| file | what it is | written by |
|---|---|---|
| `credentials` | the CLI's sign-in to each host | `session.js` |
| `line-signins` | the line's own sign-in to each host: session, expiry, person | `connect-signin.js` |
| `machine-key/<host>/key` | this Mac's Ed25519 key for the line, unencrypted (`ssh-keygen -N ''`), ssh's `IdentityFile` | `connect-key.js` |
| `seal.key` | the key `machine.json`'s entries and her commands' switch are sealed with | `connect-state.js` |
| `session/host` | the host key of the app's own sshd (the session road) | `connect-sshd.js` |
| `line/<host>/known_hosts` | the one host key the vouch named, for one joining: public, its worth is that it is not changed | `connect-ssh.js` |

A command run as her reads every one of them. The three to move first: `machine-key`, `line-signins`, `seal.key`.

## What can live in the Keychain

- **A sign-in and `seal.key`**: bytes the program reads into memory. They can be Keychain items the app makes and reads
  through the system's API, handed to its program over the wire they share (`connect-app.js`), never written to a file.
- **The SSH key**: not as it is used today. OpenSSH takes a key from a file or from an agent, never from the Keychain.
  1. *An agent the connect program runs*: the key read from the Keychain into memory, served on a socket in a 0700
     folder only while a joining stands; ssh is given `IdentityAgent <socket>` in place of `IdentityFile`. Ed25519
     stays, nothing changes for her computer or the contract. Costs: an ssh-agent's sign request in node (small).
  2. *A key in the Secure Enclave, its agent in the app*: never leaves the chip, so even the app cannot give it away.
     Costs: the Secure Enclave makes P-256 keys only, so the line's key type (`ecdsa-sha2-nistp256` in place of
     Ed25519) changes in the contract and on her computer; the app (Swift) signs and the program asks it per joining;
     a Mac without the chip needs the first option anyway.
  3. *A file encrypted at rest*, its key in the Keychain, written decrypted to a private temporary folder for the life
     of a connection. Costs least; the key lies on disk in plain while connected, so a same-user process copies it then.
- **Host keys stay files.** `known_hosts` is public. The sshd host key only answers on 127.0.0.1 and could move behind
  an agent later (sshd's `HostKeyAgent`), but nothing gained today pays for that.
- **The CLI's `credentials`** stays a file in a first cut: `atelier` at a terminal runs without the app.

## Which Keychain, and what the signature gives

- The login keychain (the file-based one, `SecItemAdd` without `kSecUseDataProtectionKeychain`): an item the app makes
  trusts the app's designated requirement alone; any other program asking raises the system's "wants to use" prompt.
  It needs no entitlement. Signed ad hoc, that requirement is the build's hash: every update is another program and
  asks her again. Signed with the Developer ID, it is the identifier and team: no prompt across updates.
- The data-protection keychain and `keychain-access-groups` (items shared between programs of one team) need an
  application identifier entitlement, which for a Developer ID app needs a provisioning profile from Apple. Not needed
  while the app alone holds the items.
- Never the `security` command: an item it makes trusts that tool, so any program running the tool reads it.

## What a process of the same user can still do

- Ask the agent's socket to sign while a joining stands (never copy the key out of options 1 and 2).
- Run the app's own program the way the app does (`atelier` at a terminal) and ask what that program may ask.
- Change a placed program under `~/Library/Application Support/Atelier/programs/`, record included: the app then runs it
  and hands it the secrets. The signature vouches only for the program inside the app. Closing it: the digest of each
  placed program kept in the Keychain when placed, checked against the tree at every start.
- Put `NODE_OPTIONS` into the environment the app is started with (`launchctl setenv`), which the app passes on to
  node: code of its own then runs in the node that holds the secrets. Closing it: the app starts node without it.
- Send node `SIGUSR1`: node then opens its inspector on 127.0.0.1, and whoever connects runs code in the node that
  holds the secrets. Closing it: the app starts node with `--disable-sigusr1`.
- Not attach to the app or its node and read their memory: the hardened runtime refuses it without `get-task-allow`,
  which neither carries.

## A first cut

1. The app (Swift) keeps, gives and forgets three login-keychain items, one service `cloud.atelier.connect`, account
   `<host>/<secret>`, behind one store the program reaches by two words on the wire; Windows' and Linux's stores take
   its place later.
2. The program serves the SSH key on its own agent socket (option 1); Ed25519 stays.
3. Files already there are moved in once and removed; host keys and the CLI's `credentials` stay files.
4. With it: node started with `--disable-sigusr1` and without `NODE_OPTIONS`, and each placed program's digest kept
   in the Keychain.
5. Shipped only signed with the Developer ID: an ad hoc build would ask her at every update.
6. The Secure Enclave (option 2) comes after, as a question of the line's key type.
