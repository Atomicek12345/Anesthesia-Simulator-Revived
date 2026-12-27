"use strict";

RegisterCase({
    title: "Case 3: 5yo (18 kg) Pediatric Tonsillectomy & Reactive Airway",
    format: "modern",
    autoDebrief: true,
    imageSet: 1,
    patientCategory: "pediatric",
    leanBodyMass: 18,
    depthCords: 11,
    depthCarina: 16,
    depthTubeInitial: 14,
    volAnDsp: 30,
    coMin: 0.9,
    durationPrep: 15,
    durationSurgery: 150,
    durationClosing: 35,
    initialSat: 98,
    possiblePoints: 1000,
    airwayReactivity: 1.25,
    macFactor: 1.15,
    preopMsg:
        "PREOPERATIVE EVALUATION - CASE 3 (PEDIATRIC)\n" +
        "Patient: 5-year-old male (Lean Body Mass: 18 kg), ASA II\n" +
        "Procedure: Tonsillectomy & Adenoidectomy\n" +
        "PMH: Recurrent tonsillitis, mild reactive airway disease (recent URI 2 weeks ago)\n" +
        "Note: Quick-Syringe dock automatically scales doses to 18 kg (1/4 adult dose)!\n" +
        "Baseline Vitals: HR 108 bpm, BP 92/56 mmHg, SpO2 98%, RR 22, Temp 36.9°C",
    learningObj:
        "Case 3 Learning Objectives:\n" +
        "1. Manage pediatric weight-scaled pharmacology and inhalational/IV induction.\n" +
        "2. Recognize & treat intraoperative pediatric bronchospasm (Albuterol + Sevoflurane + 100% O2).\n" +
        "3. Achieve smooth emergence without post-extubation laryngospasm.",
    initialWhatNext: "Preoxygenate with Mask (100% O2), induce (Sevoflurane or Propofol+Fentanyl+Rocuronium - weight-scaled!), place ETT (14 cm), and start VENT.",
    initialRecordMsg: "5yo (18 kg) child in OR for Tonsillectomy.",
    patient: {
        baseHr: 108,
        spRate: 108,
        baseAbpS: 92,
        baseAbpD: 56,
        baseAbpM: 68,
        spontRr: 22,
        spontTv: 145,
        cardiacOutput: 1.9,
        cvp: 6,
        hct: 37,
        basePot: 4.2,
        glucose: 92,
        temperature: 36.9,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 18,
        sat20: 93, sat40: 98, sat100: 100
    },
    events: [
        {
            id: "c3_intubated",
            when: [{ type: "doa", op: "GT", value: 0.65 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 250,
            log: "Pediatric airway secured smoothly with cuffed ETT.",
            whatNext: "Verify pediatric tidal volume (~120-160 mL) and ask Surgeon to Prep (OR & Setup tab).",
            recordMsg: "Pediatric ETT confirmed in trachea."
        },
        {
            id: "c3_bronchospasm",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c3_intubated", op: "GT", value: 20 }],
            points: 0,
            log: "Reactive airway triggered severe pediatric bronchospasm (high PIP, falling SpO2)!",
            whatNext: "CRISIS: Pediatric bronchospasm! Give Albuterol, deepen Sevoflurane (MAC > 1.3), or give low-dose Epinephrine, and deliver 100% O2!",
            recordMsg: "Severe bronchospasm during airway surgery!",
            effects: {
                contPip: 39,
                airwayStr: "restricted",
                sat20: 80,
                sat40: 88,
                sat100: 95,
                breathSoundsMsg: "Tight bilateral expiratory wheezing; markedly elevated peak airway pressure."
            }
        },
        {
            id: "c3_bronch_cleared",
            when: [
                { type: "eventFired", event: "c3_bronchospasm", value: true },
                { type: "eventFired", event: "c3_bronch_cleared_gas", value: false },
                { type: "eventFired", event: "c3_bronch_cleared_epi", value: false },
                { type: "drugGiven", drug: "Albuterol", value: true },
                { type: "o2Sat", op: "GT", value: 93 }
            ],
            points: 350,
            log: "Bronchospasm resolved cleanly with Albuterol and oxygenation.",
            whatNext: "Complete surgery, suction secretions before extubation, ensure full NMB reversal, and extubate awake!",
            recordMsg: "Airway mechanics normalized.",
            effects: {
                contPip: 19,
                airwayStr: "nl",
                sat20: 93,
                sat40: 98,
                sat100: 100,
                breathSoundsMsg: "Breath sounds clear bilaterally."
            }
        },
        {
            id: "c3_bronch_cleared_gas",
            when: [
                { type: "eventFired", event: "c3_bronchospasm", value: true },
                { type: "eventFired", event: "c3_bronch_cleared", value: false },
                { type: "eventFired", event: "c3_bronch_cleared_epi", value: false },
                { type: "mac", op: "GT", value: 1.3 },
                { type: "o2Sat", op: "GT", value: 93 }
            ],
            points: 350,
            log: "Bronchospasm resolved with deepened volatile anesthesia and oxygenation.",
            whatNext: "Complete surgery, suction secretions before extubation, ensure full NMB reversal, and extubate awake!",
            recordMsg: "Airway mechanics normalized.",
            effects: {
                contPip: 19,
                airwayStr: "nl",
                sat20: 93,
                sat40: 98,
                sat100: 100,
                breathSoundsMsg: "Breath sounds clear bilaterally."
            }
        },
        {
            id: "c3_bronch_cleared_epi",
            when: [
                { type: "eventFired", event: "c3_bronchospasm", value: true },
                { type: "eventFired", event: "c3_bronch_cleared", value: false },
                { type: "eventFired", event: "c3_bronch_cleared_gas", value: false },
                { type: "drugGiven", drug: "Epinephrine", value: true },
                { type: "o2Sat", op: "GT", value: 93 }
            ],
            points: 350,
            log: "Bronchospasm resolved with Epinephrine and oxygenation.",
            whatNext: "Complete surgery, suction secretions before extubation, ensure full NMB reversal, and extubate awake!",
            recordMsg: "Airway mechanics normalized.",
            effects: {
                contPip: 19,
                airwayStr: "nl",
                sat20: 93,
                sat40: 98,
                sat100: 100,
                breathSoundsMsg: "Breath sounds clear bilaterally."
            }
        },
        {
            id: "c3_emergence_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 92 }
            ],
            points: 400,
            log: "Pediatric patient emerged smoothly without laryngospasm.",
            recordMsg: "Smooth awake extubation achieved.",
            finalState: 1
        }
    ],
    debriefMsg:
        "Pediatric patients have smaller oxygen reserves (rapid desaturation) and higher airway reactivity after recent URI. Weight-scaled drug dosing, prompt bronchodilator therapy, and deep or fully awake extubation prevent perioperative hypoxia."
});
