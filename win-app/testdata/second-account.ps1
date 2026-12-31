# Runs a program as a second, ordinary account of this computer, made here with a password made here and removed after it,
# its profile loaded, since what Windows seals for an account opens only with that. Needs an administrator.
param([string]$Program, [string]$Words, [string]$Folder)
$ErrorActionPreference = 'Stop'

$name = 'test-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
$password = ConvertTo-SecureString ('Aa1!' + [Guid]::NewGuid().ToString('N')) -AsPlainText -Force
try {
  New-LocalUser -Name $name -Password $password | Out-Null
  Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $name -ErrorAction SilentlyContinue
  $credential = [Management.Automation.PSCredential]::new("$env:COMPUTERNAME\$name", $password)
  $started = Start-Process -FilePath $Program -ArgumentList $Words -Credential $credential -LoadUserProfile -WorkingDirectory $Folder -WindowStyle Hidden -PassThru
  if (-not $started.WaitForExit(60000)) { $started.Kill(); throw 'the program of the second account did not end' }
} finally {
  Remove-LocalUser -Name $name -ErrorAction SilentlyContinue
}
