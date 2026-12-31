# Asks each pipe, as whichever account runs this, to read alone and then to read and write, and, where -Kept names a file,
# also writes to the pipe, asks to make the pipe itself, and asks to read that file. Writes what came of each, with that
# account's SID, to a file as JSON; of the kept file only whether it could be read.
param([string]$Pipes, [string]$Out, [string]$Kept)
$READ_MS = 12000
$latin = [Text.Encoding]::GetEncoding(28591)

# What the other end of a pipe says until it hangs up, or for READ_MS.
function Read-Pipe($Client) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $buffer = New-Object byte[] 4096
  $said = ''
  $ended = $false
  while ($clock.ElapsedMilliseconds -lt $READ_MS) {
    try {
      $read = $Client.ReadAsync($buffer, 0, $buffer.Length)
      if (-not $read.Wait($READ_MS)) { break }
      if ($read.Result -eq 0) { $ended = $true; break }
      $said += $latin.GetString($buffer, 0, $read.Result)
    } catch { $ended = $true; break }
  }
  @{ received = $said; hungUp = $ended; ms = $clock.ElapsedMilliseconds }
}
# Why something could not be done: denied to this account, or anything else.
function Get-Refusal($Record) {
  $why = $Record.Exception.GetBaseException()
  if ($why -is [UnauthorizedAccessException]) { @{ denied = $why.Message } } else { @{ failed = $why.Message } }
}

$found = @{ sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value; pipes = @{}; kept = $null }
foreach ($pipe in $Pipes.Split(',')) {
  $seen = @{}
  foreach ($way in 'In', 'InOut') {
    $client = $null
    try {
      $client = [IO.Pipes.NamedPipeClientStream]::new('.', $pipe, [IO.Pipes.PipeDirection]$way, [IO.Pipes.PipeOptions]::Asynchronous)
      $client.Connect(10000)
      if ($Kept -and $way -eq 'InOut') {
        $words = $latin.GetBytes("{`"token`":`"a guess`",`"ask`":`"given`"}`n" + ('x' * 64))
        $client.Write($words, 0, $words.Length)
      }
      $seen[$way] = Read-Pipe $client
    } catch { $seen[$way] = Get-Refusal $_ } finally { if ($client) { $client.Dispose() } }
  }
  if ($Kept) {
    $server = $null
    try {
      $server = [IO.Pipes.NamedPipeServerStream]::new($pipe, [IO.Pipes.PipeDirection]::InOut, -1, [IO.Pipes.PipeTransmissionMode]::Byte, [IO.Pipes.PipeOptions]::None)
      $seen['Make'] = @{ made = $true }
    } catch { $seen['Make'] = Get-Refusal $_ } finally { if ($server) { $server.Dispose() } }
  }
  $found.pipes[$pipe] = $seen
}
if ($Kept) {
  try { $found.kept = @{ read = ([IO.File]::ReadAllText($Kept).Length -gt 0) } } catch { $found.kept = Get-Refusal $_ }
}
ConvertTo-Json -InputObject $found -Depth 6 | Set-Content -LiteralPath $Out -Encoding Ascii
