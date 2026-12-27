@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PYTHONUTF8=1
if not exist .venv\Scripts\python.exe python -m venv .venv
.venv\Scripts\python -m pip install -q vieneu soundfile || (echo Loi cai thu vien. Can Python 3.10 den 3.13 ban 64-bit. & pause & exit /b 1)
.venv\Scripts\python mo_cong_cu.py
pause
