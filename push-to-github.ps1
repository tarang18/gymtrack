# One-Click Push to GitHub for tarang18
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "      Pushing GymTrack to GitHub (tarang18)" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Step 1: Make sure the repo exists on GitHub:" -ForegroundColor Yellow
Write-Host "        https://github.com/new (Name: gymtrack)" -ForegroundColor White
Write-Host ""
Write-Host "Step 2: Pushing commits..." -ForegroundColor Yellow

$repoDir = "C:\Users\rubyg\.gemini\antigravity\scratch\gym-workout-tracker"
Set-Location $repoDir
git push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "SUCCESS! Your repository is now live at:" -ForegroundColor Green
    Write-Host "https://github.com/tarang18/gymtrack" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "If prompted, sign in via your browser to authorize Git Credential Manager as tarang18." -ForegroundColor Yellow
}
Write-Host ""
Read-Host -Prompt "Press Enter to exit"
