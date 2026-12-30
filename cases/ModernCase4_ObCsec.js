"use strict";

/**
 * Scripted teaching case for emergency Cesarean section with hypotension and PPH.
 */
RegisterCase({
    title: "Case 4: 31F Emergency Cesarean Section (PPH)",
    format: "modern",
    autoDebrief: true,
    imageSet: 3,
    patientCategory: "adult",
    leanBodyMass: 62,
    depthCords: 16,
    depthCarina: 23,
    depthTubeInitial: 20,
    volAnDsp: 72,
    coMin: 1.6,
    durationPrep: 15,
    durationSurgery: 170,
    durationClosing: 40,
    initialSat: 98,
    possiblePoints: 1000,
    fullStomach: true,
    preopMsg:
        "PREOPERATIVE EVALUATION - CASE 4 (OBSTETRIC)\n" +
        "Patient: 31-year-old female G2P1 at 38 weeks (LBM 62 kg), ASA IIE\n" +
        "Procedure: Emergent Cesarean Section (Non-reassuring fetal status)\n" +
        "NPO Status: FULL STOMACH - aspiration prophylaxis and RSI precautions.\n" +
        "Reported Allergies: NKDA\n" +
        "Baseline Vitals: HR 92 bpm, BP 114/68 mmHg, SpO2 98% RA, Temp 36.8 C\n" +
        "Labs: Hct 34%, K+ 3.9 mEq/L, Glucose 88 mg/dL",
    learningObj:
        "Case 4 Learning Objectives:\n" +
        "1. Manage emergency Cesarean section anesthesia with left uterine displacement and full-stomach precautions.\n" +
        "2. Treat sympathectomy or anesthetic hypotension promptly with Phenylephrine or Ephedrine and crystalloid.\n" +
        "3. Recognize postpartum hemorrhage (C87_pph pattern) and resuscitate with LR, PRBCs, and Tranexamic Acid.\n" +
        "4. Achieve safe postoperative handoff with stable MAP >= 60 mmHg and SpO2 >= 94%.",
    initialWhatNext: "Preoxygenate with 100% O2. Perform RSI with cricoid pressure (Propofol or Etomidate + Succinylcholine or Rocuronium) and secure ETT, or place spinal/epidural if time permits, then start surgical prep.",
    initialRecordMsg: "31F G2P1 for emergent Cesarean section in OR.",
    patient: {
        baseHr: 92,
        spRate: 92,
        baseAbpS: 114,
        baseAbpD: 68,
        baseAbpM: 83,
        spontRr: 18,
        spontTv: 450,
        cardiacOutput: 6.0,
        cvp: 8,
        hct: 34,
        basePot: 3.9,
        glucose: 88,
        temperature: 36.8,
        laryTubeSuccess: 1,
        lmaSuccessFlag: true,
        contPip: 22,
        sat20: 93, sat40: 98, sat100: 100
    },
    events: [
        {
            id: "c4_anesthesia_ready",
            when: [{ type: "doa", op: "GT", value: 0.65 }, { type: "airwayTube", value: true }, { type: "tubeTrachea", value: true }],
            points: 200,
            log: "Airway secured for emergency Cesarean delivery.",
            whatNext: "Release cricoid pressure, confirm ventilation, keep Sevoflurane <= 1.0 MAC, and ask Surgeon to Prep.",
            recordMsg: "Maternal airway secured; delivery underway."
        },
        {
            id: "c4_spinal_hypotension",
            when: [{ type: "surgicalPhase", value: "operating" }, { type: "timeSinceEvent", event: "c4_anesthesia_ready", op: "GT", value: 12 }],
            points: 0,
            log: "Maternal hypotension developed with rising heart rate after uterine exteriorization.",
            whatNext: "Treat hypotension promptly with Phenylephrine or Ephedrine and rapid LR bolus.",
            recordMsg: "Acute maternal hypotension after incision.",
            effects: {
                baseAbpS: 80,
                baseAbpD: 46,
                baseAbpM: 57,
                baseHr: 116,
                spRate: 116
            }
        },
        {
            id: "c4_pph_onset",
            when: [{ type: "eventFired", event: "c4_spinal_hypotension", value: true }, { type: "timeSinceEvent", event: "c4_spinal_hypotension", op: "GT", value: 22 }],
            points: 0,
            log: "Postpartum uterine atony with brisk obstetric hemorrhage started.",
            whatNext: "OB CRISIS: Postpartum hemorrhage! Infuse PRBCs + LR, administer Tranexamic Acid, and titrate Phenylephrine/Ephedrine/Epinephrine to protect MAP.",
            recordMsg: "Active postpartum hemorrhage (C87_pph scenario)!",
            effects: {
                rateEbl: 520,
                baseAbpS: 68,
                baseAbpD: 38,
                baseAbpM: 48,
                baseHr: 130,
                spRate: 130
            }
        },
        {
            id: "c4_pph_txa_resus",
            when: [
                { type: "eventFired", event: "c4_pph_onset", value: true },
                { type: "eventFired", event: "c4_pph_vol_resus", value: false },
                { type: "drugGiven", drug: "TranexamicAcid", value: true },
                { type: "tFluid", op: "GT", value: 500 }
            ],
            points: 400,
            log: "Hemostatic resuscitation with Tranexamic Acid and fluids stabilized bleeding.",
            whatNext: "Continue monitoring Hct/ABG and temperature during closure; prepare for safe emergence and PACU handoff.",
            recordMsg: "PPH controlled after TXA and volume resuscitation.",
            effects: {
                rateEbl: 25,
                baseAbpS: 108,
                baseAbpD: 64,
                baseAbpM: 79,
                baseHr: 96,
                spRate: 96
            }
        },
        {
            id: "c4_pph_vol_resus",
            when: [
                { type: "eventFired", event: "c4_pph_onset", value: true },
                { type: "eventFired", event: "c4_pph_txa_resus", value: false },
                { type: "tFluid", op: "GT", value: 900 }
            ],
            points: 350,
            log: "Volume resuscitation stabilized maternal blood pressure as uterine tone returned.",
            whatNext: "Consider Tranexamic Acid adjunct if bleeding persists, monitor Hct, and emerge cleanly after closure.",
            recordMsg: "PPH bleeding slowed with aggressive fluid resuscitation.",
            effects: {
                rateEbl: 35,
                baseAbpS: 106,
                baseAbpD: 62,
                baseAbpM: 77,
                baseHr: 98,
                spRate: 98
            }
        },
        {
            id: "c4_handoff_pass",
            when: [
                { type: "surgicalPhase", value: "done" },
                { type: "airwayTube", value: false },
                { type: "doa", op: "LT", value: 0.25 },
                { type: "nmb", op: "LT", value: 0.15 },
                { type: "o2Sat", op: "GT", value: 93 },
                { type: "map", op: "GT", value: 58 }
            ],
            points: 400,
            log: "Mother emerged smoothly and transferred to PACU hemodynamically stable.",
            recordMsg: "Safe obstetric extubation and PACU handoff.",
            finalState: 1
        }
    ],
    debriefMsg:
        "Emergency Cesarean delivery combines aspiration risk, reduced FRC, aortocaval compression, and postpartum hemorrhage risk. Early vasopressor titration (Phenylephrine/Ephedrine), balanced crystalloids, PRBCs, and Tranexamic Acid protect maternal perfusion."
});
