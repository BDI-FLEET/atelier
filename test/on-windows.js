// What a test stands on that Windows has not, each said once: the reason a test is skipped there, and false on every other
// system. A test that found a fault of the program is never skipped by one of these (windows/RUN-2-FAILURES.md).
export const ON_WINDOWS = process.platform === 'win32'
const why = (reason) => ON_WINDOWS && reason

export const SCRIPT_TOOLS = why('its ssh and ssh-keygen are scripts that stand in for them, and Windows starts no script as a program; windows-line.test.js asks the real ssh.exe')
export const SANDBOX = why("what runs in a sandbox of a person's computer runs on Linux alone, never on Windows")
export const MAC_COMMANDS = why("an agent's commands run on macOS alone, through its shell")
export const MAC_APP = why("the atelier command and the launcher are the Mac app's and its installer's, known by the user and the mode of a file")
export const MAC_STAYS = why("staying connected by a LaunchAgent is macOS's own, its paths macOS'")
export const MAC_TOOLS = why('it asks for what macOS keeps in its own places')
export const MODES = why('it closes a folder by its mode, which Windows does not keep')
export const ONE_NAME = why("it reads a name by another Unicode form of the same letters, which macOS' disk takes for one name and Windows' for two")
export const SIGNALS = why('a signal ends a program at once on Windows, with nothing it could do before')
