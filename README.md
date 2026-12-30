# Anevia Simulator

## [**Use Online!**](https://atomicek12345.github.io/Anevia-Simulator/)

An advanced anesthesia simulator with a 3-compartment PK/PD engine, dynamic real-time modeled waveforms + vitals, and many more features.

<img width="1919" height="1079" alt="Screen snip 2026-12-30 002644" src="https://github.com/user-attachments/assets/f32b00f3-94dc-478b-990b-a0d95b5888d2" />

# Installation

No Python or terminal setup is required on Windows; Linux and macOS use the built-in `python3`. The installers automatically fetch the latest build from this repository, install it, and create a Desktop shortcut.

## Note that we are in the middle of development so do not expect perfect functionality and reliability. **Many features are yet to come!** If you find bugs or want to suggest improvements, please open an [**Issue**](https://github.com/Atomicek12345/Anevia-Simulator/issues/new) here on GitHub, thank you.

> **Install Location:**
> - **Windows:** `%USERPROFILE%\AneviaSimulator`
> - **Linux / macOS:** `~/AneviaSimulator`

---

### Windows (10 / 11)

1. Download **`AneviaSim-SetupWin.exe`** from the [Latest Release](https://github.com/Atomicek12345/Anevia-Simulator/releases/latest).
2. Double-click **`AneviaSim-SetupWin.exe`** to run it.
   - *If Windows SmartScreen appears, click **More info** -> **Run anyway**.* (It is a web app; if you do not trust this repo, you are welcome to look into the code.)
3. Wait ~10-15 seconds for the latest release archive to finish downloading and extracting.
4. Once complete, an **Anevia Simulator** shortcut will be added to your **Desktop** and **Start Menu**.
5. Launch **Anevia Simulator** from your Desktop or Start Menu (the local server opens both the simulator and the Quick Lookup tool automatically).

---

### Linux and macOS

1. Download **`linux_mac_installer.sh`** from the [Latest Release](https://github.com/Atomicek12345/Anevia-Simulator/releases/latest).
2. Open a terminal in the folder where you saved the file and run:
   ```bash
   chmod +x linux_mac_installer.sh
   ./linux_mac_installer.sh
   ```
3. An **Anevia Simulator** shortcut will be created on your Desktop and in your Applications menu (launching both the simulator and the Quick Lookup tool automatically).

## Updating

Run the installer again to update in place (saved browser profiles and career stats inside `profiles/` are preserved).

## Manual installation

1. Download the latest **`AneviaSimulator.zip`** from the [Latest Release](https://github.com/Atomicek12345/Anevia-Simulator/releases/latest).
2. Extract it.
3. Run the desired start script (`StartServer.ps1` for Windows; `StartServer.sh` or `StartServer.py` for macOS/Linux).

## **To uninstall: Delete the `AneviaSimulator` folder in your user directory and remove the `Anevia Simulator` shortcut from your Desktop.**

<img width="1919" height="1079" alt="Screen snip 2026-12-30 002735" src="https://github.com/user-attachments/assets/d72caba4-9eb5-47bb-9b79-b5b5af5edfea" />

**Disclaimer:** <br>
For education only. Not for clinical use. <br>
All original trademarks, media, and case scenarios remain the intellectual property of their parent corporations. <br>
No commercial use is intended or permitted without permission from Atomicek12345 (only individual use is permitted without a license). <br>

If you encounter any difficulties, you can always DM me here or on Discord: atomicek1234
