param([Parameter(Mandatory=$true)][string]$Destination,[Parameter(Mandatory=$true)][string]$PgBin)
$ErrorActionPreference='Stop'
$app=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (Test-Path -LiteralPath $Destination) { throw 'Checkpoint destination already exists.' }
$line=Get-Content -LiteralPath (Join-Path $app '.env') | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
$uri=[uri](($line -split '=',2)[1].Trim().Trim('"').Trim("'"))
if ($uri.Scheme -notin @('postgres','postgresql') -or $uri.Host -ne '127.0.0.1' -or $uri.Port -ne 5443 -or $uri.AbsolutePath -ne '/behsan_v65') { throw 'Unexpected database target.' }
$parts=$uri.UserInfo.Split(':',2)
$env:PGUSER=[uri]::UnescapeDataString($parts[0]); $env:PGPASSWORD=[uri]::UnescapeDataString($parts[1]); $env:PGHOST='127.0.0.1'; $env:PGPORT='5443'
try {
  New-Item -ItemType Directory -Path $Destination | Out-Null
  $dump=Join-Path $Destination 'candidate-database.dump'
  & (Join-Path $PgBin 'pg_dump.exe') --format=custom --no-owner --no-acl --file=$dump behsan_v65
  if ($LASTEXITCODE -ne 0) { throw 'Database dump failed.' }
  $sql="SELECT json_build_object('pages',(SELECT count(*) FROM pages),'users',(SELECT count(*) FROM users),'migrations',(SELECT count(*) FROM payload_migrations),'foreign_keys',(SELECT count(*) FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace),'unvalidated_foreign_keys',(SELECT count(*) FROM pg_constraint WHERE contype='f' AND NOT convalidated AND connamespace='public'::regnamespace),'navigation_menus',(SELECT count(*) FROM navigation_menus),'navigation_menu_items',(SELECT count(*) FROM navigation_menu_items),'taxonomies',(SELECT count(*) FROM taxonomies),'medical_entities',(SELECT count(*) FROM medical_entities),'scientific_articles',(SELECT count(*) FROM scientific_articles),'research_evidence',(SELECT count(*) FROM research_evidence),'structured_visuals',(SELECT count(*) FROM structured_visuals),'medical_news',(SELECT count(*) FROM medical_news))"
  $summary=& (Join-Path $PgBin 'psql.exe') -X -A -t -v ON_ERROR_STOP=1 -d behsan_v65 -c $sql
  if ($LASTEXITCODE -ne 0) { throw 'Database summary failed.' }
  $summary | Set-Content -LiteralPath (Join-Path $Destination 'database-summary.json') -Encoding utf8
  $roots=@('src','qualification','tests','public')
  $names=@('.env.example','.dockerignore','.gitignore','.npmrc','.prettierrc.json','.yarnrc','AGENTS.md','docker-compose.yml','Dockerfile','eslint.config.mjs','next-env.d.ts','next.config.ts','package-lock.json','package.json','playwright.config.ts','pnpm-lock.yaml','pnpm-workspace.yaml','README.md','tsconfig.json','vitest.config.mts','vitest.setup.ts')
  $files=@(foreach($root in $roots) { $dir=Join-Path $app $root; if(Test-Path -LiteralPath $dir){ Get-ChildItem -LiteralPath $dir -File -Recurse } })
  $files+=@(foreach($name in $names) { $file=Join-Path $app $name; if(Test-Path -LiteralPath $file -PathType Leaf){ Get-Item -LiteralPath $file } })
  Add-Type -AssemblyName System.IO.Compression
  $zipPath=Join-Path $Destination 'source.zip'
  $stream=[IO.File]::Open($zipPath,[IO.FileMode]::CreateNew)
  $zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
  $manifest=@()
  try {
    foreach($file in ($files | Sort-Object FullName)) {
      $relative=$file.FullName.Substring($app.Length+1).Replace('\','/')
      if($relative -match '(^|/)(\.env($|\.)|node_modules|\.next|.*\.log$)' -and $relative -ne '.env.example') { throw "Unexpected sensitive or generated source: $relative" }
      $entry=$zip.CreateEntry($relative,[IO.Compression.CompressionLevel]::Optimal)
      $inputStream=[IO.File]::OpenRead($file.FullName); $outputStream=$entry.Open()
      try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose(); $inputStream.Dispose() }
      $manifest+=@{path=$relative;sha256=(Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
    }
  } finally { $zip.Dispose(); $stream.Dispose() }
  $manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $Destination 'source-manifest.json') -Encoding utf8
  $zip=[IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    if($zip.Entries.Count -ne $manifest.Count){ throw 'Source file count mismatch.' }
    $sha=[Security.Cryptography.SHA256]::Create()
    foreach($record in $manifest) {
      $entry=$zip.GetEntry($record.path); if(!$entry){ throw 'Source entry missing.' }
      $inputStream=$entry.Open()
      try { $actual=[Convert]::ToHexString($sha.ComputeHash($inputStream)).ToLowerInvariant() } finally { $inputStream.Dispose() }
      if($actual -ne $record.sha256){ throw "Source hash mismatch: $($record.path)" }
    }
    $sha.Dispose()
  } finally { $zip.Dispose() }
  @{createdUtc=[DateTime]::UtcNow.ToString('o');databaseDump='candidate-database.dump';databaseDumpSha256=(Get-FileHash $dump -Algorithm SHA256).Hash.ToLowerInvariant();databaseSummary='database-summary.json';sourceArchive='source.zip';sourceArchiveSha256=(Get-FileHash $zipPath -Algorithm SHA256).Hash.ToLowerInvariant();sourceFiles=$manifest.Count;sourceEntriesVerified=$true;privateDatabaseBackup=$true} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $Destination 'CHECKPOINT.json') -Encoding utf8
} finally { Remove-Item Env:PGPASSWORD,Env:PGUSER,Env:PGHOST,Env:PGPORT -ErrorAction SilentlyContinue }

