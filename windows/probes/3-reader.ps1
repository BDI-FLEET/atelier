# Reads the pipe as whichever account runs this, asking to read alone and then to read and write, and writes what came of
# each, with that account's SID, to a file as JSON.
param([string]$Pipe, [string]$Out)
$found = @{ sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value }
foreach ($way in 'In', 'InOut') {
  $client = $null
  try {
    $client = [IO.Pipes.NamedPipeClientStream]::new('.', $Pipe, [IO.Pipes.PipeDirection]$way)
    $client.Connect(10000)
    $found[$way] = @{ received = [IO.StreamReader]::new($client).ReadToEnd() }
  } catch {
    $why = $_.Exception.GetBaseException()
    if ($why -is [UnauthorizedAccessException]) { $found[$way] = @{ denied = $why.Message } } else { $found[$way] = @{ failed = $why.Message } }
  } finally {
    if ($client) { $client.Dispose() }
  }
}
ConvertTo-Json -InputObject $found -Depth 4 | Set-Content -LiteralPath $Out -Encoding Ascii
