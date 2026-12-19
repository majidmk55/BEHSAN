param([Parameter(Mandatory=$true)][string]$PgBin,[Parameter(Mandatory=$true)][string]$Checkpoint,[Parameter(Mandatory=$true)][string]$NodeExe,[switch]$Menus,[string]$DistDir='.next-product')
$ErrorActionPreference='Stop'
$app=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$line=Get-Content -LiteralPath (Join-Path $app '.env') | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
$uri=[uri](($line -split '=',2)[1].Trim().Trim('"').Trim("'"))
if($uri.Scheme -notin @('postgres','postgresql') -or $uri.Host -ne '127.0.0.1' -or $uri.Port -ne 5443 -or $uri.AbsolutePath -ne '/behsan_v65'){ throw 'Unexpected database target.' }
$manifest=Get-Content -LiteralPath (Join-Path $Checkpoint 'CHECKPOINT.json') -Raw | ConvertFrom-Json
$dump=Join-Path $Checkpoint $manifest.databaseDump
if((Get-FileHash $dump -Algorithm SHA256).Hash.ToLowerInvariant() -ne $manifest.databaseDumpSha256){ throw 'Dump hash mismatch.' }
if(Get-NetTCPConnection -LocalPort 3106 -State Listen -ErrorAction SilentlyContinue){throw 'QA port 3106 is in use.'}
$parts=$uri.UserInfo.Split(':',2)
$env:PGUSER=[uri]::UnescapeDataString($parts[0]); $env:PGPASSWORD=[uri]::UnescapeDataString($parts[1]); $env:PGHOST='127.0.0.1'; $env:PGPORT='5443'
$name='behsan_entityqa_'+[guid]::NewGuid().ToString('N'); $created=$false; $server=$null; $code=1
try {
  & (Join-Path $PgBin 'createdb.exe') --maintenance-db=postgres $name
  if($LASTEXITCODE -ne 0){throw 'QA database creation failed.'}; $created=$true
  & (Join-Path $PgBin 'pg_restore.exe') --exit-on-error --no-owner --no-privileges --dbname $name $dump
  if($LASTEXITCODE -ne 0){throw 'QA restore failed.'}
  $builder=[UriBuilder]::new($uri); $builder.Path=$name; $env:DATABASE_URL=$builder.Uri.AbsoluteUri
  $env:BEHSAN_NEXT_DIST_DIR=$DistDir; $env:BEHSAN_LOCAL_ORIGIN='http://127.0.0.1:3106'
  $server=Start-Process -FilePath $NodeExe -ArgumentList @('node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3106') -WorkingDirectory $app -WindowStyle Hidden -PassThru
  $ready=$false
  for($i=0;$i -lt 100;$i++) { if($server.HasExited){throw 'QA server exited.'}; try { $null=Invoke-WebRequest -Uri 'http://127.0.0.1:3106/admin/login' -NoProxy -TimeoutSec 2; $ready=$true; break } catch { Start-Sleep -Milliseconds 500 } }
  if(!$ready){throw 'QA server did not start.'}
  Push-Location $app
  try {
    if($Menus) { & pnpm exec tsx qualification/verify-menu-placements.mts *> '..\evidence\v65\menu-placements-qualification.log' }
    else { & pnpm exec tsx qualification/verify-admin-browser.mts *> '..\evidence\v65\admin-browser-qualification.log' }
    $code=$LASTEXITCODE
  }
  finally { Pop-Location }
} finally {
  if($server -and !$server.HasExited){ Stop-Process -Id $server.Id -Force; $server.WaitForExit() }
  if($created) { & (Join-Path $PgBin 'dropdb.exe') --maintenance-db=postgres $name; if($LASTEXITCODE -ne 0){$code=1; Write-Error 'QA database cleanup failed.'} }
  Remove-Item Env:DATABASE_URL,Env:PGPASSWORD,Env:PGUSER,Env:PGHOST,Env:PGPORT -ErrorAction SilentlyContinue
}
exit $code
