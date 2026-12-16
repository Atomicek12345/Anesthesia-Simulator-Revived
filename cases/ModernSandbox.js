"use strict";

RegisterCase({
    title: "Clinical Sandbox: Open OR Exploration",
    format: "modern",
    autoDebrief: false,
    imageSet: 4,
    patientCategory: "adult",
    leanBodyMass: 70,
    depthCords: 18,
    depthCarina: 25,
    depthTubeInitial: 22,
    volAnDsp: 80,
    coMin: 1.2,
    durationPrep: 20,
    durationSurgery: 600,
    durationClosing: 60,
    initialSat: 99,
    possiblePoints: 1000,
    preopMsg:
        "CLINICAL SANDBOX MODE\n" +
        "Patient: 32-year-old healthy adult (LBM 70 kg), ASA I\n" +
        "Purpose: Unscripted physiology & pharmacology sandbox.\n\n" +
        "Explore freely:\n" +
        "• Bayer-dithered sagittal airway monitor & circular laryngoscopy/fiberoptic views\n" +
        "• Ventilator modes (VC-CMV, PC-CMV, PSV) + Manual Bag + APL valve\n" +
        "• All 53 drugs with ISO 26825 color coding & 3-compartment PK/PD kinetics\n" +
        "• Invasive lines (Art-Line, CVP, PA Cath, CO), nerve stimulator (TOF/Tetanus), AIMS Trend",
    learningObj:
        "Open Clinical Sandbox:\n" +
        "Test induction pharmacology, neuromuscular blockade & reversals, volatile gas uptake (Sevo/Des/Iso), airway maneuvers, and hemodynamic titration without scripted pass/fail limits.",
    initialWhatNext: "Sandbox active: explore airway devices, ventilator modes, anesthesia gases, and medications at your own pace.",
    initialRecordMsg: "Sandbox patient resting comfortably in OR.",
    patient: {
        baseHr: 72,
        spRate: 72,
        baseAbpS: 120,
        baseAbpD: 76,
        baseAbpM: 91,
        spontRr: 14,
        spontTv: 500,
        cardiacOutput: 5.4,
        cvp: 6,
        hct: 42,
        basePot: 4.1,
        glucose: 98,
        temperature: 36.9,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 20,
        sat20: 95, sat40: 99, sat100: 100
    },
    events: [],
    debriefMsg: "Sandbox session reviewed. Check the AIMS Trend Chart and Event Log for physiological responses to your interventions."
});
