"use strict";

/**
 * Scripted neonatal surgery case (lbm < 12 kg) demonstrating bradycardia and rapid desaturation.
 */
RegisterCase({
    title: "Case 5: 3-Week Neonate (4 kg) Inguinal Hernia Repair",
    format: "modern",
    autoDebrief: true,
    imageSet: 1,
    patientCategory: "neonatal",
    leanBodyMass: 4,
    depthCords: 6,
    depthCarina: 9,
    depthTubeInitial: 7,
    volAnDsp: 12,
    coMin: 0.35,
    durationPrep: 12,
    durationSurgery: 130,
    durationClosing: 30,
    initialSat: 98,
    possiblePoints: 1000,
    airwayReactivity: 1.2,
    macFactor: 1.1,
    vo2Factor: 1.4,
    preopMsg:
        "PREOPERATIVE EVALUATION - CASE 5 (NEONATAL)\n" +
        "Patient: 3-week-old term neonate (LBM 4.0 kg), ASA II\n" +
        "Procedure: Open Inguinal Hernia Repair\n" +
        "PMH: Uncomplicated term delivery, normal feeding, high vagal tone.\n" +
        "Note: Quick-Syringe dock automatically scales doses to 4 kg.\n" +
        "Baseline Vitals: HR 148 bpm, BP 68/42 mmHg, SpO2 98%, RR 38, Temp 36.9 C",
    learningObj:
        "Case 5 Learning Objectives:\n" +
        "1. Manage neonatal airway depth (6-9 cm), small tidal volumes (24-36 mL), and rapid desaturation.\n" +
        "2. Recognize neonatal cardiac output dependence on heart rate.\n" +
        "3. Treat acute neonatal bradycardia (C53_neo_brady pattern) promptly with Atropine, Glycopyrrolate, or Epinephrine plus 100% O2.\n" +
        "4. Reverse cleanly and maintain normothermia during awake extubation.",
    initialWhatNext: "Preoxygenate carefully with 100% O2, induce with weight-scaled Sevoflurane or IV agents, place ETT (7 cm), verify gentle neonatal TV (~28-36 mL), and ask Surgeon to Prep.",
    initialRecordMsg: "3-week-old (4 kg) neonate awaiting induction for hernia repair.",
    patient: {
        baseHr: 148,
        spRate: 148,
        baseAbpS: 68,
        baseAbpD: 42,
        baseAbpM: 51,
        spontRr: 38,
        spontTv: 30,
        cardiacOutput: 0.85,
        cvp: 5,
        hct: 45,
        basePot: 4.4,
        glucose: 76,
        temperature: 36.9,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 16,
        sat20: 88, sat40: 96, sat100: 100
    },
    events: [
        {
            id: "c5_neo_intubated",
            when: [{ type: "doa", op: "GT", value: 0.6 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 250,
            log: "Neonatal ETT secured in trachea with bilateral breath sounds.",
            whatNext: "Keep TV around 28-36 mL, warm the patient, maintain Sevoflurane, and ask Surgeon to Prep.",
            recordMsg: "Neonatal airway secured; controlled ventilation started."
        },
        {
            id: "c5_neo_bradycardia",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c5_neo_intubated", op: "GT", value: 18 }],
            points: 0,
            log: "Abrupt neonatal bradycardia with falling saturation during inguinal cord traction.",
            whatNext: "NEONATAL CRISIS: Severe bradycardia drops cardiac output rapidly! Deliver 100% O2 and give weight-scaled Atropine, Glycopyrrolate, or Epinephrine immediately.",
            recordMsg: "Acute neonatal vagal bradycardia (HR falling)!",
            effects: {
                baseHr: 74,
                spRate: 74,
                baseAbpS: 50,
                baseAbpD: 28,
                baseAbpM: 35,
                sat20: 78,
                sat40: 88,
                sat100: 96
            }
        },
        {
            id: "c5_neo_brady_treated",
            when: [
                { type: "eventFired", event: "c5_neo_bradycardia", value: true },
                { type: "hr", op: "GT", value: 108 },
                { type: "o2Sat", op: "GT", value: 92 }
            ],
            points: 350,
            log: "Neonatal heart rate and oxygenation recovered after vagolytic therapy.",
            whatNext: "Maintain normothermia, monitor glucose and SpO2, reverse NMB cleanly with anticholinergic coverage, and extubate awake.",
            recordMsg: "Neonatal heart rate and perfusion restored.",
            effects: {
                baseHr: 146,
                spRate: 146,
                baseAbpS: 68,
                baseAbpD: 42,
                baseAbpM: 51,
                sat20: 88,
                sat40: 96,
                sat100: 100
            }
        },
        {
            id: "c5_neo_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 92 }
            ],
            points: 400,
            log: "Neonate emerged warmly and extubated awake with stable SpO2 and HR.",
            recordMsg: "Neonatal awake extubation complete.",
            finalState: 1
        }
    ],
    debriefMsg:
        "Neonates have high oxygen consumption, low FRC (rapid desaturation), and fixed stroke volume, making cardiac output directly rate-dependent. Treat severe bradycardia promptly with oxygenation and weight-based Atropine or Epinephrine."
});
