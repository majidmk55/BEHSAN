param([Parameter(Mandatory=$true)][string]$NodeExe)
$ErrorActionPreference='Stop'
$app=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$line=Get-Content -LiteralPath (Join-Path $app '.env') | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
$uri=[uri](($line -split '=',2)[1].Trim().Trim('"').Trim("'"))
if($uri.Scheme -notin @('postgres','postgresql') -or $uri.Host -ne '127.0.0.1' -or $uri.Port -ne 5443 -or $uri.AbsolutePath -ne '/behsan_v66'){throw 'Unexpected database target.'}
$env:DATABASE_URL=$uri.AbsoluteUri
$env:BEHSAN_NEXT_DIST_DIR='.next-v66'
Push-Location $app
try { & $NodeExe 'node_modules/next/dist/bin/next' start --hostname 127.0.0.1 --port 3116 }
finally { Pop-Location; Remove-Item Env:DATABASE_URL,Env:BEHSAN_NEXT_DIST_DIR -ErrorAction SilentlyContinue }
