"use strict";

/**
 * Focused 5-8 minute Local Anesthetic Systemic Toxicity (LAST) crisis drill.
 */
RegisterCase({
    title: "Drill 4: Local Anesthetic Systemic Toxicity (LAST)",
    format: "modern",
    autoDebrief: true,
    imageSet: 3,
    patientCategory: "adult",
    leanBodyMass: 68,
    depthCords: 17,
    depthCarina: 24,
    depthTubeInitial: 21,
    volAnDsp: 78,
    coMin: 1.4,
    durationPrep: 10,
    durationSurgery: 90,
    durationClosing: 20,
    initialSat: 97,
    possiblePoints: 1000,
    preopMsg:
        "CRISIS DRILL 4 - LOCAL ANESTHETIC SYSTEMIC TOXICITY (5-8 MIN)\n" +
        "Patient: 52-year-old female (LBM 68 kg), ASA II\n" +
        "Scenario: Minutes after an interscalene/supraclavicular nerve block, patient develops tinnitus, agitation, arrhythmias, and cardiovascular collapse.\n" +
        "Goal: Secure oxygenation, administer 20% Lipid Emulsion bolus promptly, and support hemodynamics without local anesthetics or propofol overload.",
    learningObj:
        "LAST Drill Objectives:\n" +
        "1. Recognize abrupt ventricular ectopy and hypotension after regional blockade as LAST.\n" +
        "2. Administer 20% Lipid Emulsion bolus (1.5 mL/kg, ~100 mL) early.\n" +
        "3. Protect the airway and oxygenate with 100% O2 to prevent acidosis/hypoxia.\n" +
        "4. Use reduced-dose Epinephrine (< 1 mcg/kg) if needed and avoid Lidocaine.",
    initialWhatNext: "DRILL ACTIVE: Watch for arrhythmia and hemodynamic collapse post-nerve block. Give Lipid Emulsion immediately and support airway/oxygenation.",
    initialRecordMsg: "LAST Crisis Drill started - post-regional block.",
    patient: {
        baseHr: 94,
        spRate: 94,
        baseAbpS: 118,
        baseAbpD: 72,
        baseAbpM: 87,
        spontRr: 18,
        spontTv: 450,
        cardiacOutput: 4.8,
        cvp: 6,
        hct: 39,
        basePot: 4.2,
        glucose: 102,
        temperature: 36.8,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 20,
        sat20: 92, sat40: 97, sat100: 100
    },
    events: [
        {
            id: "dlast_onset",
            when: [{ type: "timeSinceCaseStart", op: "GT", value: 14 }],
            points: 0,
            log: "Patient reports tinnitus and metallic taste, followed by ventricular bigeminy and falling BP!",
            whatNext: "CRISIS: LAST! Give 20% Lipid Emulsion (Drugs & IVs tab) immediately, oxygenate with 100% O2, and avoid Lidocaine/large Propofol boluses!",
            recordMsg: "LAST onset: ventricular ectopy and cardiovascular collapse.",
            effects: {
                baseAbpS: 68,
                baseAbpD: 38,
                baseAbpM: 48,
                baseHr: 120,
                spRate: 120,
                cardiacOutput: 2.6,
                rhythm: "Bigeminy",
                mentalStatusMsg: "Patient is agitated, confused, and developing seizure-like activity."
            }
        },
        {
            id: "dlast_lipid",
            when: [{ type: "eventFired", event: "dlast_onset", value: true }, { type: "drugGiven", drug: "LipidEmulsion", value: true }],
            points: 500,
            log: "20% Lipid Emulsion bolus administered; lipid sink sequestering local anesthetic.",
            whatNext: "Continue 100% O2 oxygenation and monitor rhythm and MAP recovery.",
            recordMsg: "20% Lipid Emulsion given for LAST."
        },
        {
            id: "dlast_resolved",
            when: [
                { type: "eventFired", event: "dlast_lipid", value: true },
                { type: "timeSinceEvent", event: "dlast_lipid", op: "GT", value: 14 }
            ],
            points: 500,
            log: "Sinus rhythm and cardiac output stabilized after Lipid Emulsion resuscitation.",
            recordMsg: "LAST Drill passed - cardiac toxicity reversed.",
            effects: {
                baseAbpS: 116,
                baseAbpD: 70,
                baseAbpM: 85,
                baseHr: 84,
                spRate: 84,
                cardiacOutput: 4.8,
                rhythm: "Sinus1",
                mentalStatusMsg: "Neurologic status improving with stable hemodynamics."
            },
            finalState: 1
        }
    ],
    debriefMsg:
        "LAST presents with CNS excitation/seizures followed by myocardial depression and malignant arrhythmias. Immediate airway protection, 100% O2, early 20% Lipid Emulsion (1.5 mL/kg bolus + infusion), and avoidance of Lidocaine/high-dose Epinephrine are critical."
});
