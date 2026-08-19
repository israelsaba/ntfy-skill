param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$Message
)

$ErrorActionPreference = 'Stop'
$Server = if ($env:NTFY_SERVER) { $env:NTFY_SERVER } else { 'https://ntfy.sh' }
$Topic = $env:NTFY_TOPIC
$Service = if ($env:NTFY_SECRET_NAME) { $env:NTFY_SECRET_NAME } else { 'ntfy-skill' }

if (!$Topic -or $Topic -notmatch '^[A-Za-z0-9_-]{1,64}$') {
  throw 'Set NTFY_TOPIC to a 1-64 character private topic.'
}
if ($Server -notmatch '^https://' -and $Server -notmatch '^http://(localhost|127\.0\.0\.1|\[::1\])') {
  throw 'Use HTTPS for non-local ntfy servers.'
}

$Headers = @{}
if (Get-Command Get-Secret -ErrorAction SilentlyContinue) {
  $Secret = Get-Secret -Name $Service -ErrorAction SilentlyContinue
  if ($Secret) {
    $Bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secret)
    try {
      $Token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($Bstr)
      $Headers['Authorization'] = "Bearer $Token"
    } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)
    }
  } elseif ($env:NTFY_REQUIRE_TOKEN -eq '1') {
    throw "Credential '$Service' was not found."
  }
} elseif ($env:NTFY_REQUIRE_TOKEN -eq '1') {
  throw 'Install PowerShell SecretManagement or configure an approved credential integration.'
}

$Response = Invoke-WebRequest -Method Post -Uri "$($Server.TrimEnd('/'))/$Topic" -Headers $Headers -Body $Message
Write-Output "Notification sent successfully (HTTP $($Response.StatusCode))."
