param(
  [Parameter(Mandatory=$true)][string]$PgBin,
  [Parameter(Mandatory=$true)][string]$Checkpoint,
  [Parameter(Mandatory=$true)][string]$Evidence
)
$ErrorActionPreference='Stop'
$envFile=Join-Path $PSScriptRoot '..\.env'
$line=Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
if (!$line) { throw 'DATABASE_URL missing' }
$uri=[uri](($line -split '=',2)[1].Trim().Trim('"').Trim("'"))
if ($uri.Scheme -notin @('postgres','postgresql') -or $uri.Host -ne '127.0.0.1' -or $uri.Port -ne 5443 -or $uri.AbsolutePath -ne '/behsan_v65') { throw 'Only the isolated V6.5 QA cluster is permitted' }
$parts=$uri.UserInfo.Split(':',2)
$env:PGUSER=[uri]::UnescapeDataString($parts[0])
$env:PGPASSWORD=if($parts.Count -gt 1){[uri]::UnescapeDataString($parts[1])}else{''}
$env:PGHOST='127.0.0.1'; $env:PGPORT='5443'
$testDb='behsan_rehearsal_'+[guid]::NewGuid().ToString('N')
$created=$false
$result=[ordered]@{ startedUtc=[DateTime]::UtcNow.ToString('o'); passed=$false; checks=@{} }
function RunPg([string]$exe,[string[]]$arguments) {
  $output=& (Join-Path $PgBin $exe) @arguments 2>&1
  if ($LASTEXITCODE -ne 0) { throw "$exe failed (exit $LASTEXITCODE)" }
  return ($output -join "`n")
}
try {
  $manifest=Get-Content -LiteralPath (Join-Path $Checkpoint 'CHECKPOINT.json') -Raw | ConvertFrom-Json
  $dump=Join-Path $Checkpoint $manifest.databaseDump
  $hash=(Get-FileHash -LiteralPath $dump -Algorithm SHA256).Hash.ToLowerInvariant()
  if($hash -ne $manifest.databaseDumpSha256){ throw 'Checkpoint hash mismatch' }
  $result.checks.dumpSha256=$hash
  $null=RunPg 'pg_restore.exe' @('--list',$dump)
  $result.checks.archiveReadable=$true
  $null=RunPg 'createdb.exe' @('--maintenance-db=postgres',$testDb)
  $created=$true
  $null=RunPg 'pg_restore.exe' @('--exit-on-error','--no-owner','--no-privileges','--dbname',$testDb,$dump)
  $result.checks.restoreSucceeded=$true
  $sql="SELECT json_build_object('pages',(SELECT count(*) FROM pages),'users',(SELECT count(*) FROM users),'migrations',(SELECT count(*) FROM payload_migrations),'foreignKeys',(SELECT count(*) FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace),'unvalidatedForeignKeys',(SELECT count(*) FROM pg_constraint WHERE contype='f' AND NOT convalidated AND connamespace='public'::regnamespace))"
  $restored=(RunPg 'psql.exe' @('-X','-A','-t','-v','ON_ERROR_STOP=1','-d',$testDb,'-c',$sql)) | ConvertFrom-Json
  $result.checks.restored=$restored
  if ($manifest.databaseSummary) {
    $baseline=Get-Content -LiteralPath (Join-Path $Checkpoint $manifest.databaseSummary) -Raw | ConvertFrom-Json
  } else {
    $baseline=Get-Content -LiteralPath (Join-Path (Split-Path (Split-Path $Checkpoint -Parent) -Parent) '..\successor-v65\evidence\v65\post-medical-news-database-summary.json') -Raw | ConvertFrom-Json
  }
  if($restored.pages -ne $baseline.pages -or $restored.users -ne $baseline.users -or $restored.migrations -ne $baseline.migrations -or $restored.foreignKeys -ne $baseline.foreign_keys){ throw 'Restored counts differ from checkpoint evidence' }; if($restored.unvalidatedForeignKeys -ne 0 -or $restored.pages -lt 1 -or $restored.migrations -lt 1){ throw 'Restored database validation failed' }
  $null=RunPg 'pg_amcheck.exe' @('--database',$testDb,'--install-missing')
  $result.checks.amcheckPassed=$true
  $result.passed=$true
} catch {
  $result.error=$_.Exception.Message
} finally {
  if($created) {
    try { $null=RunPg 'dropdb.exe' @('--maintenance-db=postgres',$testDb); $result.checks.temporaryDatabaseRemoved=$true }
    catch { $result.checks.temporaryDatabaseRemoved=$false; $result.passed=$false }
  }
  $result.finishedUtc=[DateTime]::UtcNow.ToString('o')
  $result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $Evidence -Encoding utf8
  Remove-Item Env:PGPASSWORD,Env:PGUSER,Env:PGHOST,Env:PGPORT -ErrorAction SilentlyContinue
}
if(!$result.passed){ exit 1 }

