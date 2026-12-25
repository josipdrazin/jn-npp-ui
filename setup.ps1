#/*  Visit my other projects on github  */
#/* https://github.com/josipdrazin/html-slideshow-builder */
#/* https://github.com/josipdrazin/npp-edge-dock */
#/* https://github.com/josipdrazin/jn-npp-ui */
#/* https://github.com/josipdrazin/npui-json-inspector */
#/* https://github.com/josipdrazin/npui-outliner-ext */

param(
	[string]$NppDir = "",
	[switch]$Move
)

$ErrorActionPreference = "Stop"
$RepoRoot = $PSScriptRoot

# 1. Auto-detect Notepad++ installations (portable & standard %AppData%)
$candidates = @()
if ($NppDir) {
	$candidates += $NppDir
} else {
	$searchRoots = @(
		(Join-Path $env:ProgramFiles "Notepad++"),
		(Join-Path ${env:ProgramFiles(x86)} "Notepad++"),
		(Join-Path $env:LOCALAPPDATA "Notepad++"),
		(Split-Path $RepoRoot -Parent)
	)
	foreach ($dir in $searchRoots) {
		if ($dir -and (Test-Path (Join-Path $dir "notepad++.exe"))) {
			$candidates += $dir
		}
	}
}

$selectedNpp = $null
if ($candidates.Count -eq 1) {
	$selectedNpp = $candidates[0]
} elseif ($candidates.Count -gt 1) {
	Write-Host "Multiple Notepad++ installations found:" -ForegroundColor Cyan
	for ($i = 0; $i -lt $candidates.Count; $i++) {
		Write-Host "  [$($i + 1)] $($candidates[$i])"
	}
	$choice = [int](Read-Host "Select number") - 1
	$selectedNpp = $candidates[$choice]
}

while (-not $selectedNpp -or -not (Test-Path $selectedNpp)) {
	$selectedNpp = Read-Host "Enter path to your Notepad++ folder (containing notepad++.exe)"
}

# 2. Resolve portable vs %AppData% plugins\Config\jN path
$isPortable = Test-Path (Join-Path $selectedNpp "doLocalConf.xml")
$configBase = if ($isPortable) {
	Join-Path $selectedNpp "plugins\Config\jN"
} else {
	Join-Path $env:APPDATA "Notepad++\plugins\Config\jN"
}

$jnIncludesDir = Join-Path $selectedNpp "plugins\jN\jN\includes"
$cfgIncludesDir = Join-Path $configBase "includes"
$cfgToolsDir    = Join-Path $configBase "tools"
$cfgIconsDir    = Join-Path $configBase "icons"
$cfgConfigDir   = Join-Path $configBase "config"
$cfgScriptsDir  = Join-Path $configBase "scripts"

foreach ($d in @($jnIncludesDir, $cfgIncludesDir, $cfgToolsDir, $cfgIconsDir, $cfgConfigDir, $cfgScriptsDir)) {
	if (-not (Test-Path $d)) {
		New-Item -ItemType Directory -Path $d -Force | Out-Null
	}
}


function Deploy-Files($srcPattern, $destDir) {
	if (-not (Test-Path (Split-Path $srcPattern -Parent))) { return }
	$items = Get-ChildItem -Path $srcPattern -File -ErrorAction SilentlyContinue
	foreach ($item in $items) {
		if ($Move) {
			Move-Item -Path $item.FullName -Destination $destDir -Force
		} else {
			Copy-Item -Path $item.FullName -Destination $destDir -Force
		}
		Write-Host "  -> $($item.Name)  =>  $destDir" -ForegroundColor Green
	}
}

Write-Host "`nDeploying UserLoader & NPPUI to Notepad++ ($($isPortable ? 'Portable' : 'AppData'))..." -ForegroundColor Cyan

# Copy UserLoader.js -> Notepad++\plugins\jN\jN\includes
$loaderSrc = if (Test-Path (Join-Path $RepoRoot "includes\UserLoader.js")) {
	Join-Path $RepoRoot "includes\UserLoader.js"
} else {
	Join-Path $RepoRoot "UserLoader.js"
}
if (Test-Path $loaderSrc) {
	Deploy-Files $loaderSrc $jnIncludesDir
}

# Copy core/*, tools/*, and icons/* -> plugins\Config\jN\...
Deploy-Files (Join-Path $RepoRoot "UserJN\core\*")  $cfgIncludesDir
Deploy-Files (Join-Path $RepoRoot "UserJN\tools\*") $cfgToolsDir
Deploy-Files (Join-Path $RepoRoot "UserJN\icons\*") $cfgIconsDir
Deploy-Files (Join-Path $RepoRoot "UserJN\scripts\*") $cfgScriptsDir

# Copy default config files only if they don't already exist on the user's machine
$configSrcDir = Join-Path $RepoRoot "UserJN\config"
if (Test-Path $configSrcDir) {
	Get-ChildItem -Path $configSrcDir -File | ForEach-Object {
		$destFile = Join-Path $cfgConfigDir $_.Name
		if (-not (Test-Path $destFile)) {
			Copy-Item -Path $_.FullName -Destination $destFile
			Write-Host "  -> $($_.Name) (default)  =>  $cfgConfigDir" -ForegroundColor Green
		} else {
			Write-Host "  -> $($_.Name) (kept existing)  =>  $cfgConfigDir" -ForegroundColor DarkGray
		}
	}
}

Write-Host "`nDone! Restart Notepad++ to load the updated scripts." -ForegroundColor Yellow
