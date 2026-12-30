"use strict";

/**
 * Focused 5-8 minute Cannot Intubate Cannot Oxygenate (CICO) airway crisis drill.
 */
RegisterCase({
    title: "Drill 3: Cannot Intubate Cannot Oxygenate (CICO)",
    format: "modern",
    autoDebrief: true,
    imageSet: 4,
    patientCategory: "adult",
    leanBodyMass: 76,
    depthCords: 18,
    depthCarina: 25,
    depthTubeInitial: 22,
    volAnDsp: 82,
    coMin: 1.5,
    durationPrep: 10,
    durationSurgery: 90,
    durationClosing: 20,
    initialSat: 95,
    fullStomach: true,
    possiblePoints: 1000,
    preopMsg:
        "CRISIS DRILL 3 - CANNOT INTUBATE CANNOT OXYGENATE (5-8 MIN)\n" +
        "Patient: 48-year-old male (LBM 76 kg), ASA IIIE\n" +
        "Scenario: Unanticipated difficult airway with severe edema; DL and supraglottic airway fail completely.\n" +
        "Goal: Recognize CICO promptly as SpO2 drops and perform emergency surgical cricothyroidotomy.",
    learningObj:
        "CICO Drill Objectives:\n" +
        "1. Attempt airway rescue systematically without perseverating on failed laryngoscopy.\n" +
        "2. Recognize escalating hypoxia and vagal bradycardia as impending arrest.\n" +
        "3. Execute emergency cricothyroidotomy (Airway & Vent tab) without delay.\n" +
        "4. Re-oxygenate immediately with 100% O2 and confirm end-tidal CO2.",
    initialWhatNext: "DRILL ACTIVE: Attempt airway access (DL or LMA) as needed. When mask/DL/LMA fail and SpO2 falls, perform emergency Cricothyroidotomy (Airway & Vent tab)!",
    initialRecordMsg: "CICO Drill started - difficult airway after induction.",
    patient: {
        baseHr: 96,
        spRate: 96,
        baseAbpS: 128,
        baseAbpD: 80,
        baseAbpM: 96,
        spontRr: 0,
        spontTv: 0,
        cardiacOutput: 5.0,
        cvp: 6,
        hct: 41,
        basePot: 4.1,
        glucose: 105,
        temperature: 36.8,
        laryTubeSuccess: 0,
        lmaSuccessFlag: false,
        contPip: 36,
        airwayStr: "obstructed",
        sat20: 68, sat40: 78, sat100: 88,
        breathSoundsMsg: "No effective air movement; severe airway obstruction."
    },
    events: [
        {
            id: "dcico_hypoxia",
            when: [{ type: "timeSinceCaseStart", op: "GT", value: 18 }, { type: "airwayCrico", value: false }],
            points: 0,
            log: "Persistent airway obstruction: progressive desaturation and hypoxic bradycardia!",
            whatNext: "CICO EMERGENCY: Cannot intubate, cannot oxygenate! Perform Cricothyroidotomy immediately (Airway & Vent tab) and deliver 100% O2!",
            recordMsg: "Severe hypoxic bradycardia during failed airway.",
            effects: {
                baseHr: 52,
                spRate: 52,
                baseAbpS: 88,
                baseAbpD: 54,
                baseAbpM: 65,
                sat20: 58,
                sat40: 66,
                sat100: 78
            }
        },
        {
            id: "dcico_crico_done",
            when: [{ type: "airwayCrico", value: true }],
            points: 500,
            log: "Emergency cricothyroidotomy established; front-of-neck airway patent.",
            whatNext: "Deliver 100% O2 and ventilate via cricothyroidotomy to restore SpO2 above 92%!",
            recordMsg: "Surgical cricothyroidotomy secured.",
            effects: {
                airwayStr: "nl",
                contPip: 20,
                sat20: 92,
                sat40: 98,
                sat100: 100,
                baseHr: 92,
                spRate: 92,
                baseAbpS: 124,
                baseAbpD: 76,
                baseAbpM: 92,
                breathSoundsMsg: "Bilateral breath sounds restored via cricothyroidotomy."
            }
        },
        {
            id: "dcico_pass",
            when: [{ type: "eventFired", event: "dcico_crico_done", value: true }, { type: "o2Sat", op: "GT", value: 91 }],
            points: 500,
            log: "Oxygenation restored via emergency surgical airway.",
            recordMsg: "CICO Drill passed - oxygenation recovered.",
            finalState: 1
        }
    ],
    debriefMsg:
        "In a true Cannot Intubate, Cannot Oxygenate emergency, task fixation is fatal. Once laryngoscopy and supraglottic rescue fail with progressive desaturation, declare CICO early and perform front-of-neck access (cricothyroidotomy) with 100% O2 ventilation."
});
