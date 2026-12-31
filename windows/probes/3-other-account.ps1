# Makes a second, ordinary account with a password made here, asks the pipes (their names parted by commas), and with -Kept
# more of them and for that file (3-reader.ps1), as this account and as that one, reports the access list of the first,
# and removes the account. Prints one JSON value.
param([string]$Pipes, [string]$Kept)
$ErrorActionPreference = 'Stop'

$name = 'probe-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
$password = 'Aa1!' + [Guid]::NewGuid().ToString('N')
$shared = Join-Path $env:PUBLIC $name
$reader = Join-Path $shared 'reader.ps1'
$powershell = Join-Path $PSHOME 'powershell.exe'
$first = $Pipes.Split(',')[0]
$more = if ($Kept) { "-Kept `"$Kept`"" } else { '' }
$result = @{ own = $null; other = $null; how = $null; notes = @(); sddl = $null; access = @() }

function Get-Found([string]$File) {
  if (Test-Path -LiteralPath $File) { Get-Content -LiteralPath $File -Raw | ConvertFrom-Json } else { $null }
}

# The second account's token, taken on by this process for one read: the way where no process of its own could be started.
$impersonation = @'
using System;
using System.ComponentModel;
using System.IO;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Security.Principal;
public static class OtherAccount {
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool LogonUser(string user, string domain, string password, int type, int provider, out IntPtr token);
  public static string[] Read(string user, string password, string pipe) {
    IntPtr token;
    if (!LogonUser(user, ".", password, 2, 0, out token)) throw new Win32Exception(Marshal.GetLastWin32Error());
    using (WindowsIdentity.Impersonate(token)) {
      string sid = WindowsIdentity.GetCurrent().User.Value;
      try {
        using (var client = new NamedPipeClientStream(".", pipe, PipeDirection.In)) {
          client.Connect(10000);
          return new[] { sid, "received", new StreamReader(client).ReadToEnd() };
        }
      } catch (UnauthorizedAccessException e) { return new[] { sid, "denied", e.Message };
      } catch (Exception e) { return new[] { sid, "failed", e.Message }; }
    }
  }
}
'@

try {
  New-Item -ItemType Directory -Path $shared | Out-Null
  & icacls.exe $shared '/grant' '*S-1-1-0:(OI)(CI)M' | Out-Null
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '3-reader.ps1') -Destination $reader

  $own = Join-Path $shared 'own.json'
  $asked = @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $reader, '-Pipes', $Pipes, '-Out', $own)
  if ($Kept) { $asked += @('-Kept', $Kept) }
  & $powershell @asked | Out-Null
  $result.own = Get-Found $own

  try {
    $client = [IO.Pipes.NamedPipeClientStream]::new('.', $first, [IO.Pipes.PipeDirection]::In)
    $client.Connect(10000)
    $security = $client.GetAccessControl()
    $result.sddl = $security.GetSecurityDescriptorSddlForm([Security.AccessControl.AccessControlSections]'Access, Owner, Group')
    $result.access = @(foreach ($rule in $security.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
      $who = $rule.IdentityReference.Value
      try { $who = $rule.IdentityReference.Translate([Security.Principal.NTAccount]).Value.Split('\')[-1] } catch { }
      @{ who = $who; may = [string]$rule.PipeAccessRights; type = [string]$rule.AccessControlType }
    })
    $client.Dispose()
  } catch { $result.notes += "the access list could not be read: $($_.Exception.GetBaseException().Message)" }

  $secure = ConvertTo-SecureString $password -AsPlainText -Force
  New-LocalUser -Name $name -Password $secure | Out-Null
  Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $name -ErrorAction SilentlyContinue

  $other = Join-Path $shared 'other.json'
  try {
    $credential = [Management.Automation.PSCredential]::new("$env:COMPUTERNAME\$name", $secure)
    $words = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$reader`" -Pipes $Pipes -Out `"$other`" $more"
    $started = Start-Process -FilePath $powershell -ArgumentList $words -Credential $credential -WorkingDirectory $shared -WindowStyle Hidden -PassThru
    if (-not $started.WaitForExit(150000)) { $started.Kill(); $result.notes += 'the process of the second account did not end' }
    $result.other = Get-Found $other
    if ($result.other) { $result.how = 'a process of that account' } else { $result.notes += "the process of the second account left no answer, its exit code $($started.ExitCode)" }
  } catch { $result.notes += "no process of the second account could be started: $($_.Exception.GetBaseException().Message)" }

  if (-not $result.other) {
    try {
      Add-Type -TypeDefinition $impersonation -ReferencedAssemblies 'System.Core'
      $read = [OtherAccount]::Read($name, $password, $first)
      $result.other = @{ sid = $read[0]; pipes = @{ $first = @{ In = @{ $read[1] = $read[2] } } } }
      $result.how = 'this process with that account''s token'
    } catch { $result.notes += "the second account's token could not be used: $($_.Exception.GetBaseException().Message)" }
  }
} catch {
  $result.notes += "stopped: $($_.Exception.GetBaseException().Message)"
} finally {
  if (Get-LocalUser -Name $name -ErrorAction SilentlyContinue) { Remove-LocalUser -Name $name -ErrorAction SilentlyContinue }
  Remove-Item -LiteralPath $shared -Recurse -Force -ErrorAction SilentlyContinue
}
ConvertTo-Json -InputObject $result -Depth 6 -Compress
