"use strict";

/**
 * Focused 5-8 minute perioperative anaphylaxis crisis drill.
 */
RegisterCase({
    title: "Drill 2: Perioperative Anaphylaxis",
    format: "modern",
    autoDebrief: true,
    imageSet: 3,
    patientCategory: "adult",
    leanBodyMass: 64,
    depthCords: 17,
    depthCarina: 24,
    depthTubeInitial: 21,
    volAnDsp: 75,
    coMin: 1.4,
    durationPrep: 10,
    durationSurgery: 90,
    durationClosing: 20,
    initialSat: 98,
    possiblePoints: 1000,
    allergies: ["Cefazolin"],
    preopMsg:
        "CRISIS DRILL 2 - PERIOPERATIVE ANAPHYLAXIS (5-8 MIN)\n" +
        "Patient: 39-year-old female (LBM 64 kg), ASA II\n" +
        "Scenario: Prophylactic Cefazolin was administered minutes ago. Watch for abrupt distributive shock, bronchospasm, and cutaneous flushing.\n" +
        "Goal: Secure airway, give 100% O2, titrate IV Epinephrine, infuse rapid crystalloid bolus, and give bronchodilator/steroid adjuncts.",
    learningObj:
        "Anaphylaxis Drill Objectives:\n" +
        "1. Recognize severe hypotension + high PIP + tachycardia + rash as Grade III/IV anaphylaxis.\n" +
        "2. Administer IV Epinephrine early (10-100 mcg boluses or infusion).\n" +
        "3. Infuse rapid crystalloid resuscitation (>= 500-1000 mL LR or NS).\n" +
        "4. Consider Albuterol, Hydrocortisone, and Diphenhydramine adjuncts.",
    initialWhatNext: "DRILL ACTIVE: Monitor patient closely and prepare Epinephrine, crystalloid, and airway equipment.",
    initialRecordMsg: "Anaphylaxis Drill started - post-antibiotic exposure.",
    patient: {
        baseHr: 82,
        spRate: 82,
        baseAbpS: 118,
        baseAbpD: 74,
        baseAbpM: 89,
        spontRr: 15,
        spontTv: 460,
        cardiacOutput: 5.0,
        cvp: 6,
        hct: 38,
        basePot: 4.1,
        glucose: 96,
        temperature: 36.8,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 20,
        sat20: 93, sat40: 98, sat100: 100
    },
    events: [
        {
            id: "dana_onset",
            when: [{ type: "timeSinceCaseStart", op: "GT", value: 15 }],
            points: 0,
            log: "Abrupt severe hypotension, tachycardia, rising PIP, and diffuse urticarial rash!",
            whatNext: "CRISIS: Anaphylaxis! Give IV Epinephrine (20-100 mcg boluses or infusion), deliver 100% O2, and infuse rapid LR/NS bolus (>= 500 mL).",
            recordMsg: "Fulminant anaphylaxis: shock + bronchospasm + urticaria.",
            effects: {
                baseAbpS: 62,
                baseAbpD: 34,
                baseAbpM: 43,
                baseHr: 136,
                spRate: 136,
                contPip: 38,
                airwayStr: "restricted",
                sat20: 78,
                sat40: 87,
                sat100: 95,
                breathSoundsMsg: "Severe diffuse bilateral wheezing with markedly elevated airway pressures.",
                skinMsg: "Diffuse erythematous rash and urticaria across chest and arms."
            }
        },
        {
            id: "dana_epi",
            when: [{ type: "eventFired", event: "dana_onset", value: true }, { type: "drugGiven", drug: "Epinephrine", value: true }],
            points: 450,
            log: "IV Epinephrine administered; mast-cell mediator shock responding.",
            whatNext: "Support intravascular volume with >= 500 mL crystalloid (LR/NS) and maintain 100% O2.",
            recordMsg: "IV Epinephrine given for anaphylaxis."
        },
        {
            id: "dana_resolved",
            when: [
                { type: "eventFired", event: "dana_epi", value: true },
                { type: "tFluid", op: "GT", value: 450 }
            ],
            points: 550,
            log: "Blood pressure, airway resistance, and oxygenation recovered cleanly.",
            recordMsg: "Anaphylaxis Drill passed - shock and bronchospasm reversed.",
            effects: {
                baseAbpS: 112,
                baseAbpD: 68,
                baseAbpM: 83,
                baseHr: 96,
                spRate: 96,
                contPip: 21,
                airwayStr: "nl",
                sat20: 92,
                sat40: 98,
                sat100: 100,
                breathSoundsMsg: "Breath sounds improved with minimal residual wheeze.",
                skinMsg: "Cutaneous erythema fading with improved capillary refill."
            },
            finalState: 1
        }
    ],
    debriefMsg:
        "Perioperative anaphylaxis requires immediate IV Epinephrine (10-100 mcg boluses escalating as needed, followed by infusion), aggressive crystalloid loading (capillary leak), 100% O2, and removal of the offending trigger. Steroids and antihistamines are secondary adjuncts only."
});
