"use strict";

var AboutAnesthSim = {
    aboutinfo:
        "Anevia Simulator\n" +
        "Client-side anesthesia workstation simulator built with vanilla JavaScript, WebGL, Canvas, and Web Audio.\n\n" +
        "Features:\n" +
        "- WebGL waveform monitor (250 Hz ECG II/V5, ABP, CVP, PAP, PAWP, SpO2; 125 Hz capnography and airway pressure; 50 Hz EEG)\n" +
        "- Real-time P-V and F-V spirometry loops, ventilator modes, gas mixer with hypoxic guard, and vaporizers (Sevoflurane, Desflurane, Isoflurane, N2O)\n" +
        "- 3-compartment mammillary PK/PD engine (53 IV profiles) plus 17 spinal and epidural neuraxial profiles\n" +
        "- 72 medications with ISO 26825 syringe labeling, baroreflex feedback, and Severinghaus O2-Hb dissociation\n" +
        "- 12 ECG arrhythmia classifications with electrolyte and temperature feedback\n" +
        "- IEC 60601-1-8 alarm engine with priority ranking, configurable limits, 120 s silence, and audio burst queuing\n" +
        "- Web Audio SpO2 pitch-modulated pulse tone synthesizer\n" +
        "- 47 clinical complications and procedural Career Generator spanning neonatal, pediatric, adult, and elderly patients\n" +
        "- Scripted teaching cases, Sandbox mode, AIMS charting, trend plots, and point-of-care OR labs\n\n" +
        "For education only. Not for clinical use."
};