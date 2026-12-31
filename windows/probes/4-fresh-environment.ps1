# Starts one command with the account's environment built anew by Windows (CreateEnvironmentBlock, nothing of this process's
# own), after adding a folder to the account's PATH, and puts that PATH back. Prints one JSON value.
param([string]$Name, [string]$Folder)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;
public static class FreshEnvironment {
  [DllImport("userenv.dll", SetLastError = true)]
  static extern bool CreateEnvironmentBlock(out IntPtr block, IntPtr token, bool inherit);
  [DllImport("userenv.dll", SetLastError = true)]
  static extern bool DestroyEnvironmentBlock(IntPtr block);
  public static Dictionary<string, string> Read() {
    var fresh = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    IntPtr block;
    using (var me = WindowsIdentity.GetCurrent(TokenAccessLevels.Query | TokenAccessLevels.Duplicate)) {
      if (!CreateEnvironmentBlock(out block, me.Token, false)) throw new Win32Exception(Marshal.GetLastWin32Error());
    }
    try {
      IntPtr at = block;
      for (string line = Marshal.PtrToStringUni(at); line.Length > 0; line = Marshal.PtrToStringUni(at)) {
        int equals = line.IndexOf('=', 1);
        if (line[0] != '=' && equals > 0) fresh[line.Substring(0, equals)] = line.Substring(equals + 1);
        at = IntPtr.Add(at, (line.Length + 1) * 2);
      }
    } finally { DestroyEnvironmentBlock(block); }
    return fresh;
  }
}
'@

$account = 'HKCU:\Environment'
$key = Get-Item -Path $account
$was = $key.GetValue('Path', $null, 'DoNotExpandEnvironmentNames')
$kind = 'ExpandString'
if ($null -ne $was) { $kind = [string]$key.GetValueKind('Path') }
$with = $Folder
if ($was) { $with = "$was;$Folder" }

try {
  Set-ItemProperty -Path $account -Name 'Path' -Value $with -Type $kind
  $fresh = [FreshEnvironment]::Read()
  $start = [Diagnostics.ProcessStartInfo]::new((Join-Path $env:SystemRoot 'System32\cmd.exe'), '/d /c set')
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardOutput = $true
  $start.EnvironmentVariables.Clear()
  foreach ($pair in $fresh.GetEnumerator()) { $start.EnvironmentVariables.Add($pair.Key, $pair.Value) }
  $command = [Diagnostics.Process]::Start($start)
  $lines = $command.StandardOutput.ReadToEnd() -split '\r?\n'
  $command.WaitForExit()
} finally {
  if ($null -eq $was) { Remove-ItemProperty -Path $account -Name 'Path' } else { Set-ItemProperty -Path $account -Name 'Path' -Value $was -Type $kind }
}

$value = $lines | Where-Object { $_ -like "$Name=*" } | Select-Object -First 1
$path = $lines | Where-Object { $_ -like 'path=*' } | Select-Object -First 1
$result = @{
  value = if ($value) { $value.Substring($Name.Length + 1) } else { $null }
  onPath = [bool]($path -and ($path.Substring(5).Split(';') -contains $Folder))
  pathLength = if ($path) { $path.Length - 5 } else { 0 }
  names = @($fresh.Keys | Sort-Object)
}
ConvertTo-Json -InputObject $result -Compress
