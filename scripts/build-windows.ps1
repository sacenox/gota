param(
    [string]$OutDir = "build"
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$Targets = @(
    @{ Entry = "gota_native_triangle.main"; Out = Join-Path $OutDir "native_triangle.exe" },
    @{ Entry = "gota_native_2d.main"; Out = Join-Path $OutDir "native_2d.exe" },
    @{ Entry = "gota_native_3d.main"; Out = Join-Path $OutDir "native_3d.exe" },
    @{ Entry = "gota_native_sandbox.main"; Out = Join-Path $OutDir "native_sandbox.exe" },
    @{ Entry = "gota_native_coop_lobby.main"; Out = Join-Path $OutDir "native_coop_lobby.exe" },
    @{ Entry = "gota_native_path_a_showcase.main"; Out = Join-Path $OutDir "native_path_a_showcase.exe" }
)

foreach ($T in $Targets) {
    Write-Output "Building $($T.Entry) -> $($T.Out)"
    & blood build $T.Entry --release -o $T.Out
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
}
