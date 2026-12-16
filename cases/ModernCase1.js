"use strict";

RegisterCase({
    title: "Case 1: 42F Laparoscopic Cholecystectomy",
    format: "modern",
    autoDebrief: true,
    imageSet: 3,
    patientCategory: "adult",
    leanBodyMass: 58,
    depthCords: 16,
    depthCarina: 23,
    depthTubeInitial: 20,
    volAnDsp: 72,
    coMin: 1.5,
    durationPrep: 20,
    durationSurgery: 180,
    durationClosing: 45,
    initialSat: 98,
    possiblePoints: 1000,
    fullStomach: false,
    preopMsg:
        "PREOPERATIVE EVALUATION — CASE 1\n" +
        "Patient: 42-year-old female (LBM 58 kg), ASA II\n" +
        "Procedure: Elective Laparoscopic Cholecystectomy\n" +
        "PMH: Symptomatic cholelithiasis, mild GERD (well-controlled)\n" +
        "Reported Allergies: NKDA\n" +
        "Airway Exam: Mallampati I, full neck ROM, thyromental distance > 3 FB.\n" +
        "Baseline Vitals: HR 76 bpm, BP 118/74 mmHg, SpO2 98% RA, Temp 36.8°C\n" +
        "Labs: Hct 39%, K+ 4.1 mEq/L, Glucose 96 mg/dL",
    learningObj:
        "Case 1 Learning Objectives:\n" +
        "1. Perform preoxygenation and smooth IV induction (Propofol + Fentanyl + Rocuronium).\n" +
        "2. Secure airway with ETT and initiate VC-CMV or PC-CMV with Sevoflurane maintenance.\n" +
        "3. Recognize & treat peritoneal insufflation vagal bradycardia (Glycopyrrolate/Atropine).\n" +
        "4. Reverse NMB cleanly (Sugammadex or Neostigmine+Glycopyrrolate) and extubate awake.",
    initialWhatNext: "Preoxygenate with Mask (100% O2), induce with Propofol/Fentanyl/Rocuronium, intubate, and tell the Surgeon to Prep.",
    initialRecordMsg: "42F for Laparoscopic Cholecystectomy awaiting induction.",
    patient: {
        baseHr: 76,
        spRate: 76,
        baseAbpS: 118,
        baseAbpD: 74,
        baseAbpM: 89,
        spontRr: 14,
        spontTv: 440,
        cardiacOutput: 4.8,
        cvp: 7,
        hct: 39,
        basePot: 4.1,
        glucose: 96,
        temperature: 36.8,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 20,
        sat20: 94, sat40: 98, sat100: 100
    },
    events: [
        {
            id: "c1_induced",
            when: [{ type: "doa", op: "GT", value: 0.7 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 250,
            log: "Smooth induction and endotracheal intubation confirmed.",
            whatNext: "Start mechanical ventilation (VENT), dial Sevoflurane ~2%, and ask Surgeon to Prep (OR & Setup tab).",
            recordMsg: "Airway secured with ETT; maintenance initiated."
        },
        {
            id: "c1_vagal_insufflation",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c1_induced", op: "GT", value: 25 }],
            points: 0,
            log: "Peritoneal insufflation triggered vagal bradycardia & mild elevated PIP!",
            whatNext: "CRISIS: Peritoneal stretch caused vagal bradycardia (HR dropping) & elevated PIP! Give Glycopyrrolate or Atropine, ask surgeon to pause if severe, check PEEP/TV.",
            recordMsg: "Pneumoperitoneum vagal bradycardia!",
            onStart: null,
            effects: {
                baseHr: 42,
                spRate: 42,
                contPip: 27,
                rhythm: "Sinus1"
            }
        },
        {
            id: "c1_vagal_treated",
            when: [{ type: "eventFired", event: "c1_vagal_insufflation", value: true }, { type: "hr", op: "GT", value: 62 }],
            points: 300,
            log: "Vagal bradycardia successfully treated; hemodynamics stabilized.",
            whatNext: "Maintain ~1.0 MAC anesthesia during closure, then prepare for reversal and awake extubation.",
            recordMsg: "Hemodynamics restored after vagal reflex."
        },
        {
            id: "c1_emergence_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 92 },
                { type: "map", op: "GT", value: 58 }
            ],
            points: 450,
            log: "Patient emerged smoothly, reversed completely, and extubated cleanly.",
            recordMsg: "Patient extubated awake and stable for PACU.",
            finalState: 1
        }
    ],
    onTick: function () {
        if (ModernEventState && ModernEventState.fired["c1_vagal_insufflation"] && !ModernEventState.fired["c1_vagal_treated"]) {
            PddBaseHr = 42;
        } else if (ModernEventState && ModernEventState.fired["c1_vagal_treated"]) {
            PddBaseHr = 76;
        }
    },
    debriefMsg:
        "Laparoscopic surgery increases intra-abdominal pressure (raising PIP and reducing venous return) and can trigger abrupt vagal bradycardia on peritoneal insufflation. Prompt anticholinergic therapy and ventilatory adjustment preserve cardiac output."
});
