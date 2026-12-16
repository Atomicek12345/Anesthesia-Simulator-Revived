# Anesthesia Simulator - Revived

## [**Page with tools!**](https://atomicek12345.github.io/Anesthesia-Simulator-Revived/)

An advanced anesthesia simulor with a 3-compartment PK/PD engine, dynamic real time modeled waveforms + vitals and many more.

<img width="1919" height="1079" alt="v5" src="https://github.com/user-attachments/assets/f743d245-a1fc-471c-ba38-8a29074e15f5" />

# Installation

No Python or terminal setup is required. The installers automatically fetches the latest patch from this repository, applies the mod and creates a Desktop shortcut.
## Note that we are in the middle of development so do not expect perfect functionality and reliability. **Many features are yet to come!** If you find bugs or wanna suggest improvements, please open an [**Issue**](https://github.com/Atomicek12345/Anesthesia-Simulator-Revived/issues/new) here on Github, thank you.

> **Install Location:**
> - **Windows:** `%USERPROFILE%\AnesthesiaSimulator6Revived`
> - **Linux / macOS:** `~/AnesthesiaSimulator6Revived`

---

### Windows (10 / 11)

1. You may download **`AnesthesiaSimRevived-SetupWin.exe`** from the [Latest Release](https://github.com/Atomicek12345/Anesthesia-Simulator-6-Revived/releases/latest) (or directly from this repository).
2. Double-click **`AnesthesiaSimRevived-SetupWin.exe`** to run it.
   - *If Windows SmartScreen appears, click **More info** → **Run anyway**.* (Its a web app, if you do not trust this repo, you are welcome to look into the code.)
3. Wait ~10–15 seconds for the base files and patch to finish downloading.
4. Once complete, shortcuts for **Anesthesia Simulator Revived** and **Anesthesia Lookup** will be added to your **Desktop**.
5. Launch the app from your desktop.

---

### Linux & macOS

1. You may download **`install_linux_mac.sh`** from the [Latest Release](https://github.com/Atomicek12345/Anesthesia-Simulator-6-Revived/releases/latest) (or directly from this repository).
2. Open a terminal in the folder where you saved the file and run:
   ```bash
   chmod +x install_linux_mac.sh
   ./install_linux_mac.sh

## Updating
For updating your currently installed build, delete the apps folder and run one of the installation scripts again which will update your build.

## Manual installation

1. Make sure you have all the **349 original DEMO files** in a clean folder on your computer.
2. You may use a file verification [web app](https://atomicek12345.github.io/Anesthesia-Simulator-6-Revived/verify.html) supplied by this repo.
3. Make a backup of the unmodified files for future updates.
4. Download `anesthesia_mod.patch` from the latest **BETA** release and place it directly inside that same folder (alongside the original files).
5. Open a terminal or command prompt inside your game folder.
6. Run the following command to apply the changes:
```bash
git apply --whitespace=nowarn anesthesia_mod.patch
```

## **To uninstall: Delete the AnesthesiaSimulatorRevived folder in your user directory and remove the shortcut from your Desktop.**

<img width="1905" height="1079" alt="Beta lookup tool!" src="https://github.com/user-attachments/assets/dce4c217-0ca1-42fd-93d0-3bab9dab40e4" />

Troubleshooting
"Patch does not apply" error: Ensure your base folder contains the exact, unedited 349 files from the demo program and that no files have been renamed or moved.

Reverting changes: To undo the mod and restore the original game, run:
```bash
git apply -R anesthesia_mod.patch
```
**Disclaimer:** <br>
This is an educational project. <br>
All original trademarks, media, and case scenarios remain the intellectual property of their parent corporations. <br>
No commercial use is intended or permitted without the permission from Atomicek12345. <br>
This project is not in any way endorsed, affiliated or supported by the Anesoft Corporation.<br>

If you encounter any difficulties, you can always DM me here or on Discord: atomicek1234
