"use strict";

/**
 * Focused 5-8 minute Malignant Hyperthermia crisis drill.
 */
RegisterCase({
    title: "Drill 1: Malignant Hyperthermia Crisis",
    format: "modern",
    autoDebrief: true,
    imageSet: 4,
    patientCategory: "adult",
    leanBodyMass: 70,
    depthCords: 18,
    depthCarina: 25,
    depthTubeInitial: 22,
    volAnDsp: 80,
    coMin: 1.4,
    durationPrep: 10,
    durationSurgery: 90,
    durationClosing: 20,
    initialSat: 98,
    possiblePoints: 1000,
    mhSusceptible: true,
    preopMsg:
        "CRISIS DRILL 1 - MALIGNANT HYPERTHERMIA (5-8 MIN)\n" +
        "Patient: 26-year-old male (LBM 70 kg), ASA I\n" +
        "Scenario: Immediately following volatile induction and intubation, EtCO2, heart rate, and temperature escalate rapidly.\n" +
        "Goal: Recognize MH, discontinue triggering agents, hyperventilate with 100% O2, give Dantrolene 2.5 mg/kg IV, and actively cool.",
    learningObj:
        "MH Drill Objectives:\n" +
        "1. Turn volatile vaporizer off immediately and switch to 100% O2 high fresh-gas flow.\n" +
        "2. Administer Dantrolene (175-200 mg IV for 70 kg) promptly.\n" +
        "3. Initiate active cooling (iced IV, ice packs, or iced lavage).\n" +
        "4. Monitor hyperkalemia and hypercapnia with ABG/electrolytes.",
    initialWhatNext: "DRILL ACTIVE: Induce and intubate or watch monitors as hypermetabolism develops. Discontinue volatile gas, give Dantrolene, and cool actively.",
    initialRecordMsg: "MH Crisis Drill started - 26M post-induction.",
    patient: {
        baseHr: 84,
        spRate: 84,
        baseAbpS: 124,
        baseAbpD: 78,
        baseAbpM: 93,
        spontRr: 14,
        spontTv: 500,
        cardiacOutput: 5.5,
        cvp: 6,
        hct: 42,
        basePot: 4.3,
        glucose: 98,
        temperature: 37.2,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 20,
        sat20: 94, sat40: 98, sat100: 100
    },
    events: [
        {
            id: "dmh_triggered",
            when: [{ type: "timeSinceCaseStart", op: "GT", value: 18 }],
            points: 0,
            log: "Sharp rise in EtCO2, tachycardia, rigidity, and hyperthermia detected!",
            whatNext: "CRISIS: Malignant Hyperthermia! Turn OFF volatile agent (MAC < 0.35), flush 100% O2, give Dantrolene 2.5 mg/kg IV, and activate cooling (OR & Setup / Chart).",
            recordMsg: "Fulminant MH signs: rising EtCO2, tachycardia, fever!",
            effects: {
                hiCo2ProdFlag: true,
                temperature: 39.6,
                baseHr: 138,
                spRate: 138,
                baseAbpS: 146,
                baseAbpD: 88,
                baseAbpM: 107,
                basePot: 5.8
            }
        },
        {
            id: "dmh_dantrolene",
            when: [{ type: "eventFired", event: "dmh_triggered", value: true }, { type: "drugGiven", drug: "Dantrolene", value: true }],
            points: 400,
            log: "Dantrolene administered; RyR1 calcium release antagonized.",
            whatNext: "Ensure volatile agent is OFF (MAC < 0.35) and apply cooling measures (iced IV, ice packs, or iced lavage).",
            recordMsg: "Dantrolene bolus given for MH crisis."
        },
        {
            id: "dmh_resolved",
            when: [
                { type: "eventFired", event: "dmh_dantrolene", value: true },
                { type: "mac", op: "LT", value: 0.35 },
                { type: "timeSinceEvent", event: "dmh_dantrolene", op: "GT", value: 12 }
            ],
            points: 600,
            log: "MH hypermetabolism abated; EtCO2 and heart rate returning toward baseline.",
            recordMsg: "MH Crisis Drill passed - hypermetabolism controlled.",
            effects: {
                hiCo2ProdFlag: false,
                temperature: 37.6,
                baseHr: 92,
                spRate: 92,
                baseAbpS: 122,
                baseAbpD: 76,
                baseAbpM: 91,
                basePot: 4.7
            },
            finalState: 1
        }
    ],
    debriefMsg:
        "Malignant hyperthermia is a hypermetabolic crisis triggered by volatile agents or succinylcholine. Immediate trigger removal, 100% O2 hyperventilation, Dantrolene 2.5 mg/kg IV (repeated as needed), cooling, and hyperkalemia management are lifesaving."
});
