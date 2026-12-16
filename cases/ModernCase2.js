"use strict";

RegisterCase({
    title: "Case 2: 34M Trauma Exploratory Laparotomy (RSI)",
    format: "modern",
    autoDebrief: true,
    imageSet: 4,
    patientCategory: "adult",
    leanBodyMass: 74,
    depthCords: 18,
    depthCarina: 25,
    depthTubeInitial: 22,
    volAnDsp: 85,
    coMin: 1.8,
    durationPrep: 15,
    durationSurgery: 190,
    durationClosing: 45,
    initialSat: 96,
    fullStomach: true,
    possiblePoints: 1000,
    preopMsg:
        "PREOPERATIVE EVALUATION — CASE 2 (TRAUMA)\n" +
        "Patient: 34-year-old male (LBM 74 kg), ASA IIIE\n" +
        "Procedure: Emergent Exploratory Laparotomy (Splenic Laceration)\n" +
        "NPO Status: FULL STOMACH (ate 1 hour prior to MVC) — RSI INDICATED!\n" +
        "Reported Allergies: NKDA\n" +
        "Baseline Vitals: HR 104 bpm, BP 98/64 mmHg, SpO2 96% on O2, Temp 36.4°C\n" +
        "Labs: Hct 31%, K+ 4.2 mEq/L, Glucose 134 mg/dL",
    learningObj:
        "Case 2 Learning Objectives:\n" +
        "1. Perform Rapid Sequence Induction (100% O2 preoxygenation, Cricoid pressure, Etomidate/Propofol + Succinylcholine/Rocuronium, prompt ETT).\n" +
        "2. Resuscitate acute intraoperative hemorrhage using LR/Albumin/PRBCs and titrated vasopressors.\n" +
        "3. Maintain normothermia and safely emerge once hemostasis is achieved.",
    initialWhatNext: "FULL STOMACH: Preoxygenate with 100% O2, apply Cricoid Pressure, induce RSI (Etomidate/Propofol + Succinylcholine/Rocuronium), and intubate immediately!",
    initialRecordMsg: "Trauma patient on OR table — hypovolemic & full stomach.",
    patient: {
        baseHr: 104,
        spRate: 104,
        baseAbpS: 98,
        baseAbpD: 64,
        baseAbpM: 75,
        spontRr: 20,
        spontTv: 480,
        cardiacOutput: 4.3,
        cvp: 4,
        hct: 31,
        basePot: 4.2,
        glucose: 134,
        temperature: 36.4,
        laryTubeSuccess: 1,
        lmaSuccessFlag: false,
        fullStomach: true,
        contPip: 22,
        sat20: 91, sat40: 96, sat100: 99
    },
    events: [
        {
            id: "c2_rsi_done",
            when: [{ type: "doa", op: "GT", value: 0.65 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 250,
            log: "RSI airway secured cleanly; release cricoid pressure and ventilate.",
            whatNext: "Release cricoid if still active, insert Art-Line (OR & Setup tab), start LR/PRBC access, and tell Surgeon to Prep!",
            recordMsg: "Trauma RSI complete; ETT in trachea."
        },
        {
            id: "c2_hemorrhage_onset",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c2_rsi_done", op: "GT", value: 20 }],
            points: 0,
            log: "Massive splenic hemorrhage triggered on surgical exploration!",
            whatNext: "CRISIS: Hemorrhagic shock! Infuse PRBCs + LR bolus (Drugs & IVs tab), give TranexamicAcid, support MAP with Phenylephrine/Epinephrine/Norepinephrine!",
            recordMsg: "Active splenic hemorrhage!",
            effects: {
                rateEbl: 520,
                baseAbpS: 68,
                baseAbpD: 40,
                baseAbpM: 49,
                baseHr: 132
            }
        },
        {
            id: "c2_hemostasis",
            when: [{ type: "eventFired", event: "c2_hemorrhage_onset", value: true }, { type: "tFluid", op: "GT", value: 750 }],
            points: 350,
            log: "Volume resuscitation & hemostasis restored perfusion.",
            whatNext: "Monitor Hct/ABG (Labs tab), keep patient warm, and prepare for safe emergence.",
            recordMsg: "Bleeding controlled; BP stabilizing.",
            effects: {
                rateEbl: 30,
                baseAbpS: 112,
                baseAbpD: 68,
                baseAbpM: 83,
                baseHr: 88
            }
        },
        {
            id: "c2_emergence_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 92 },
                { type: "map", op: "GT", value: 58 }
            ],
            points: 400,
            log: "Trauma laparotomy completed with stable extubation.",
            recordMsg: "Patient extubated safely after trauma laparotomy.",
            finalState: 1
        }
    ],
    onTick: function () {
        if (ModernEventState && ModernEventState.fired["c2_hemorrhage_onset"] && !ModernEventState.fired["c2_hemostasis"]) {
            PddBaseAbpS = 68;
            PddBaseAbpD = 40;
            PddBaseAbpM = 49;
            PddBaseHr = 132;
        } else if (ModernEventState && ModernEventState.fired["c2_hemostasis"]) {
            PddBaseAbpS = 112;
            PddBaseAbpD = 68;
            PddBaseAbpM = 83;
            PddBaseHr = 88;
        }
    },
    debriefMsg:
        "Full-stomach trauma requires rapid airway protection (preoxygenation + RSI) and aggressive intravascular resuscitation (balanced crystalloids + PRBCs + TXA) alongside vasopressor bridging until surgical hemostasis."
});
