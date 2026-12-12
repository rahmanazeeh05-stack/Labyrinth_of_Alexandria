.PHONY: run stop

# Start the API and Angular client in separate PowerShell windows.
run: stop
	powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -ArgumentList '-NoExit','-Command','Set-Location ''$(CURDIR)''; mvn -f server/pom.xml spring-boot:run'; Start-Process powershell -ArgumentList '-NoExit','-Command','npx ng serve --proxy-config proxy.conf.json' -WorkingDirectory '$(CURDIR)\client'"

# Stop only processes currently listening on the app ports.
stop:
	powershell -NoProfile -ExecutionPolicy Bypass -Command "@(8080,4200) | ForEach-Object { $$port = $$_; Get-NetTCPConnection -LocalPort $$port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $$_ -Force -ErrorAction SilentlyContinue } }"
