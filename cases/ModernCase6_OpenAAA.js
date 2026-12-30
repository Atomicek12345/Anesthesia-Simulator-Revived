"use strict";

/**
 * Scripted vascular case: open infrarenal abdominal aortic aneurysm repair.
 */
RegisterCase({
    title: "Case 6: 68M Open Abdominal Aortic Aneurysm Repair",
    format: "modern",
    autoDebrief: true,
    imageSet: 4,
    patientCategory: "elderly",
    leanBodyMass: 72,
    depthCords: 18,
    depthCarina: 25,
    depthTubeInitial: 22,
    volAnDsp: 82,
    coMin: 1.8,
    durationPrep: 20,
    durationSurgery: 220,
    durationClosing: 50,
    initialSat: 97,
    possiblePoints: 1000,
    preopMsg:
        "PREOPERATIVE EVALUATION - CASE 6 (VASCULAR)\n" +
        "Patient: 68-year-old male (LBM 72 kg), ASA III\n" +
        "Procedure: Open Infrarenal Abdominal Aortic Aneurysm Repair\n" +
        "PMH: Hypertension, CAD (prior stent), 45 pack-year smoking history.\n" +
        "Reported Allergies: NKDA\n" +
        "Baseline Vitals: HR 74 bpm, BP 146/82 mmHg, SpO2 97% RA, Temp 36.7 C\n" +
        "Labs: Hct 40%, K+ 4.3 mEq/L, Glucose 118 mg/dL",
    learningObj:
        "Case 6 Learning Objectives:\n" +
        "1. Place an arterial line for beat-to-beat pressure monitoring during aortic clamping.\n" +
        "2. Blunt aortic cross-clamp hypertension with Nitroglycerin, Esmolol, or deepened anesthesia.\n" +
        "3. Manage declamping hypotension and surgical blood loss with LR/PRBCs and Norepinephrine or Phenylephrine.\n" +
        "4. Maintain normothermia and transfer safely post-repair.",
    initialWhatNext: "Place an Arterial Line (OR & Setup tab) if desired, preoxygenate with 100% O2, induce smoothly avoiding severe tachycardia or hypotension, intubate, and start surgical prep.",
    initialRecordMsg: "68M for open infrarenal AAA repair awaiting induction.",
    patient: {
        baseHr: 74,
        spRate: 74,
        baseAbpS: 146,
        baseAbpD: 82,
        baseAbpM: 103,
        spontRr: 14,
        spontTv: 460,
        cardiacOutput: 4.6,
        cvp: 7,
        hct: 40,
        basePot: 4.3,
        glucose: 118,
        temperature: 36.7,
        stSegV5: -0.2,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 21,
        sat20: 91, sat40: 97, sat100: 99
    },
    events: [
        {
            id: "c6_induced",
            when: [{ type: "doa", op: "GT", value: 0.65 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 200,
            log: "Smooth vascular induction and intubation completed.",
            whatNext: "Insert Arterial Line and CVP (OR & Setup tab), start maintenance, and ask Surgeon to Prep.",
            recordMsg: "Airway secured for open AAA repair."
        },
        {
            id: "c6_cross_clamp",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c6_induced", op: "GT", value: 25 }],
            points: 0,
            log: "Infrarenal aortic cross-clamp applied: abrupt afterload surge and rising BP.",
            whatNext: "Aortic cross-clamp hypertension! Control afterload with Nitroglycerin, Esmolol, or increased volatile MAC to protect the myocardium. Prepare fluids/PRBCs for unclamping.",
            recordMsg: "Aortic cross-clamp applied; afterload increased.",
            effects: {
                baseAbpS: 178,
                baseAbpD: 98,
                baseAbpM: 125,
                baseHr: 88,
                spRate: 88,
                contPip: 24,
                stSegV5: -0.9
            }
        },
        {
            id: "c6_unclamp_shock",
            when: [{ type: "eventFired", event: "c6_cross_clamp", value: true }, { type: "timeSinceEvent", event: "c6_cross_clamp", op: "GT", value: 45 }],
            points: 0,
            log: "Aortic clamp released: declamping hypotension and brisk retroperitoneal bleeding!",
            whatNext: "CRISIS: Declamping shock and blood loss! Infuse LR + PRBCs, titrate Phenylephrine or Norepinephrine, and turn off vasodilators immediately.",
            recordMsg: "Aortic clamp released; severe hypotension and EBL.",
            effects: {
                rateEbl: 480,
                baseAbpS: 74,
                baseAbpD: 44,
                baseAbpM: 54,
                baseHr: 112,
                spRate: 112,
                stSegV5: -0.4
            }
        },
        {
            id: "c6_vascular_stabilized",
            when: [
                { type: "eventFired", event: "c6_unclamp_shock", value: true },
                { type: "tFluid", op: "GT", value: 850 },
                { type: "map", op: "GT", value: 64 }
            ],
            points: 400,
            log: "Aggressive volume loading and vasopressor titration restored aortic perfusion pressure.",
            whatNext: "Verify Hct/ABG/lactate (Labs tab), maintain warm blanket and IV fluids, and emerge smoothly after closure.",
            recordMsg: "Hemostasis achieved; MAP stabilized post-unclamping.",
            effects: {
                rateEbl: 30,
                baseAbpS: 128,
                baseAbpD: 74,
                baseAbpM: 92,
                baseHr: 82,
                spRate: 82,
                contPip: 21,
                stSegV5: -0.2
            }
        },
        {
            id: "c6_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 92 },
                { type: "map", op: "GT", value: 60 }
            ],
            points: 400,
            log: "Open AAA repair completed with stable hemodynamics and myocardial oxygenation.",
            recordMsg: "Stable postoperative handoff after AAA repair.",
            finalState: 1
        }
    ],
    debriefMsg:
        "Open AAA repair demands anticipation of two opposite hemodynamic extremes: sudden left-ventricular afterload surge on cross-clamping (Nitroglycerin/beta-blockade) and abrupt vasoplegic/hypovolemic collapse on unclamping (preload + PRBCs + vasopressors)."
});
