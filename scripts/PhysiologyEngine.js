"use strict";

var PkTimeScale = 1.75;
var GasTimeScale = 2.5;


// 1. SIMSTATE EXTENSION + LEGACY GLOBAL BRIDGE


function CreateDefaultGasModelState() {
    return {
        circO2: 21, circN2O: 0, circDes: 0, circIso: 0, circSev: 0, circEnf: 0, circHal: 0,
        alvO2: 15,  alvN2O: 0,  alvDes: 0,  alvIso: 0,  alvSev: 0,  alvEnf: 0,  alvHal: 0,
        vrg:  { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 },
        musc: { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 },
        fat:  { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 }
    };
}

/**
 * Creates default dynamic arrhythmia and artifact engine state.
 * @returns {object} Initialized arrhythmia state object.
 */
function CreateDefaultArrhythmiaState() {
    return {
        active: false,
        origRhythm: null,
        triggerScore: 0,
        vtTimer: 0,
        zapHandled: false,
        shockCooldown: 0,
        svtActive: false,
        svtScore: 0,
        svtRate: 0,
        svtCooldown: 0,
        svtTimer: 0,
        svtConvertedByAde: false,
        aivrActive: false,
        aivrSec: 0,
        aivrRate: 0,
        runRequestedBeats: 0,
        runCooldown: 0,
        coupletRequested: false,
        coupletCooldown: 0,
        pauseSec: 0,
        pauseActive: false,
        artfActive: false,
        artfIntensity: 0,
        artfReason: "",
        cauteryTimer: 0,
        cauteryGapSec: 0,
        cauteryBurstSec: 0,
        cauteryManualSec: 0
    };
}

function EnsurePhysState() {
    if (typeof SimState === "undefined" || !SimState) return null;

    var abg = SimState.abg;
    if (abg.lactate === undefined)      abg.lactate = 1.0;
    if (abg.baseExcess === undefined)   abg.baseExcess = 0.0;
    if (abg.deltaPotDrug === undefined) abg.deltaPotDrug = 0;
    if (abg.calciumLoad === undefined)  abg.calciumLoad = 0;

    var hemo = SimState.hemo;
    if (hemo.ectopyRisk === undefined)     hemo.ectopyRisk = 0;
    if (!hemo.arrhythmia)                  hemo.arrhythmia = CreateDefaultArrhythmiaState();
    if (hemo.sympReserve === undefined)    hemo.sympReserve = 1.0;
    if (hemo.baroDrive === undefined)      hemo.baroDrive = 0.0;
    if (hemo.preloadFactor === undefined)  hemo.preloadFactor = 1.0;
    if (hemo.svrFactor === undefined)      hemo.svrFactor = 1.0;
    if (hemo.inotropyFactor === undefined) hemo.inotropyFactor = 1.0;
    if (hemo.coronaryPerf === undefined)   hemo.coronaryPerf = 65;
    if (hemo.ischemiaLoad === undefined)   hemo.ischemiaLoad = 0.0;
    if (hemo.dynStII === undefined)        hemo.dynStII = 0.0;
    if (hemo.dynStV5 === undefined)        hemo.dynStV5 = 0.0;
    if (hemo.peaActive === undefined)      hemo.peaActive = false;
    if (hemo.pulselessVtach === undefined) hemo.pulselessVtach = false;
    if (hemo.arrestCause === undefined)    hemo.arrestCause = "";
    if (hemo.arrestSec === undefined)      hemo.arrestSec = 0;
    if (hemo.roscSec === undefined)        hemo.roscSec = 0;
    if (hemo.organDebt === undefined)      hemo.organDebt = 0.0;
    if (hemo.dead === undefined)           hemo.dead = false;
    if (hemo.deathReason === undefined)    hemo.deathReason = "";
    if (hemo.adenosinePauseSec === undefined) hemo.adenosinePauseSec = 0;
    if (hemo.cprPerfFactor === undefined)  hemo.cprPerfFactor = 0.0;
    if (hemo.postRoscGraceSec === undefined) hemo.postRoscGraceSec = 0;

    var resp = SimState.resp;
    if (resp.spontEffort === undefined)        resp.spontEffort = 0;
    if (resp.baroStrain === undefined)         resp.baroStrain = 0;
    if (resp.pneumothorax === undefined)       resp.pneumothorax = false;
    if (resp.prePneumoBreathMsg === undefined) resp.prePneumoBreathMsg = "";
    if (resp.effectivePeep === undefined)      resp.effectivePeep = 0;
    if (resp.agmNoBreathSec === undefined)     resp.agmNoBreathSec = 0;
    if (resp.agmHasValidBreath === undefined)  resp.agmHasValidBreath = false;
    if (resp.agmExpiredValid === undefined)    resp.agmExpiredValid = false;
    if (resp.agmHoldFeO2 === undefined)        resp.agmHoldFeO2 = 21;
    if (resp.agmHoldFeAgt === undefined)       resp.agmHoldFeAgt = 0;
    if (resp.agmHoldEtCO2 === undefined)       resp.agmHoldEtCO2 = 0;
    if (resp.pendingFeO2 === undefined)        resp.pendingFeO2 = 21;
    if (resp.breathActive === undefined)       resp.breathActive = false;
    if (resp.pendingFeAgt === undefined)       resp.pendingFeAgt = 0;
    if (resp.pendingEtCO2 === undefined)       resp.pendingEtCO2 = 0;
    if (resp.pendingMac === undefined)         resp.pendingMac = 0;
    if (resp.pendingMonRr === undefined)       resp.pendingMonRr = 0;
    if (resp.pendingMonTv === undefined)       resp.pendingMonTv = 0;
    if (resp.pendingMonPip === undefined)      resp.pendingMonPip = 0;
    if (resp.pendingMonPeep === undefined)     resp.pendingMonPeep = 0;

    var airway = SimState.airway;
    if (airway.laryngospasm === undefined)   airway.laryngospasm = 0;
    if (airway.aspirated === undefined)      airway.aspirated = false;
    if (airway.regurgCooldown === undefined) airway.regurgCooldown = 0;

    var vent = SimState.vent;
    if (vent.spontCpap === undefined)           vent.spontCpap = 0;
    if (vent.bagApl === undefined)              vent.bagApl = 0;
    if (vent.subMode === undefined)             vent.subMode = "VC-CMV";
    if (vent.pinsp === undefined)               vent.pinsp = 14;
    if (vent.ps === undefined)                  vent.ps = 10;
    if (vent.ie === undefined)                  vent.ie = "1:2";
    if (vent.apneaBackup === undefined)         vent.apneaBackup = true;
    if (vent.pausedSec === undefined)           vent.pausedSec = 0;
    if (vent.manualBreathPending === undefined) vent.manualBreathPending = false;
    if (vent.ventPeep === undefined)            vent.ventPeep = 0;
    if (!vent.circuitFaults || typeof vent.circuitFaults !== "object") vent.circuitFaults = {};

    var gas = SimState.gas;
    if (!gas.modelState) gas.modelState = CreateDefaultGasModelState();

    if (!resp.loops) {
        resp.loops = {
            livePts: [], lastCyclePts: [], historyCycles: [], refPts: null,
            complianceScale: 1.0, resistanceFactor: 1.0, leakFraction: 0.0,
            sputumAmount: 0, bronchospasmFactor: 0, fixedObstructionFactor: 0,
            disconnected: false, paused: false, mode: "spontaneous", subMode: "VC-CMV",
            pip: 0, peep: 0, tv: 0, rr: 0, ieFactor: 1.0, spontEffort: 0, lbm: 70
        };
    }
    if (!SimState.neuro) {
        SimState.neuro = {
            eegIndex: 96, rawTargetIndex: 96, burstSuppressionPct: 0, spectralState: "awake",
            emgArtifact: 0, cauteryArtifact: false, ketamineOffset: 0, n2oOpioidSparing: 0,
            subjectDrift: 0, suppressionPhase: 0, eegWaveSamples: [], eegPhaseAccum: 0
        };
    }
    if (!SimState.alarms) {
        SimState.alarms = {
            alarmVolume: 0.8, userLimits: null,
            behavior: { validationDelaySec: 2, escalatePersistent: true, neonatalO2Warn: null, xMacWarn: true, stAlarmEnabled: true },
            conditionStartMs: {}, ackedKeys: {}, lastAckAtSec: -1, lastAckPrioRank: 0,
            lastAckKeys: [], prevActiveMap: {}, alarmHistory: [], ventActiveEver: false, agentActiveEver: false
        };
    }

    if (SimState.case) {
        if (!Array.isArray(SimState.case.triggeredComplications)) SimState.case.triggeredComplications = [];
        if (!Array.isArray(SimState.case.exposedAllergens))       SimState.case.exposedAllergens = [];
    }
    if (!SimState.neuraxial) {
        SimState.neuraxial = CreateDefaultNeuraxialState();
    }

    return SimState;
}

(function bindPhysiologyGlobals() {
    var physAliases = [
        ["PrpLactate",              ["abg",    "lactate"],            1.0],
        ["PrpBaseExcess",           ["abg",    "baseExcess"],         0.0],
        ["PrpCalciumLoad",          ["abg",    "calciumLoad"],        0],
        ["PddEctopyRisk",           ["hemo",   "ectopyRisk"],         0],
        ["DynamicArrhythmia",       ["hemo",   "arrhythmia"],         null],
        ["PrpSpontEffort",          ["resp",   "spontEffort"],        0],
        ["PrpBaroStrain",           ["resp",   "baroStrain"],         0],
        ["PrpPneumothorax",         ["resp",   "pneumothorax"],       false],
        ["PrePneumoBreathMsg",      ["resp",   "prePneumoBreathMsg"], ""],
        ["PrpLaryngospasm",         ["airway", "laryngospasm"],       0],
        ["PrpAspirated",            ["airway", "aspirated"],          false],
        ["PrpRegurgCooldown",       ["airway", "regurgCooldown"],     0],
        ["UserSpontCpap",           ["vent",   "spontCpap"],          0],
        ["UserBagApl",              ["vent",   "bagApl"],             0],
        ["UserVentSubMode",         ["vent",   "subMode"],            "VC-CMV"],
        ["UserVentPinsp",           ["vent",   "pinsp"],              14],
        ["UserVentPs",              ["vent",   "ps"],                 10],
        ["UserVentIe",              ["vent",   "ie"],                 "1:2"],
        ["UserApneaBackup",         ["vent",   "apneaBackup"],        true],
        ["UserVentPausedSec",       ["vent",   "pausedSec"],          0],
        ["UserManualBreathPending", ["vent",   "manualBreathPending"], false],
        ["UserVentPeep",            ["vent",   "ventPeep"],           0],
        ["GasState",                ["gas",    "modelState"],         null]
    ];

    for (var i = 0; i < physAliases.length; i++) {
        (function (globalName, path, fallback) {
            var domain = path[0];
            var prop = path[1];
            Object.defineProperty(window, globalName, {
                enumerable: true,
                configurable: true,
                get: function () {
                    EnsurePhysState();
                    var val = SimState[domain][prop];
                    return (val !== undefined) ? val : fallback;
                },
                set: function (val) {
                    EnsurePhysState();
                    SimState[domain][prop] = val;
                }
            });
        })(physAliases[i][0], physAliases[i][1], physAliases[i][2]);
    }
})();


// 2. STATIC PHARMACOKINETIC + GAS TABLES


var GasAgents = {
    Des: { lambdaBG: 0.42, lambdaBrB: 1.3, mac: 8.0 },
    Iso: { lambdaBG: 1.40, lambdaBrB: 1.6, mac: 1.1 },
    Sev: { lambdaBG: 0.65, lambdaBrB: 1.7, mac: 2.0 },
    Enf: { lambdaBG: 1.90, lambdaBrB: 1.4, mac: 1.68 },
    Hal: { lambdaBG: 2.50, lambdaBrB: 2.3, mac: 0.75 },
    N2O: { lambdaBG: 0.47, lambdaBrB: 1.1, mac: 105.0 }
};

var CachedDrugIdx = null;

// Explicit 3-compartment PK/PD profiles (rates in 1/sec, calibrated in E100 units)
var PkProfiles = {
    // Hypnotics + Sedatives
    "Propofol":        { k10: 0.0020, k12: 0.0019, k21: 0.00092, k13: 0.00070, k31: 0.000055, ke0: 0.0075, bolusGain: 2.20, gamma: 2.1, emaxScale: 2.0, cls: "hypnotic" },
    "Etomidate":       { k10: 0.0014, k12: 0.0038, k21: 0.0011,  k13: 0.0006,  k31: 0.00005,  ke0: 0.012,  bolusGain: 2.00, gamma: 2.2, emaxScale: 2.0, cls: "hypnotic" },
    "Ketamine":        { k10: 0.0018, k12: 0.0032, k21: 0.0011,  k13: 0.0006,  k31: 0.00007,  ke0: 0.011,  bolusGain: 1.95, gamma: 1.9, emaxScale: 2.0, cls: "ketamine" },
    "Midazolam":       { k10: 0.0007, k12: 0.0022, k21: 0.0009,  k13: 0.0005,  k31: 0.00006,  ke0: 0.0045, bolusGain: 1.90, gamma: 1.8, emaxScale: 2.0, cls: "benzo" },
    "Dexmedetomidine": { k10: 0.0009, k12: 0.0024, k21: 0.0009,  k13: 0.0005,  k31: 0.00006,  ke0: 0.0038, bolusGain: 1.90, gamma: 1.8, emaxScale: 1.8, cls: "alpha2" },

    // Opioids
    "Fentanyl":        { k10: 0.0009, k12: 0.0030, k21: 0.0009,  k13: 0.0009,  k31: 0.00005,  ke0: 0.0035, bolusGain: 2.35, gamma: 2.0, ec50: 1.3, emaxScale: 0.85, cls: "opioid" },
    "Remifentanil":    { k10: 0.0115, k12: 0.0062, k21: 0.0034,  k13: 0.0006,  k31: 0.00018,  ke0: 0.012,  bolusGain: 2.30, gamma: 2.2, ec50: 1.3, emaxScale: 0.85, cls: "opioid" },
    "Sufentanil":      { k10: 0.0007, k12: 0.0034, k21: 0.0010,  k13: 0.0008,  k31: 0.00005,  ke0: 0.0070, bolusGain: 2.25, gamma: 2.0, ec50: 1.3, emaxScale: 0.85, cls: "opioid" },
    "Morphine":        { k10: 0.0004, k12: 0.0014, k21: 0.0005,  k13: 0.0004,  k31: 0.00004,  ke0: 0.0015, bolusGain: 2.20, gamma: 1.8, ec50: 1.3, emaxScale: 0.85, cls: "opioid" },
    "Hydromorphone":   { k10: 0.0005, k12: 0.0016, k21: 0.0006,  k13: 0.0004,  k31: 0.00004,  ke0: 0.0022, bolusGain: 2.20, gamma: 1.8, ec50: 1.3, emaxScale: 0.85, cls: "opioid" },

    // Neuromuscular Blockers
    "Succinylcholine": { k10: 0.0120, k12: 0.0040, k21: 0.0020, k13: 0.0002, k31: 0.0001, ke0: 0.028, bolusGain: 1.75, gamma: 3.0, ec50: 0.65, emaxScale: 1.35, cls: "nmb_dep" },
    "Rocuronium":      { k10: 0.0011, k12: 0.0028, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.012, bolusGain: 1.90, gamma: 3.0, ec50: 0.65, emaxScale: 1.35, cls: "nmb_nd" },
    "Vecuronium":      { k10: 0.0009, k12: 0.0024, k21: 0.0008, k13: 0.0004, k31: 0.00005, ke0: 0.006, bolusGain: 2.00, gamma: 3.0, ec50: 0.65, emaxScale: 1.35, cls: "nmb_nd" },
    "Cisatracurium":   { k10: 0.0012, k12: 0.0020, k21: 0.0008, k13: 0.0003, k31: 0.00008, ke0: 0.005, bolusGain: 2.00, gamma: 3.0, ec50: 0.65, emaxScale: 1.35, cls: "nmb_nd" },

    // Vasoactives + Inotropes
    "Epinephrine":     { k10: 0.0140, k12: 0.0050, k21: 0.0025, k13: 0.0003, k31: 0.0001, ke0: 0.035, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.6, cls: "pressor" },
    "Norepinephrine":  { k10: 0.0160, k12: 0.0050, k21: 0.0025, k13: 0.0003, k31: 0.0001, ke0: 0.035, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.6, cls: "pressor" },
    "Phenylephrine":   { k10: 0.0085, k12: 0.0040, k21: 0.0018, k13: 0.0004, k31: 0.0001, ke0: 0.025, bolusGain: 1.75, gamma: 1.5, emaxScale: 2.4, cls: "pressor" },
    "Ephedrine":       { k10: 0.0025, k12: 0.0022, k21: 0.0010, k13: 0.0004, k31: 0.0001, ke0: 0.014, bolusGain: 1.65, gamma: 1.4, emaxScale: 2.2, cls: "pressor" },
    "Dobutamine":      { k10: 0.0120, k12: 0.0040, k21: 0.0020, k13: 0.0003, k31: 0.0001, ke0: 0.025, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.2, cls: "pressor" },
    "Vasopressin":     { k10: 0.0040, k12: 0.0025, k21: 0.0012, k13: 0.0003, k31: 0.0001, ke0: 0.018, bolusGain: 1.70, gamma: 1.5, emaxScale: 2.4, cls: "pressor" },
    "Milrinone":       { k10: 0.0008, k12: 0.0022, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.008, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, cls: "vasodilator" },

    // Beta-blockers, CCBs, Vasodilators + Antiarrhythmics
    "Esmolol":         { k10: 0.0045, k12: 0.0035, k21: 0.0016, k13: 0.0003, k31: 0.0001,  ke0: 0.022, bolusGain: 1.80, gamma: 1.5, emaxScale: 4.5, cls: "betablocker" },
    "Metoprolol":      { k10: 0.0010, k12: 0.0022, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.010, bolusGain: 1.80, gamma: 1.5, emaxScale: 4.5, cls: "betablocker" },
    "Labetalol":       { k10: 0.0012, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.4, cls: "betablocker" },
    "Diltiazem":       { k10: 0.0011, k12: 0.0024, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 3.2, cls: "ccb" },
    "Nitroglycerin":   { k10: 0.0045, k12: 0.0040, k21: 0.0020, k13: 0.0003, k31: 0.0001,  ke0: 0.025, bolusGain: 1.75, gamma: 1.4, emaxScale: 6.5, cls: "vasodilator" },
    "Nicardipine":     { k10: 0.0020, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00007, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 3.5, cls: "vasodilator" },
    "Atropine":        { k10: 0.0015, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00007, ke0: 0.018, bolusGain: 1.75, gamma: 1.5, emaxScale: 2.4, cls: "antimuscarinic" },
    "Glycopyrrolate":  { k10: 0.0012, k12: 0.0022, k21: 0.0009, k13: 0.0003, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, cls: "antimuscarinic" },
    "Calcium":         { k10: 0.0018, k12: 0.0030, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.020, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.2, cls: "electrolyte" },
    "Adenosine":       { k10: 0.2200, k12: 0.0120, k21: 0.0060, k13: 0.0005, k31: 0.0002,  ke0: 0.240, bolusGain: 1.50, gamma: 1.8, emaxScale: 2.5, cls: "antiarrhythmic" },
    "Amiodarone":      { k10: 0.0003, k12: 0.0018, k21: 0.0007, k13: 0.0004, k31: 0.00003, ke0: 0.006, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, infE100: 10, cls: "antiarrhythmic" },
    "Lidocaine":       { k10: 0.0018, k12: 0.0028, k21: 0.0011, k13: 0.0004, k31: 0.00006, ke0: 0.016, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.0, infE100: 4,  cls: "antiarrhythmic" },
    "Dantrolene":      { k10: 0.0004, k12: 0.0015, k21: 0.0006, k13: 0.0003, k31: 0.00004, ke0: 0.008, bolusGain: 1.80, gamma: 1.8, emaxScale: 1.5, cls: "mh_antidote" },
    "LipidEmulsion":   { k10: 0.0005, k12: 0.0018, k21: 0.0007, k13: 0.0003, k31: 0.00004, ke0: 0.024, bolusGain: 1.75, gamma: 1.4, emaxScale: 2.2, cls: "last_antidote" },
    "MethyleneBlue":   { k10: 0.0006, k12: 0.0016, k21: 0.0007, k13: 0.0003, k31: 0.00005, ke0: 0.014, bolusGain: 1.80, gamma: 1.4, emaxScale: 2.0, cls: "vasoplegia_rescue" },
    "Heparin":         { k10: 0.0005, k12: 0.0012, k21: 0.0006, k13: 0.0002, k31: 0.00004, ke0: 0.020, bolusGain: 1.80, gamma: 1.4, emaxScale: 1.5, cls: "anticoagulant" },
    "Protamine":       { k10: 0.0015, k12: 0.0020, k21: 0.0008, k13: 0.0003, k31: 0.00005, ke0: 0.028, bolusGain: 1.75, gamma: 1.5, emaxScale: 1.8, cls: "rev_heparin" },
    "Magnesium":       { k10: 0.0012, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00006, ke0: 0.015, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.0, cls: "antiarrhythmic" },
    "Diphenhydramine": { k10: 0.0006, k12: 0.0018, k21: 0.0008, k13: 0.0004, k31: 0.00005, ke0: 0.014, bolusGain: 1.75, gamma: 1.5, emaxScale: 1.4, cls: "antihistamine" },

    // Reversals + Antifibrinolytic
    "Naloxone":        { k10: 0.0028, k12: 0.0030, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.022, bolusGain: 1.75, gamma: 1.6, emaxScale: 2.0, cls: "rev_opioid" },
    "Flumazenil":      { k10: 0.0025, k12: 0.0028, k21: 0.0011, k13: 0.0004, k31: 0.00008, ke0: 0.020, bolusGain: 1.75, gamma: 1.6, emaxScale: 2.0, cls: "rev_benzo" },
    "Neostigmine":     { k10: 0.0010, k12: 0.0022, k21: 0.0009, k13: 0.0003, k31: 0.00006, ke0: 0.009, bolusGain: 1.85, gamma: 1.8, emaxScale: 1.5, cls: "rev_nmb" },
    "Sugammadex":      { k10: 0.0012, k12: 0.0028, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.035, bolusGain: 1.90, gamma: 2.0, emaxScale: 1.5, cls: "rev_nmb_steroid" },
    "TranexamicAcid":  { k10: 0.0006, k12: 0.0018, k21: 0.0008, k13: 0.0004, k31: 0.00006, ke0: 0.015, bolusGain: 1.80, gamma: 1.5, emaxScale: 1.2, cls: "antifibrinolytic" },

    // Bronchodilator, Antimicrobial, Steroids, Metabolic, Diuretics + Antiemetic
    "Albuterol":       { k10: 0.0060, k12: 0.0040, k21: 0.0018, k13: 0.0006, k31: 0.00015, ke0: 0.020, bolusGain: 1.85, gamma: 1.6, ec50: 1.0, emaxScale: 2.0, cls: "bronchodilator" },
    "Cefazolin":       { k10: 0.0010, k12: 0.0016, k21: 0.0007, k13: 0.0003, k31: 0.00008, ke0: 0.010, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 1.5, cls: "antimicrobial" },
    "Dexamethasone":   { k10: 0.0004, k12: 0.0012, k21: 0.0005, k13: 0.0003, k31: 0.00005, ke0: 0.004, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 1.5, cls: "steroid" },
    "Dextrose50":      { k10: 0.0022, k12: 0.0028, k21: 0.0012, k13: 0.0004, k31: 0.00010, ke0: 0.025, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 2.0, cls: "metabolic" },
    "Furosemide":      { k10: 0.0009, k12: 0.0018, k21: 0.0008, k13: 0.0003, k31: 0.00008, ke0: 0.008, bolusGain: 1.85, gamma: 1.6, ec50: 1.0, emaxScale: 2.0, cls: "diuretic" },
    "Hydrocortisone":  { k10: 0.0008, k12: 0.0016, k21: 0.0007, k13: 0.0003, k31: 0.00007, ke0: 0.006, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 1.8, cls: "steroid" },
    "Insulin":         { k10: 0.0016, k12: 0.0022, k21: 0.0009, k13: 0.0003, k31: 0.00008, ke0: 0.012, bolusGain: 1.85, gamma: 1.6, ec50: 1.0, emaxScale: 2.0, cls: "metabolic" },
    "Mannitol":        { k10: 0.0010, k12: 0.0018, k21: 0.0008, k13: 0.0003, k31: 0.00007, ke0: 0.010, bolusGain: 1.85, gamma: 1.6, ec50: 1.0, emaxScale: 2.0, cls: "diuretic" },
    "Ondansetron":     { k10: 0.0007, k12: 0.0016, k21: 0.0007, k13: 0.0003, k31: 0.00006, ke0: 0.008, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 1.5, cls: "antiemetic" },
    "SodiumBicarb":    { k10: 0.0020, k12: 0.0024, k21: 0.0010, k13: 0.0003, k31: 0.00008, ke0: 0.022, bolusGain: 1.85, gamma: 1.5, ec50: 1.0, emaxScale: 2.0, cls: "metabolic" }
};

var PkSecondaryEffects = {
    "Propofol":        { bp: -16, hr: 2 },
    "Ketamine":        { bp: 12,  hr: 10 },
    "Dexmedetomidine": { bp: -10, hr: -14 },
    "Fentanyl":        { bp: -4,  hr: -8 },
    "Sufentanil":      { bp: -4,  hr: -8 },
    "Remifentanil":    { bp: -6,  hr: -12 },
    "Morphine":        { bp: -8,  hr: -4 },
    "Hydromorphone":   { bp: -6,  hr: -5 },
    "Epinephrine":     { bp: 0,   hr: 18 },
    "Ephedrine":       { bp: 0,   hr: 10 },
    "Phenylephrine":   { bp: 0,   hr: -8 },
    "Milrinone":       { bp: -12, hr: 8 },
    "Amiodarone":      { bp: -8,  hr: -6 },
    "Calcium":         { bp: 4,   hr: -3 }
};


// 3. HELPERS + INITIALIZATION


function GetPkProfile(d) {
    if (PkProfiles[d.nameStr]) return PkProfiles[d.nameStr];
    var dur = Math.max(60, d.effectSec || 900);
    var k10 = 1.8 / dur;
    return {
        k10: k10, k12: k10 * 1.6, k21: k10 * 0.7, k13: k10 * 0.3, k31: k10 * 0.08,
        ke0: Math.min(0.03, Math.max(0.003, 6.0 / dur)),
        bolusGain: 1.85, gamma: 1.6, ec50: 1.0,
        emaxScale: (d.effect === "nmb") ? 1.35 : 2.0,
        cls: "other"
    };
}

function SafeDrugIndex(name) {
    try {
        var idx = ConvertDrugKeyToIndex(name);
        return (typeof idx === "number" && idx > 0 && DrugInfo.Drugs[idx]) ? idx : -1;
    } catch (e) {
        return -1;
    }
}

function EnsureDrugIndexCache() {
    if (CachedDrugIdx) return;
    CachedDrugIdx = {
        Naloxone:        SafeDrugIndex("Naloxone"),
        Flumazenil:      SafeDrugIndex("Flumazenil"),
        Neostigmine:     SafeDrugIndex("Neostigmine"),
        Sugammadex:      SafeDrugIndex("Sugammadex"),
        Atropine:        SafeDrugIndex("Atropine"),
        Glycopyrrolate:  SafeDrugIndex("Glycopyrrolate"),
        Lidocaine:       SafeDrugIndex("Lidocaine"),
        Calcium:         SafeDrugIndex("Calcium"),
        Epinephrine:     SafeDrugIndex("Epinephrine"),
        Insulin:         SafeDrugIndex("Insulin"),
        Dextrose50:      SafeDrugIndex("Dextrose50"),
        Albuterol:       SafeDrugIndex("Albuterol"),
        Furosemide:      SafeDrugIndex("Furosemide"),
        Mannitol:        SafeDrugIndex("Mannitol"),
        Dantrolene:      SafeDrugIndex("Dantrolene"),
        LipidEmulsion:   SafeDrugIndex("LipidEmulsion"),
        MethyleneBlue:   SafeDrugIndex("MethyleneBlue"),
        Adenosine:       SafeDrugIndex("Adenosine"),
        Amiodarone:      SafeDrugIndex("Amiodarone"),
        Magnesium:       SafeDrugIndex("Magnesium"),
        Ketamine:        SafeDrugIndex("Ketamine"),
        Dexmedetomidine: SafeDrugIndex("Dexmedetomidine"),
        Propofol:        SafeDrugIndex("Propofol"),
        Etomidate:       SafeDrugIndex("Etomidate"),
        Midazolam:       SafeDrugIndex("Midazolam"),
        Fentanyl:        SafeDrugIndex("Fentanyl"),
        Remifentanil:    SafeDrugIndex("Remifentanil"),
        Sufentanil:      SafeDrugIndex("Sufentanil"),
        Morphine:        SafeDrugIndex("Morphine"),
        Hydromorphone:   SafeDrugIndex("Hydromorphone"),
        Succinylcholine: SafeDrugIndex("Succinylcholine"),
        Diphenhydramine: SafeDrugIndex("Diphenhydramine"),
        Hydrocortisone:  SafeDrugIndex("Hydrocortisone"),
        Dexamethasone:   SafeDrugIndex("Dexamethasone"),
        Heparin:         SafeDrugIndex("Heparin"),
        Protamine:       SafeDrugIndex("Protamine"),
        Nitroglycerin:   SafeDrugIndex("Nitroglycerin"),
        Nicardipine:     SafeDrugIndex("Nicardipine"),
        Milrinone:       SafeDrugIndex("Milrinone"),
        Norepinephrine:  SafeDrugIndex("Norepinephrine"),
        Phenylephrine:   SafeDrugIndex("Phenylephrine"),
        Ephedrine:       SafeDrugIndex("Ephedrine"),
        Dobutamine:      SafeDrugIndex("Dobutamine"),
        Vasopressin:     SafeDrugIndex("Vasopressin"),
        Labetalol:       SafeDrugIndex("Labetalol"),
        TranexamicAcid:  SafeDrugIndex("TranexamicAcid")
    };
}

function GetDrugCe(idx) {
    return (idx > 0 && DrugInfo.Drugs[idx]) ? (DrugInfo.Drugs[idx].pkCe || 0) : 0;
}

function GetDrugInfRate(idx) {
    return (idx > 0 && DrugInfo.Drugs[idx]) ? (DrugInfo.Drugs[idx].adminInfusionRate || 0) : 0;
}

function DtAlpha(dt, tau) {
    return 1.0 - Math.exp(-dt / tau);
}

function RecordComplication(label) {
    if (!SimState || !SimState.case || !label) return;
    var list = SimState.case.triggeredComplications;
    if (list.indexOf(label) === -1) {
        list.push(label);
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("complication", "Event: " + label, "", true);
        }
    }
}

function SyncPrimaryCircuitFault() {
    if (!SimState || !SimState.vent) return null;
    var map = SimState.vent.circuitFaults || {};
    var order = [
        "disconnect",
        "o2SupplyLow",
        "exhaustedAbsorbent",
        "vaporizerEmpty",
        "sampleLineOccluded",
        "waterTrapFull",
        "ecgLeadsOff",
        "spo2SensorOff",
        "tempProbeUnplugged"
    ];
    for (var i = 0; i < order.length; i++) {
        if (map[order[i]]) {
            SimState.vent.circuitFault = order[i];
            return order[i];
        }
    }
    var keys = Object.keys(map);
    for (var j = 0; j < keys.length; j++) {
        if (map[keys[j]]) {
            SimState.vent.circuitFault = keys[j];
            return keys[j];
        }
    }
    SimState.vent.circuitFault = null;
    return null;
}

/**
 * Checks whether a named breathing circuit or vaporizer fault is active.
 * @param {string} name Fault key (e.g. "disconnect", "exhaustedAbsorbent", "vaporizerEmpty").
 * @returns {boolean} True when active.
 */
function HasCircuitFault(name) {
    if (!SimState || !SimState.vent || !name) return false;
    if (SimState.vent.circuitFaults && SimState.vent.circuitFaults[name]) return true;
    return SimState.vent.circuitFault === name;
}

/**
 * Activates a named breathing circuit or vaporizer fault without overwriting other concurrent faults.
 * @param {string} name Fault key to activate.
 */
function AddCircuitFault(name) {
    if (!SimState || !SimState.vent || !name) return;
    if (!SimState.vent.circuitFaults || typeof SimState.vent.circuitFaults !== "object") {
        SimState.vent.circuitFaults = {};
    }
    SimState.vent.circuitFaults[name] = true;
    SyncPrimaryCircuitFault();
}

/**
 * Clears a single named circuit fault and updates the primary fault field.
 * @param {string} name Fault key to clear.
 */
function ClearCircuitFault(name) {
    if (!SimState || !SimState.vent || !name) return;
    if (SimState.vent.circuitFaults) {
        delete SimState.vent.circuitFaults[name];
    }
    SyncPrimaryCircuitFault();
}

/**
 * Clears all active circuit faults and returns the list of cleared fault keys.
 * @returns {Array<string>} Fault names that were active and cleared.
 */
function ClearAllCircuitFaults() {
    if (!SimState || !SimState.vent) return [];
    var cleared = [];
    var map = SimState.vent.circuitFaults || {};
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
        if (map[keys[i]]) cleared.push(keys[i]);
    }
    if (SimState.vent.circuitFault && cleared.indexOf(SimState.vent.circuitFault) === -1) {
        cleared.push(SimState.vent.circuitFault);
    }
    SimState.vent.circuitFaults = {};
    SimState.vent.circuitFault = null;
    return cleared;
}

function InitPhysiologyEngine() {
    EnsurePhysState();

    SimState.resp.agmHoldEtCO2 = 0;
    SimState.resp.agmHoldFeN2O = 0;
    SimState.resp.agmHoldFeDes = 0;
    SimState.resp.agmHoldFeIso = 0;
    SimState.resp.agmHoldFeSev = 0;
    SimState.resp.agmHoldFeEnf = 0;
    SimState.resp.agmHoldFeHal = 0;
    SimState.resp.pendingFeN2O = 0;
    SimState.resp.pendingFeDes = 0;
    SimState.resp.pendingFeIso = 0;
    SimState.resp.pendingFeSev = 0;
    SimState.resp.pendingFeEnf = 0;
    SimState.resp.pendingFeHal = 0;

    SimState.vent.circuitFault = null;
    SimState.vent.circuitFaults = {};
    SimState.vent.spontCpap = 0;
    SimState.vent.bagApl = 0;
    SimState.vent.subMode = "VC-CMV";
    SimState.vent.pinsp = 14;
    SimState.vent.ps = 10;
    SimState.vent.ie = "1:2";
    SimState.vent.apneaBackup = true;
    SimState.vent.pausedSec = 0;
    SimState.vent.manualBreathPending = false;
    SimState.vent.ventPeep = 0;

    SimState.resp.spontEffort = 0;
    SimState.resp.baroStrain = 0;
    SimState.resp.pneumothorax = false;
    SimState.resp.prePneumoBreathMsg = "";
    SimState.resp.effectivePeep = 0;

    SimState.resp.agmNoBreathSec = 0;
    SimState.resp.agmHasValidBreath = false;
    SimState.resp.agmExpiredValid = false;
    SimState.resp.agmHoldFeO2 = 21;
    SimState.resp.agmHoldFeAgt = 0;
    SimState.resp.breathActive = false;

    SimState.airway.laryngospasm = 0;
    SimState.airway.aspirated = false;
    SimState.airway.regurgCooldown = 0;
    SimState.airway.prevAirwayStr = undefined;
    SimState.airway.awakeStimSec = 0;

    SimState.abg.calciumLoad = 0;
    SimState.abg.lactate = 1.0;
    SimState.abg.baseExcess = 0.0;

    SimState.hemo.ectopyRisk = 0;
    SimState.hemo.arrhythmia = CreateDefaultArrhythmiaState();
    SimState.hemo.sympReserve = 1.0;
    SimState.hemo.baroDrive = 0.0;
    SimState.hemo.preloadFactor = 1.0;
    SimState.hemo.svrFactor = 1.0;
    SimState.hemo.inotropyFactor = 1.0;
    SimState.hemo.coronaryPerf = 65;
    SimState.hemo.ischemiaLoad = 0.0;
    SimState.hemo.dynStII = 0.0;
    SimState.hemo.dynStV5 = 0.0;
    SimState.hemo.peaActive = false;
    SimState.hemo.pulselessVtach = false;
    SimState.hemo.arrestCause = "";
    SimState.hemo.arrestSec = 0;
    SimState.hemo.roscSec = 0;
    SimState.hemo.organDebt = 0.0;
    SimState.hemo.dead = false;
    SimState.hemo.deathReason = "";
    SimState.hemo.adenosinePauseSec = 0;
    SimState.hemo.cprPerfFactor = 0.0;
    SimState.hemo.postRoscGraceSec = 0;
    SimState.gas.modelState = CreateDefaultGasModelState();

    SimState.resp.loops = {
        livePts: [], lastCyclePts: [], historyCycles: [], refPts: null,
        complianceScale: 1.0, resistanceFactor: 1.0, leakFraction: 0.0,
        sputumAmount: 0, bronchospasmFactor: 0, fixedObstructionFactor: 0,
        disconnected: false, paused: false, mode: "spontaneous", subMode: "VC-CMV",
        pip: 0, peep: 0, tv: 0, rr: 0, ieFactor: 1.0, spontEffort: 0, lbm: 70
    };
    SimState.neuro = {
        eegIndex: 96,
        rawTargetIndex: 96,
        burstSuppressionPct: 0,
        spectralState: "awake",
        emgArtifact: 0,
        cauteryArtifact: false,
        ketamineOffset: 0,
        n2oOpioidSparing: 0,
        subjectDrift: (Math.random() - 0.5) * 6.0,
        suppressionPhase: 0,
        eegWaveSamples: [],
        eegPhaseAccum: 0
    };

    if (SimState.case) {
        SimState.case.triggeredComplications = [];
        SimState.case.exposedAllergens = [];
    }

    CachedDrugIdx = null;
    EnsureDrugIndexCache();

    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (!d) continue;
        d.pkC1 = 0; d.pkC2 = 0; d.pkC3 = 0; d.pkCe = 0;
        d.effectSiteLevel = 0;
        d.adminBolusLevel = 0;
    }
}


// 4. PHARMACOKINETICS, PHARMACODYNAMICS + DYNAMIC CASE MODIFIERS


function PkDeliverBolus(drugIdx, amount) {
    if (!drugIdx || amount <= 0) return;
    var d = DrugInfo.Drugs[drugIdx];
    if (!d) return;
    if (d.route === "spinal" || d.route === "epidural") return;
    var prof = GetPkProfile(d);
    var lbm = Math.max(1, SimState.case.currentCase.leanBodyMass || 70);
    var e100 = (d.bolusE100 && d.bolusE100 > 0) ? d.bolusE100 : 1;
    var doseNorm = amount / (e100 * lbm);
    d.pkC1 = (d.pkC1 || 0) + doseNorm * prof.bolusGain;
    d.adminBolusLevel = (d.pkC1 / prof.bolusGain) * (e100 * lbm);
}

var NEURAXIAL_DERMATOMES = [
    "None", "S2", "S1", "L5", "L4", "L3", "L2", "L1",
    "T12", "T11", "T10", "T9", "T8", "T7", "T6", "T5", "T4", "T3", "T2", "T1",
    "C6", "C4", "C2"
];

var NEURAXIAL_DRUG_PROFILES = {
    "Spinal Bupivacaine":      { route: "spinal", kind: "local", doseRef: 12.5, levelGain: 13.5, onset: 0.08,  durSec: 1500, density: 0.96 },
    "Spinal Lidocaine":        { route: "spinal", kind: "local", doseRef: 60.0, levelGain: 12.5, onset: 0.11,  durSec: 650,  density: 0.94 },
    "Spinal Ropivacaine":      { route: "spinal", kind: "local", doseRef: 15.0, levelGain: 13.0, onset: 0.075, durSec: 1300, density: 0.92 },
    "Spinal Chloroprocaine":   { route: "spinal", kind: "local", doseRef: 40.0, levelGain: 12.0, onset: 0.14,  durSec: 420,  density: 0.94 },
    "Spinal Tetracaine":       { route: "spinal", kind: "local", doseRef: 12.5, levelGain: 14.0, onset: 0.06,  durSec: 1800, density: 0.98 },
    "Spinal Prilocaine":       { route: "spinal", kind: "local", doseRef: 45.0, levelGain: 12.0, onset: 0.09,  durSec: 800,  density: 0.93 },
    "Spinal Mepivacaine":      { route: "spinal", kind: "local", doseRef: 45.0, levelGain: 12.0, onset: 0.095, durSec: 850,  density: 0.93 },
    "Spinal Morphine":         { route: "spinal", kind: "opioid", doseRef: 150, opiGain: 0.45, sysGain: 0.16, durSec: 2400 },
    "Spinal Fentanyl":         { route: "spinal", kind: "opioid", doseRef: 20,  opiGain: 0.35, sysGain: 0.14, durSec: 900 },
    "Epidural Test Dose":      { route: "epidural", kind: "test", lidoMg: 45 },
    "Epidural Bupivacaine":    { route: "epidural", kind: "local", doseRef: 10.0, levelGain: 6.5, onset: 0.045, durSec: 1200, density: 0.88, lidoEquivPerMl: 34, infLidoEquivPerMl: 17, mgPerMl: 2.5 },
    "Epidural Ropivacaine":    { route: "epidural", kind: "local", doseRef: 10.0, levelGain: 6.5, onset: 0.048, durSec: 1150, density: 0.85, lidoEquivPerMl: 28, infLidoEquivPerMl: 11.2, mgPerMl: 5.0 },
    "Epidural Lidocaine":      { route: "epidural", kind: "local", doseRef: 12.0, levelGain: 7.0, onset: 0.075, durSec: 780,  density: 0.90, lidoEquivPerMl: 22, infLidoEquivPerMl: 22, mgPerMl: 20.0 },
    "Epidural Chloroprocaine": { route: "epidural", kind: "local", doseRef: 12.0, levelGain: 7.0, onset: 0.11,  durSec: 460,  density: 0.90, lidoEquivPerMl: 18, infLidoEquivPerMl: 18, mgPerMl: 30.0 },
    "Epidural Fentanyl":       { route: "epidural", kind: "opioid", doseRef: 50,  opiGain: 0.38, sysGain: 0.18, durSec: 900 },
    "Epidural Morphine":       { route: "epidural", kind: "opioid", doseRef: 2.5, opiGain: 0.45, sysGain: 0.22, durSec: 2200 },
    "Epidural Hydromorphone":  { route: "epidural", kind: "opioid", doseRef: 0.8, opiGain: 0.42, sysGain: 0.20, durSec: 1800 }
};

/**
 * Creates a clean default neuraxial state record for SimState and resets.
 * @return {object} Default neuraxial state object.
 */
function CreateDefaultNeuraxialState() {
    return {
        placed: false,
        type: "",
        site: "lumbar",
        placement: "normal",
        testDoseDone: false,
        testDoseResult: "",
        lastTestDoseAtSec: -999,
        blockLevel: 0,
        targetBlockLevel: 0,
        blockDensity: 0,
        patchy: false,
        unilateral: false,
        durationLeftSec: 0,
        totalLocalMg: 0,
        localLoad: 0,
        opioidLoad: 0,
        opioidSystemicCe: 0,
        onsetRate: 0.08,
        epiduralInfRateMlHr: 0,
        epiduralInfDrug: "",
        highSpinalActive: false,
        tinnitusActive: false,
        epiTestSurgeSec: 0,
        convertedToGa: false,
        gaConversionRequired: false,
        gaConversionReason: "",
        tivaViolationWarned: false,
        tivaViolationPenalized: false,
        pendingIntrathecalSec: 0,
        pendingIntrathecalLevel: 0,
        lastDrugName: "",
        doseCount: 0
    };
}

/**
 * Resets SimState.neuraxial fields back to clean baseline defaults.
 */
function ResetNeuraxialState() {
    if (typeof SimState === "undefined" || !SimState) return;
    SimState.neuraxial = CreateDefaultNeuraxialState();
}

/**
 * Converts a numeric neuraxial block index (0..22) into a dermatome label.
 * @param {number} levelNum Numeric block height index.
 * @return {string} Dermatome label such as "T10", "T4", or "None".
 */
function GetDermatomeLabel(levelNum) {
    var idx = Math.round(Number(levelNum) || 0);
    if (idx <= 0) return "None";
    if (idx >= NEURAXIAL_DERMATOMES.length) return "C2";
    return NEURAXIAL_DERMATOMES[idx];
}

/**
 * Returns unified opioid potency load across all IV and neuraxial opioids.
 * @param {number} nalCe Current Naloxone effect-site concentration.
 * @return {object} Object with raw, eff, ivEff, and neuraxialEff loads.
 */
function GetUnifiedOpioidLoad(nalCe) {
    EnsureDrugIndexCache();
    var nal = (typeof nalCe === "number" && isFinite(nalCe) && nalCe > 0)
        ? nalCe
        : GetDrugCe(CachedDrugIdx.Naloxone);
    var ivRaw = GetDrugCe(CachedDrugIdx.Fentanyl)
        + 1.2 * GetDrugCe(CachedDrugIdx.Remifentanil)
        + GetDrugCe(CachedDrugIdx.Sufentanil)
        + 0.45 * GetDrugCe(CachedDrugIdx.Morphine)
        + 0.60 * GetDrugCe(CachedDrugIdx.Hydromorphone);
    var nxRaw = (SimState && SimState.neuraxial && isFinite(SimState.neuraxial.opioidSystemicCe))
        ? Math.max(0, SimState.neuraxial.opioidSystemicCe)
        : 0;
    var denom = 1.0 + 3.0 * nal;
    return {
        raw: ivRaw + nxRaw,
        eff: (ivRaw + nxRaw) / denom,
        ivEff: ivRaw / denom,
        neuraxialEff: nxRaw / denom
    };
}

/**
 * Places a spinal needle or epidural catheter with realistic misplacement chance.
 * @param {string} type "spinal" or "epidural".
 * @param {string} site "lumbar" or "thoracic".
 * @param {object} ctx Optional Career case context for difficulty scaling.
 * @return {object} Result with ok flag and clinician-facing message.
 */
function PlaceNeuraxialBlock(type, site, ctx) {
    EnsurePhysState();
    var nx = SimState.neuraxial;
    if (type !== "spinal" && type !== "epidural") {
        return { ok: false, msg: "Invalid neuraxial type." };
    }
    if (type === "spinal" && site === "thoracic") {
        return { ok: false, msg: "Spinal placement must be Lumbar (below L2)." };
    }
    var safeSite = (site === "thoracic") ? "thoracic" : "lumbar";
    var diff = (ctx && ctx.difficulty) ? ctx.difficulty : ((SimState.case && SimState.case.difficulty) || "attending");
    var placement = "normal";
    if (type === "epidural") {
        var ivChance = (diff === "boards") ? 0.14 : ((diff === "trainee") ? 0.04 : 0.09);
        var itChance = (diff === "boards") ? 0.10 : ((diff === "trainee") ? 0.03 : 0.06);
        var roll = Math.random();
        if (roll < ivChance) placement = "intravascular";
        else if (roll < ivChance + itChance) placement = "intrathecal";
    }
    var keepConverted = Boolean(nx.convertedToGa);
    var keepGaReq = Boolean(nx.gaConversionRequired);
    var keepGaReason = nx.gaConversionReason || "";
    nx.placed = true;
    nx.type = type;
    nx.site = safeSite;
    nx.placement = placement;
    nx.testDoseDone = false;
    nx.testDoseResult = "";
    nx.lastTestDoseAtSec = -999;
    nx.patchy = false;
    nx.unilateral = false;
    nx.epiduralInfRateMlHr = 0;
    nx.epiduralInfDrug = "";
    nx.lastDrugName = "";
    nx.doseCount = 0;
    nx.convertedToGa = keepConverted;
    nx.gaConversionRequired = keepGaReq;
    nx.gaConversionReason = keepGaReason;
    var label = (type === "spinal" ? "Spinal" : "Epidural") + " (" + safeSite + ")";
    return {
        ok: true,
        msg: label + " placed. " + (type === "epidural" ? "Consider test dose before full bolus." : "Ready for intrathecal dose.")
    };
}

/**
 * Removes an active spinal or epidural access and clears epidural infusion rates.
 */
function RemoveNeuraxialBlock() {
    EnsurePhysState();
    var nx = SimState.neuraxial;
    if (DrugInfo && Array.isArray(DrugInfo.Drugs)) {
        for (var i = 1; i < DrugInfo.Drugs.length; i++) {
            var d = DrugInfo.Drugs[i];
            if (d && (d.route === "epidural" || d.route === "spinal") && d.adminInfusionRate > 0) {
                d.adminInfusionRate = 0;
                d.adminInfusionFlag = false;
            }
        }
    }
    nx.placed = false;
    nx.type = "";
    nx.placement = "normal";
    nx.testDoseDone = false;
    nx.testDoseResult = "";
    nx.epiduralInfRateMlHr = 0;
    nx.epiduralInfDrug = "";
}

/**
 * Delivers a spinal or epidural bolus with realistic test-dose and misplacement behavior.
 * @param {number} drugIdx Index into DrugInfo.Drugs.
 * @param {number} amount Dose in the drug's bolusUnit.
 * @return {object} Result with ok flag and clinician-facing message.
 */
function DeliverNeuraxialBolus(drugIdx, amount) {
    EnsurePhysState();
    EnsureDrugIndexCache();
    var d = DrugInfo.Drugs[drugIdx];
    var nx = SimState.neuraxial;
    if (!d || !(amount > 0) || !isFinite(amount)) {
        return { ok: false, msg: "Invalid neuraxial dose." };
    }
    var prof = NEURAXIAL_DRUG_PROFILES[d.nameStr];
    if (!prof) {
        return { ok: false, msg: d.nameStr + " has no neuraxial profile." };
    }
    if (!nx.placed) {
        return { ok: false, msg: "Place " + prof.route + " in OR + Setup first." };
    }
    if (nx.type !== prof.route) {
        return { ok: false, msg: d.nameStr + " requires " + prof.route + " access (" + nx.type + " is placed)." };
    }

    var lbm = Math.max(10, (SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70);
    var pedsScale = (typeof GetPedsScale === "function") ? Math.max(1, GetPedsScale()) : 1;
    var adultEquiv = amount * pedsScale;
    nx.lastDrugName = d.nameStr;
    nx.doseCount = (nx.doseCount || 0) + 1;

    if (prof.kind === "test") {
        nx.testDoseDone = true;
        nx.lastTestDoseAtSec = SimState.case.timeInSec;
        if (nx.placement === "intravascular") {
            nx.testDoseResult = "positive_iv";
            nx.epiTestSurgeSec = 32;
            nx.tinnitusActive = true;
            if (CachedDrugIdx.Lidocaine > 0) {
                var lidoTest = DrugInfo.Drugs[CachedDrugIdx.Lidocaine];
                var testLidoMg = prof.lidoMg / pedsScale;
                var lidoTestNorm = testLidoMg / (Math.max(0.2, lidoTest.bolusE100 || 1) * lbm);
                lidoTest.pkC1 = (lidoTest.pkC1 || 0) + lidoTestNorm * 1.45;
            }
            return { ok: true, msg: d.nameStr + " given. Patient reports metallic taste/tinnitus as HR rises." };
        }
        if (nx.placement === "intrathecal") {
            nx.testDoseResult = "positive_it";
            nx.pendingIntrathecalSec = 26;
            nx.pendingIntrathecalLevel = 14;
            return { ok: true, msg: d.nameStr + " given." };
        }
        nx.testDoseResult = "negative";
        if (nx.targetBlockLevel < 3) {
            nx.targetBlockLevel = 3;
            nx.blockDensity = Math.max(nx.blockDensity, 0.18);
            nx.durationLeftSec = Math.max(nx.durationLeftSec, 180);
        }
        return { ok: true, msg: d.nameStr + " given." };
    }

    if (prof.kind === "opioid") {
        var opiRatio = Math.max(0.2, Math.min(2.2, adultEquiv / prof.doseRef));
        nx.opioidLoad = Math.min(1.6, nx.opioidLoad + prof.opiGain * opiRatio);
        nx.opioidSystemicCe = Math.min(1.0, nx.opioidSystemicCe + prof.sysGain * opiRatio);
        nx.durationLeftSec = Math.max(nx.durationLeftSec, prof.durSec * Math.min(1.3, 0.8 + 0.25 * opiRatio));
        if (nx.blockDensity > 0.15) {
            nx.blockDensity = Math.min(1.0, nx.blockDensity + 0.08 * opiRatio);
        }
        return { ok: true, msg: d.nameStr + " " + amount + " " + d.bolusUnit + " administered (" + nx.type + ")." };
    }

    if (nx.type === "epidural" && nx.placement === "intravascular") {
        var lidoEquiv = adultEquiv * (prof.lidoEquivPerMl || 25);
        nx.totalLocalMg += adultEquiv * (prof.mgPerMl || 5);
        nx.tinnitusActive = true;
        if (CachedDrugIdx.Lidocaine > 0) {
            var lidoDrug = DrugInfo.Drugs[CachedDrugIdx.Lidocaine];
            var lidoNorm = lidoEquiv / (Math.max(0.2, lidoDrug.bolusE100 || 1) * lbm);
            lidoDrug.pkC1 = (lidoDrug.pkC1 || 0) + lidoNorm * 1.95;
            lidoDrug.adminBolusLevel = (lidoDrug.pkC1 / 1.8) * ((lidoDrug.bolusE100 || 1) * lbm);
        }
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("event", "Sudden tinnitus / agitation after epidural bolus", "", true);
        }
        return { ok: true, msg: d.nameStr + " " + amount + " " + d.bolusUnit + " given. Acute CNS/cardiac reaction!" };
    }

    if (nx.type === "epidural" && nx.placement === "intrathecal") {
        nx.highSpinalActive = true;
        nx.targetBlockLevel = 22;
        nx.blockDensity = 1.0;
        nx.onsetRate = 0.11;
        nx.durationLeftSec = Math.max(nx.durationLeftSec, 1600);
        nx.patchy = false;
        nx.unilateral = false;
        nx.totalLocalMg += adultEquiv * (prof.mgPerMl || 5);
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("event", "Rapidly ascending sensory/motor block after epidural dose", "", true);
        }
        return { ok: true, msg: d.nameStr + " " + amount + " " + d.bolusUnit + " given. Rapid block ascent noted!" };
    }

    var ratio = Math.max(0.25, Math.min(2.0, adultEquiv / prof.doseRef));
    var effRatio = (ratio <= 1.0) ? ratio : (1.0 + (ratio - 1.0) * 0.55);
    var siteBase = (nx.site === "thoracic") ? 11.5 : (nx.type === "spinal" ? 1.5 : 5.5);
    var newTarget = siteBase + prof.levelGain * effRatio;
    if (nx.type === "epidural" && nx.blockLevel > 2) {
        newTarget = Math.max(nx.targetBlockLevel, Math.min(18, nx.blockLevel + prof.levelGain * 0.45 * effRatio));
    }
    if (newTarget >= 20) {
        nx.highSpinalActive = true;
    }
    nx.targetBlockLevel = Math.min(22, Math.max(nx.targetBlockLevel, newTarget));
    nx.blockDensity = Math.min(1.0, Math.max(nx.blockDensity, prof.density * Math.min(1.05, 0.72 + 0.30 * ratio)));
    nx.onsetRate = prof.onset || 0.07;
    nx.durationLeftSec = Math.max(nx.durationLeftSec, prof.durSec * Math.min(1.35, 0.75 + 0.30 * ratio));
    nx.localLoad = Math.min(1.5, nx.localLoad + 0.65 * ratio);
    nx.totalLocalMg += (nx.type === "spinal") ? adultEquiv : (adultEquiv * (prof.mgPerMl || 5));
    return { ok: true, msg: d.nameStr + " " + amount + " " + d.bolusUnit + " administered (" + nx.type + ")." };
}

/**
 * Sets or stops a continuous epidural infusion rate in SimState.neuraxial.
 * @param {number} drugIdx Index into DrugInfo.Drugs.
 * @param {number} rate Infusion rate (0 to stop).
 * @return {object} Result with ok flag and clinician-facing message.
 */
function SetNeuraxialInfusion(drugIdx, rate) {
    EnsurePhysState();
    var d = DrugInfo.Drugs[drugIdx];
    var nx = SimState.neuraxial;
    if (!d) return { ok: false, msg: "Invalid infusion drug." };
    var safeRate = (typeof rate === "number" && isFinite(rate) && rate > 0) ? rate : 0;
    if (safeRate <= 0) {
        d.adminInfusionRate = 0;
        d.adminInfusionFlag = false;
        if (nx.epiduralInfDrug === d.nameStr) {
            nx.epiduralInfDrug = "";
            nx.epiduralInfRateMlHr = 0;
        }
        return { ok: true, msg: d.nameStr + " infusion stopped." };
    }
    if (!nx.placed || nx.type !== "epidural") {
        d.adminInfusionRate = 0;
        d.adminInfusionFlag = false;
        return { ok: false, msg: "Epidural catheter must be placed to start " + d.nameStr + " infusion." };
    }
    d.adminInfusionRate = safeRate;
    d.adminInfusionFlag = true;
    nx.epiduralInfDrug = d.nameStr;
    nx.epiduralInfRateMlHr = safeRate;
    return { ok: true, msg: d.nameStr + " infusion set to " + safeRate + " " + d.infusionUnit + "." };
}

/**
 * Advances neuraxial block onset, regression, infusions, and test-dose effects.
 * Uses simulated time (respects IsSimPaused via StepPhysiologyDrugs).
 * @param {number} dt Elapsed simulation seconds.
 * @param {number} lbm Lean body mass in kg.
 */
function StepPhysiologyNeuraxial(dt, lbm) {
    EnsurePhysState();
    var nx = SimState.neuraxial;
    if (!nx || !(dt > 0) || !isFinite(dt)) return;
    if (nx.epiTestSurgeSec > 0) {
        nx.epiTestSurgeSec = Math.max(0, nx.epiTestSurgeSec - dt);
    }
    if (nx.pendingIntrathecalSec > 0) {
        nx.pendingIntrathecalSec = Math.max(0, nx.pendingIntrathecalSec - dt);
        if (nx.pendingIntrathecalSec === 0) {
            nx.targetBlockLevel = Math.max(nx.targetBlockLevel, nx.pendingIntrathecalLevel || 14);
            nx.blockDensity = Math.max(nx.blockDensity, 0.92);
            nx.onsetRate = 0.09;
            nx.durationLeftSec = Math.max(nx.durationLeftSec, 1100);
        }
    }
    var infPedsScale = (typeof GetPedsScale === "function") ? Math.max(1, GetPedsScale()) : 1;
    var adultInfRate = nx.epiduralInfRateMlHr * infPedsScale;
    if (adultInfRate > 0 && nx.placed && nx.type === "epidural") {
        var infProf = NEURAXIAL_DRUG_PROFILES[nx.epiduralInfDrug];
        if (infProf && infProf.kind === "local") {
            if (nx.placement === "intravascular") {
                if (CachedDrugIdx.Lidocaine > 0) {
                    var lDrug = DrugInfo.Drugs[CachedDrugIdx.Lidocaine];
                    var infLidoRate = infProf.infLidoEquivPerMl || infProf.lidoEquivPerMl || 20;
                    var lMgSec = (adultInfRate / 3600) * infLidoRate * dt;
                    lDrug.pkC1 = (lDrug.pkC1 || 0) + (lMgSec / (Math.max(0.2, lDrug.bolusE100 || 1) * Math.max(10, lbm))) * 1.4;
                }
            } else if (nx.placement === "intrathecal") {
                nx.highSpinalActive = true;
                nx.targetBlockLevel = Math.min(22, Math.max(nx.targetBlockLevel, 20));
                nx.blockDensity = 1.0;
                nx.durationLeftSec = Math.max(nx.durationLeftSec, 600);
            } else {
                var infFloor = (nx.site === "thoracic") ? 13 : 10;
                var infBoost = Math.min(4, adultInfRate * 0.25);
                if (!nx.patchy) {
                    nx.targetBlockLevel = Math.max(nx.targetBlockLevel, infFloor + infBoost);
                    nx.blockDensity = Math.min(0.95, Math.max(nx.blockDensity, 0.72));
                }
                nx.durationLeftSec = Math.max(nx.durationLeftSec, 480);
            }
        } else if (infProf && infProf.kind === "opioid") {
            var opInfRatio = Math.min(1.2, adultInfRate / 35);
            nx.opioidLoad = Math.min(1.5, nx.opioidLoad + 0.004 * opInfRatio * dt);
            nx.opioidSystemicCe = Math.min(0.8, nx.opioidSystemicCe + 0.0018 * opInfRatio * dt);
        }
    }
    if (nx.durationLeftSec > 0) {
        nx.durationLeftSec = Math.max(0, nx.durationLeftSec - dt);
        var onsetAlpha = DtAlpha(dt, Math.max(4, 1 / Math.max(0.02, nx.onsetRate || 0.07)));
        nx.blockLevel += onsetAlpha * (nx.targetBlockLevel - nx.blockLevel);
    } else {
        nx.targetBlockLevel = Math.max(0, nx.targetBlockLevel - 0.03 * dt);
        nx.blockLevel = Math.max(0, nx.blockLevel - 0.025 * dt);
        nx.blockDensity = Math.max(0, nx.blockDensity - 0.004 * dt);
        nx.localLoad = Math.max(0, nx.localLoad - 0.004 * dt);
    }
    if (nx.blockLevel < 18 && nx.targetBlockLevel < 18) nx.highSpinalActive = false;
    if (nx.opioidLoad > 0) nx.opioidLoad = Math.max(0, nx.opioidLoad - 0.00045 * dt);
    if (nx.opioidSystemicCe > 0) nx.opioidSystemicCe = Math.max(0, nx.opioidSystemicCe - 0.00035 * dt);
    if (nx.tinnitusActive && GetDrugCe(CachedDrugIdx.Lidocaine) < 1.2 && nx.epiTestSurgeSec <= 0) {
        nx.tinnitusActive = false;
    }
}

function HillResponse(ce, ec50, gamma, emax) {
    if (ce <= 0.0001) return 0;
    var c = Math.pow(ce, gamma);
    var e = Math.pow(ec50, gamma);
    var base = emax * (c / (c + e));
    var ratio = ce / Math.max(0.05, ec50);
    if (ratio > 1.5) {
        var extra = emax * 0.85 * Math.log(1.0 + (ratio - 1.5));
        return Math.min(emax * 6.5, base + extra);
    }
    return base;
}

function StepPkCompartments(dt, lbm, circScale) {
    var subSteps = 2;
    var pkSpeed = (SimState.case.currentCase && SimState.case.currentCase.pkTimeScale != null) ? SimState.case.currentCase.pkTimeScale : PkTimeScale;
    var h = (dt * pkSpeed) / subSteps;

    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (!d) continue;
        if (d.route === "spinal" || d.route === "epidural") continue;
        if (d.pkC1 === undefined) { d.pkC1 = 0; d.pkC2 = 0; d.pkC3 = 0; d.pkCe = 0; }

        var prof = GetPkProfile(d);
        var infE100 = (d.infusionE100 && d.infusionE100 > 0) ? d.infusionE100 : (prof.infE100 || 0);
        var infUnit = String(d.infusionUnit || "");
        var wtInfScale = (infUnit && infUnit.indexOf("/kg") === -1) ? (70.0 / Math.max(3, lbm)) : 1.0;
        var infRateNorm = (d.adminInfusionRate > 0 && infE100 > 0)
            ? ((d.adminInfusionRate / infE100) * wtInfScale)
            : 0;

        if (d.pkC1 > 1e-5 || d.pkC2 > 1e-5 || d.pkC3 > 1e-5 || d.pkCe > 1e-5 || infRateNorm > 0) {
            var isSelfClearing = (d.nameStr === "Esmolol" || d.nameStr === "Remifentanil" || d.nameStr === "Succinylcholine" || d.nameStr === "Adenosine");
            var adeFloor = (d.nameStr === "Adenosine") ? 0.60 : 0.28;
            var k10 = prof.k10 * (isSelfClearing ? Math.max(adeFloor, circScale) : circScale);
            var k12 = prof.k12 * circScale;
            var k21 = prof.k21 * circScale;
            var k13 = prof.k13 * circScale;
            var k31 = prof.k31 * circScale;
            var ke0 = prof.ke0 * (d.nameStr === "Adenosine" ? Math.max(0.85, circScale) : circScale);
            var input = infRateNorm * prof.k10;

            for (var s = 0; s < subSteps; s++) {
                var c1 = d.pkC1, c2 = d.pkC2, c3 = d.pkC3, ce = d.pkCe;
                var dc1 = input - k10 * c1 - k12 * (c1 - c2) - k13 * (c1 - c3);
                var dc2 = k21 * (c1 - c2);
                var dc3 = k31 * (c1 - c3);
                var dce = ke0 * (c1 - ce);

                d.pkC1 = Math.max(0, c1 + dc1 * h);
                d.pkC2 = Math.max(0, c2 + dc2 * h);
                d.pkC3 = Math.max(0, c3 + dc3 * h);
                d.pkCe = Math.max(0, ce + dce * h);
            }
            var bolusScale = (d.bolusE100 || 1) * lbm;
            d.effectSiteLevel = d.pkCe * bolusScale;
            d.adminBolusLevel = (d.pkC1 / prof.bolusGain) * bolusScale;
        } else {
            d.pkC1 = 0; d.pkC2 = 0; d.pkC3 = 0; d.pkCe = 0;
            d.effectSiteLevel = 0;
            d.adminBolusLevel = 0;
        }
    }
}

function EvaluateCaseModifiers() {
    var anaphSeverity = 0;

    // 1. MH susceptibility (triggered by Succinylcholine or volatile agents until Dantrolene given)
    if (SimState.case.currentCase.mhSusceptible) {
        var succCe = GetDrugCe(CachedDrugIdx.Succinylcholine);
        var volAlv = (SimState.gas.alvDes || 0) + (SimState.gas.alvIso || 0) + (SimState.gas.alvSev || 0) + (SimState.gas.alvEnf || 0) + (SimState.gas.alvHal || 0);
        if (succCe > 0.08 || volAlv > 0.15) {
            if (!SimState.case.currentState.hiCo2ProdFlag) {
                SimState.case.currentState.hiCo2ProdFlag = true;
                RecordComplication("Malignant Hyperthermia");
                if (typeof SimState.ui.caseLogStr2 === "string") {
                    SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  [EVENT] Clinical change detected.\n";
                }
            }
        }
    }

    // 2. Allergen exposure tracking + anaphylactic physiology
    var allergies = Array.isArray(SimState.case.currentCase.allergies) ? SimState.case.currentCase.allergies : [];
    if (allergies.length > 0 && SimState.case) {
        for (var a = 0; a < allergies.length; a++) {
            var allergenName = String(allergies[a] || "").trim();
            if (!allergenName) continue;
            var idx = SafeDrugIndex(allergenName);
            if (idx > 0) {
                var dObj = DrugInfo.Drugs[idx];
                var exposed = Boolean(dObj.adminBolusFlag || dObj.adminInfusionFlag || (dObj.pkC1 || 0) > 0.01 || (dObj.pkCe || 0) > 0.01);
                if (exposed && SimState.case.exposedAllergens.indexOf(dObj.nameStr) === -1) {
                    SimState.case.exposedAllergens.push(dObj.nameStr);
                    RecordComplication("Anaphylaxis (" + dObj.nameStr + ")");
                    if (typeof SimState.ui.caseLogStr2 === "string") {
                        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  [EVENT] Clinical change detected.\n";
                    }
                }
            }
        }
        if (SimState.case.exposedAllergens.length > 0 && SimState.case.currentCase.autoAnaphylaxis !== false) {
            var epiTreat = Math.min(1.0, GetDrugCe(CachedDrugIdx.Epinephrine) * 0.8 + GetDrugInfRate(CachedDrugIdx.Epinephrine) / 0.05);
            var adjTreat = Math.min(0.4, GetDrugCe(CachedDrugIdx.Hydrocortisone) * 0.25 + GetDrugCe(CachedDrugIdx.Diphenhydramine) * 0.25);
            anaphSeverity = Math.max(0, 1.0 - epiTreat - adjTreat);
        }
    }

    return { anaphSeverity: anaphSeverity };
}

function GetPatientAgeCategory(lbm) {
    var cat = (SimState.case.currentCase && SimState.case.currentCase.patientCategory) ? String(SimState.case.currentCase.patientCategory).toLowerCase() : "";
    if (cat === "neonatal" || cat === "pediatric" || cat === "adult") return cat;
    if (cat === "elderly") return "adult";
    if (lbm < 12) return "neonatal";
    if (lbm < 40) return "pediatric";
    return "adult";
}

/**
 * Advances arrhythmia triggers, cardioversion/defibrillation, and ECG artifact sources.
 */
function ProcessDynamicArrhythmia(dt, lbm, catechoLoad, unopposedK, stMax, betaBlockLoad, ccbLoad, acidPh, tempC, lidoCe, hypoGlu, adeCe, antiMuscCe, awakeStim, spo2Now) {
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    if (SimState.hemo && SimState.hemo.dead) return;
    if (SimState.case.currentState.finalState !== 0 && !DynamicArrhythmia.active && !DynamicArrhythmia.svtActive && !DynamicArrhythmia.aivrActive) return;

    var r = SimState.case.currentState.rhythm || "Sinus1";
    var hemo = SimState.hemo;
    var arr = DynamicArrhythmia;
    var ageCat = GetPatientAgeCategory(lbm);

    if (arr.shockCooldown > 0) arr.shockCooldown = Math.max(0, arr.shockCooldown - dt);
    if (arr.svtCooldown > 0) arr.svtCooldown = Math.max(0, arr.svtCooldown - dt);
    if (arr.runCooldown > 0) arr.runCooldown = Math.max(0, arr.runCooldown - dt);
    if (arr.coupletCooldown > 0) arr.coupletCooldown = Math.max(0, arr.coupletCooldown - dt);

    var amioCe = GetDrugCe(CachedDrugIdx.Amiodarone);
    var magCe  = GetDrugCe(CachedDrugIdx.Magnesium);
    var bbCcbLoad = (betaBlockLoad || 0) + (ccbLoad || 0);
    var bbProtection = Math.min(1.2, bbCcbLoad * 0.45);
    var lidoAntiArr = (lidoCe <= 2.2) ? Math.min(1.1, lidoCe * 0.85) : 0;
    var antiArrLoad = Math.min(2.8, amioCe * 1.1 + lidoAntiArr + magCe * 0.8 + bbProtection);

    // LAST (Local Anesthetic Systemic Toxicity) starts ~2.4x E100 (~2.4+ mg/kg rapid IV)
    var lastDrive = (lidoCe > 2.4) ? Math.min(3.0, (lidoCe - 2.4) * 1.05) : 0;
    var effCatecho = Math.max(0, catechoLoad - (betaBlockLoad || 0) * 1.1);
    var kDrive = (unopposedK > 1.1) ? Math.min(2.8, (unopposedK - 1.1) * 1.25) : 0;
    if (hemo.postRoscGraceSec > 0) {
        hemo.postRoscGraceSec = Math.max(0, hemo.postRoscGraceSec - dt);
    }
    var inActiveCode = Boolean(SimState.hemo.doingCprFlag || hemo.peaActive || hemo.pulselessVtach || r === "Asystole1" || r === "Vfib2");
    var cprRescueMode = Boolean(inActiveCode || ((r === "Vtach3" || hemo.postRoscGraceSec > 0) && catechoLoad < 55));
    var catThresh = inActiveCode ? 999.0 : (cprRescueMode ? 48.0 : 2.8);
    var catDrive = (effCatecho > catThresh) ? Math.min(2.8, (effCatecho - catThresh) * 0.65) : 0;
    var ischDrive = (hemo.ischemiaLoad > 1.2)
        ? Math.min(2.0, (hemo.ischemiaLoad - 1.2) * 1.05)
        : ((stMax >= 1.4 && typeof spo2Now === "number" && spo2Now < 84) ? 0.9 : 0);
    var hypoxDrive = (typeof spo2Now === "number" && spo2Now > 0 && spo2Now < 72) ? ((72 - spo2Now) * 0.065) : 0;
    var acidDrive = (typeof acidPh === "number" && acidPh > 6.4 && acidPh < 7.12) ? ((7.12 - acidPh) * 4.2) : 0;
    var hypoTempDrive = (typeof tempC === "number" && tempC < 33.0) ? ((33.0 - tempC) * 0.85) : 0;
    var hypoGluDrive = (typeof hypoGlu === "number" && hypoGlu < 32) ? ((32 - hypoGlu) * 0.09) : 0;

    var netDrive = (kDrive + catDrive + ischDrive + hypoxDrive + acidDrive + lastDrive + hypoTempDrive + hypoGluDrive) - antiArrLoad * 0.80;

    // 1. Handle Defibrillation / Cardioversion Shock
    if (typeof SimState.monitor.hemoZapCount === "number" && SimState.monitor.hemoZapCount > 0) {
        if (!arr.zapHandled) {
            arr.zapHandled = true;
            var energy = (typeof SimState.hemo.defibedEnergy === "number") ? SimState.hemo.defibedEnergy : 0;
            var minUnsyncJ = (lbm < 40) ? (2 * lbm) : 150;
            var minCardioJ = (lbm < 40) ? (1 * lbm) : 50;

            var coldLock = (typeof tempC === "number" && tempC < 30.5);
            if (r === "Vfib2") {
                if (SimState.hemo.syncedFlag) {
                    if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += "Synchronized shock failed: no QRS detected in VFib.\n";
                } else if (energy < minUnsyncJ) {
                    if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): no rhythm conversion.\n";
                } else {
                    var vfConvertOk = !coldLock && ((netDrive < 1.35) || (antiArrLoad >= 0.45 && netDrive < 2.35));
                    if (vfConvertOk) {
                        var enterReperfAivr = (hemo.arrestSec >= 10 || hemo.organDebt >= 12);
                        arr.active = false;
                        arr.vtTimer = 0;
                        arr.triggerScore = 0;
                        arr.shockCooldown = 14;
                        hemo.peaActive = false;
                        hemo.pulselessVtach = false;
                        hemo.postRoscGraceSec = 90;
                        if (enterReperfAivr) {
                            arr.aivrActive = true;
                            arr.aivrSec = 15 + Math.round(Math.random() * 7);
                            arr.aivrRate = 76 + Math.round(Math.random() * 18);
                            SimState.case.currentState.rhythm = "AIVR";
                            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): rhythm changed.\n";
                        } else {
                            SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
                            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): rhythm restored.\n";
                        }
                        if (typeof RecordEvent === "function") RecordEvent("ROSC", "milestone");
                    } else if (typeof SimState.ui.caseLogStr2 === "string") {
                        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): no rhythm conversion.\n";
                    }
                }
            } else if (r === "Vtach3") {
                var reqJ = SimState.hemo.syncedFlag ? minCardioJ : minUnsyncJ;
                if (energy < reqJ) {
                    if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): no rhythm conversion.\n";
                } else {
                    var vtConvertOk = !coldLock && ((netDrive < 1.55) || (antiArrLoad >= 0.35 && netDrive < 2.55));
                    if (vtConvertOk) {
                        var wasPulselessVt = Boolean(hemo.pulselessVtach);
                        var vtReperf = (wasPulselessVt && (hemo.arrestSec >= 10 || hemo.organDebt >= 12));
                        arr.active = false;
                        arr.vtTimer = 0;
                        arr.triggerScore = 0;
                        arr.shockCooldown = 14;
                        hemo.peaActive = false;
                        hemo.pulselessVtach = false;
                        if (wasPulselessVt) { hemo.postRoscGraceSec = 90; }
                        if (vtReperf) {
                            arr.aivrActive = true;
                            arr.aivrSec = 14 + Math.round(Math.random() * 6);
                            arr.aivrRate = 74 + Math.round(Math.random() * 16);
                            SimState.case.currentState.rhythm = "AIVR";
                            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): rhythm changed.\n";
                        } else {
                            SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
                            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): rhythm restored.\n";
                        }
                        if (wasPulselessVt && typeof RecordEvent === "function") RecordEvent("ROSC", "milestone");
                    } else if (typeof SimState.ui.caseLogStr2 === "string") {
                        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): no rhythm conversion.\n";
                    }
                }
            } else if (r === "Asystole1" || (hemo.peaActive && r !== "SVT")) {
                if (typeof SimState.ui.caseLogStr2 === "string") {
                    SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Shock delivered (" + energy + " J): no change.\n";
                }
            } else if (r === "SVT") {
                var reqSvtJ = SimState.hemo.syncedFlag ? minCardioJ : minUnsyncJ;
                if (energy >= reqSvtJ) {
                    SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
                    arr.svtActive = false;
                    arr.svtScore = 0;
                    arr.svtTimer = 0;
                    arr.svtCooldown = 60;
                    arr.shockCooldown = 12;
                    if (typeof SimState.ui.caseLogStr2 === "string") {
                        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  " + (SimState.hemo.syncedFlag ? "Synchronized cardioversion" : "Cardioversion") + " (" + energy + " J): SVT converted to sinus rhythm.\n";
                    }
                }
            }
        }
    } else {
        arr.zapHandled = false;
    }

    r = SimState.case.currentState.rhythm || "Sinus1";

    // 2. ARTF (ECG Artifact from shivering, light movement, CPR compressions, or surgical electrocautery)
    var isArrestElectrical = (r === "Asystole1" || r === "Vfib2" || (typeof SimState.hemo.hr === "number" && SimState.hemo.hr < 11));
    var artfReason = "";
    var artfIntensity = 0;
    if (arr.cauteryManualSec > 0) {
        arr.cauteryManualSec = Math.max(0, arr.cauteryManualSec - dt);
        if (!isArrestElectrical) {
            artfReason = "Electrocautery";
            artfIntensity = 0.95;
        }
    } else if (SimState.hemo.doingCprFlag) {
        artfReason = "CPR Compressions";
        artfIntensity = 0.85;
    } else if (!isArrestElectrical) {
        if (typeof tempC === "number" && tempC < 35.6 && SimState.drugs.nmb < 0.30) {
            artfReason = "Hypothermic Shivering";
            artfIntensity = Math.min(1.0, 0.40 + (35.6 - tempC) * 0.45);
        } else if (SimState.drugs.doa < 0.45 && SimState.drugs.nmb < 0.35 && (awakeStim > 0.12 || PrpLaryngospasm > 0.25)) {
            artfReason = "Patient Movement";
            artfIntensity = Math.min(1.0, 0.45 + awakeStim * 0.45);
        } else if (SimState.case.surgeonModeStr === "operating") {
            if (!arr.cauteryGapSec || arr.cauteryGapSec <= 0) {
                arr.cauteryGapSec = 12 + Math.random() * 26;
                arr.cauteryBurstSec = 1.4 + Math.random() * 3.4;
                arr.cauteryTimer = 0;
            }
            arr.cauteryTimer = (arr.cauteryTimer || 0) + dt;
            if (arr.cauteryTimer >= arr.cauteryGapSec) {
                if (arr.cauteryTimer < arr.cauteryGapSec + arr.cauteryBurstSec) {
                    artfReason = "Electrocautery";
                    artfIntensity = 0.95;
                } else {
                    arr.cauteryTimer = 0;
                    arr.cauteryGapSec = 12 + Math.random() * 26;
                    arr.cauteryBurstSec = 1.4 + Math.random() * 3.4;
                }
            }
        } else {
            arr.cauteryTimer = 0;
            arr.cauteryGapSec = 0;
            arr.cauteryBurstSec = 0;
        }
    }
    arr.artfActive = Boolean(artfIntensity > 0.1);
    arr.artfIntensity = artfIntensity;
    arr.artfReason = artfReason;

    if (r === "Asystole1" && !arr.active) return;

    // 3. SVT Paroxysmal Reentry Trigger + Termination
    if (r === "SVT" || arr.svtActive) {
        if (r !== "SVT") SimState.case.currentState.rhythm = "SVT";
        arr.svtTimer = (arr.svtTimer || 0) + dt;
        var adConverted = (adeCe >= 0.70 && hemo.adenosinePauseSec >= 1.4);
        var rateCtrlConverted = (bbCcbLoad >= 0.65 || amioCe >= 0.65);
        var vagalSpontResolved = (arr.svtTimer > 22 && SimState.drugs.doa >= 1.35 && effCatecho < 0.25 && stMax < 0.5 && awakeStim <= 0);
        if (adConverted || rateCtrlConverted || vagalSpontResolved) {
            SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
            arr.svtActive = false;
            arr.svtScore = 0;
            arr.svtTimer = 0;
            arr.svtCooldown = 55;
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Rhythm returned to baseline.\n";
            }
        }
    } else if ((r === "Sinus1" || r === "St1" || r === "St2") && !arr.active && !arr.aivrActive && !hemo.peaActive && arr.svtCooldown <= 0 && adeCe < 0.25 && bbCcbLoad < 0.55) {
        var svtDrive = 0;
        if (effCatecho > 1.75) svtDrive += (effCatecho - 1.75) * 0.55;
        if (catechoLoad > 0.70 && antiMuscCe > 0.35) svtDrive += 0.75;
        if (awakeStim > 0.45 && SimState.drugs.doa < 0.75 && (effCatecho > 0.65 || antiMuscCe > 0.25)) svtDrive += 0.65;
        if (ageCat === "pediatric" && effCatecho > 1.25 && SimState.drugs.doa < 0.85) svtDrive += (effCatecho - 1.25) * 0.50;
        if (svtDrive > 0.35) {
            arr.svtScore += svtDrive * 0.22 * dt;
            if (arr.svtScore >= 1.0) {
                arr.origRhythm = r;
                arr.svtActive = true;
                arr.svtTimer = 0;
                arr.svtRate = (ageCat === "adult")
                    ? (178 + Math.round(Math.random() * 28))
                    : ((ageCat === "pediatric") ? (204 + Math.round(Math.random() * 24)) : (220 + Math.round(Math.random() * 20)));
                SimState.case.currentState.rhythm = "SVT";
                RecordComplication("Supraventricular Tachycardia (SVT)");
                if (typeof SimState.ui.caseLogStr2 === "string") {
                    SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Rhythm change detected.\n";
                }
            }
        } else {
            arr.svtScore = Math.max(0, arr.svtScore - 0.14 * dt);
        }
    }

    r = SimState.case.currentState.rhythm || "Sinus1";

    // 4. AIVR (Post-ROSC Reperfusion or Ventricular Escape)
    if (r === "AIVR" || arr.aivrActive) {
        if (r !== "AIVR") SimState.case.currentState.rhythm = "AIVR";
        arr.aivrSec = Math.max(0, (arr.aivrSec || 0) - dt);
        var sinusOverdrive = (antiMuscCe >= 0.35) || ((SimState.hemo.baseHr + SimState.hemo.deltaHr) >= 104 && arr.aivrSec <= 8);
        if ((arr.aivrSec <= 0 && !hemo.peaActive) || sinusOverdrive) {
            arr.aivrActive = false;
            arr.aivrSec = 0;
            SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Rhythm returned to baseline.\n";
            }
        }
    } else if ((r === "Sinus1" || r === "St1") && !arr.active && !arr.svtActive && !hemo.peaActive) {
        var intrinsicSinus = (SimState.hemo.baseHr || 75) + (SimState.hemo.deltaHr || 0);
        if (intrinsicSinus >= 18 && intrinsicSinus < 50 && PddEctopyRisk >= 0.16 && (bbCcbLoad > 0.55 || acidPh < 7.22 || spo2Now < 82) && antiMuscCe < 0.25) {
            arr.aivrActive = true;
            arr.aivrSec = 12;
            arr.aivrRate = 64 + Math.round(Math.random() * 20);
            arr.origRhythm = r;
            SimState.case.currentState.rhythm = "AIVR";
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Rhythm change detected.\n";
            }
        }
    }

    r = SimState.case.currentState.rhythm || "Sinus1";

    // 5. Ectopy Bursts (RUN = 3+ PVCs, CPT = 2 PVCs) + Degeneration to VTach / VFib
    if (r !== "Vtach3" && r !== "Vfib2" && r !== "Asystole1" && r !== "SVT" && r !== "AIVR") {
        if (PddEctopyRisk >= 0.34 && netDrive >= 0.35 && arr.runCooldown <= 0 && antiArrLoad < 0.70) {
            arr.runRequestedBeats = 3 + Math.floor(Math.random() * 5); // 3-7 consecutive PVCs
            arr.runCooldown = 14 + Math.random() * 10;
        } else if (PddEctopyRisk >= 0.22 && arr.coupletCooldown <= 0 && antiArrLoad < 0.70) {
            arr.coupletRequested = true;
            arr.coupletCooldown = 10 + Math.random() * 8;
        }

        if (arr.shockCooldown <= 0 && netDrive > 0.65) {
            arr.triggerScore += netDrive * 0.16 * dt;
            if (arr.triggerScore >= 1.0) {
                if (!arr.active) arr.origRhythm = r;
                arr.active = true;
                arr.vtTimer = 0;
                SimState.case.currentState.rhythm = (kDrive > 1.2 || lastDrive > 1.2 || netDrive > 1.8) ? "Vfib2" : "Vtach3";
                hemo.peaActive = false;
                if (SimState.case.currentState.rhythm !== "Vtach3") hemo.pulselessVtach = false;
                hemo.arrestCause = (lastDrive > 1.0) ? "LAST (Local Anesthetic Toxicity)"
                    : (kDrive > 1.0 ? "Hyperkalemic Arrhythmia"
                    : (catDrive > 1.0 ? "Catecholamine / Pressor Toxicity"
                    : (hypoGluDrive > 0.8 ? "Severe Hypoglycemia"
                    : (ischDrive > 0.9 ? "Myocardial Ischemia" : "Hypoxic / Acidotic Arrhythmia"))));
                RecordComplication(SimState.case.currentState.rhythm === "Vfib2" ? "Ventricular Fibrillation" : "Ventricular Tachycardia");
                if (typeof SimState.ui.caseLogStr2 === "string") {
                    SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Acute rhythm deterioration detected.\n";
                }
            }
        } else {
            arr.triggerScore = Math.max(0, arr.triggerScore - 0.15 * dt);
        }
    } else if (r === "Vtach3") {
        arr.vtTimer += dt;
        if (arr.active && antiArrLoad >= 0.65 && netDrive < 0.7) {
            SimState.case.currentState.rhythm = arr.origRhythm || "Sinus1";
            arr.active = false;
            arr.vtTimer = 0;
            arr.triggerScore = 0;
            arr.shockCooldown = 12;
            hemo.pulselessVtach = false;
            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Rhythm returned to baseline.\n";
        } else if (arr.active && netDrive > 0.75 && arr.vtTimer > 14) {
            SimState.case.currentState.rhythm = "Vfib2";
            hemo.peaActive = false;
            hemo.pulselessVtach = false;
            RecordComplication("Ventricular Fibrillation");
            if (typeof SimState.ui.caseLogStr2 === "string") SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Acute rhythm deterioration detected.\n";
        }
    }
}

function MakeTimeStrSafe() {
    if (typeof MakeTimeStr === "function") return MakeTimeStr();
    var sec = Math.max(0, Math.floor(SimState.case.timeInSec || 0));
    var hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}

function TriggerPermanentDeath(reason) {
    var hemo = SimState.hemo;
    if (hemo.dead) return;
    hemo.dead = true;
    hemo.deathReason = reason || "Irreversible hypoxic-ischemic cardiac arrest";
    hemo.peaActive = false;
    hemo.pulselessVtach = false;
    SimState.case.currentState.rhythm = "Asystole1";
    SimState.case.currentState.spSignal = 0;
    SimState.hemo.hr = 0;
    SimState.hemo.spRate = 0;
    SimState.hemo.abpS = 0;
    SimState.hemo.abpD = 0;
    SimState.hemo.abpM = 0;
    SimState.hemo.co = 0;
    SimState.hemo.doingCprFlag = false;
    SimState.monitor.hemoCprCount = 0;

    SimState.case.currentState.finalState = -1;
    SimState.case.gradeStr = "Fail";
    RecordComplication("Mortality: " + hemo.deathReason);

    if (typeof SimState.ui.caseLogStr2 === "string") {
        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  PATIENT EXPIRED: " + hemo.deathReason + " (irreversible organ injury).\n";
    }
    if (typeof RecordEvent === "function") {
        RecordEvent("EXPIRED", "milestone");
    }

    if (SimState.case.currentCase && SimState.case.currentCase.ctx && !SimState.case.currentCase.ctx.outcomeRecorded) {
        SimState.case.currentCase.ctx.failReason = hemo.deathReason;
        SimState.case.currentCase.ctx.outcomeRecorded = true;
        if (typeof RecordCareerOutcome === "function") {
            SimState.case.currentCase.ctx.savedStats = RecordCareerOutcome(false, SimState.case.currentCase.ctx.incidents);
        }
    }

    if (typeof FinalizeCaseOutcome === "function") {
        FinalizeCaseOutcome();
    }
}

function StepPhysiologyDrugs(dt) {
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1.0;
    EnsurePhysState();
    EnsureDrugIndexCache();

    var hemo = SimState.hemo;

    // Guard finite baselines
    if (!isFinite(SimState.gas.mac)) SimState.gas.mac = 0;
    if (!isFinite(SimState.drugs.mic)) SimState.drugs.mic = 0;
    if (!isFinite(SimState.drugs.doa)) SimState.drugs.doa = 0;
    if (!isFinite(SimState.drugs.nmb)) SimState.drugs.nmb = 0;
    if (!isFinite(SimState.hemo.deltaHr)) SimState.hemo.deltaHr = 0;
    if (!isFinite(SimState.hemo.deltaBp)) SimState.hemo.deltaBp = 0;
    if (!isFinite(SimState.hemo.volHr)) SimState.hemo.volHr = 0;
    if (!isFinite(SimState.hemo.volBp)) SimState.hemo.volBp = 0;
    if (!isFinite(SimState.hemo.volCvp)) SimState.hemo.volCvp = 0;
    if (!isFinite(SimState.hemo.physPhase)) SimState.hemo.physPhase = 0;
    if (!isFinite(SimState.hemo.hrNoise)) SimState.hemo.hrNoise = 0;
    if (!isFinite(SimState.hemo.bpNoise)) SimState.hemo.bpNoise = 0;
    if (!isFinite(SimState.hemo.hr)) SimState.hemo.hr = SimState.case.currentState.baseHr || 75;
    if (!isFinite(SimState.hemo.co)) SimState.hemo.co = SimState.case.currentState.cardiacOutput || 5.0;
    if (!isFinite(SimState.hemo.baseHr)) SimState.hemo.baseHr = SimState.case.currentState.baseHr || 75;
    if (!isFinite(SimState.hemo.baseSpRate)) SimState.hemo.baseSpRate = SimState.case.currentState.spRate || SimState.hemo.baseHr;
    if (!isFinite(SimState.hemo.baseAbpS)) SimState.hemo.baseAbpS = SimState.case.currentState.baseAbpS || 120;
    if (!isFinite(SimState.hemo.baseAbpD)) SimState.hemo.baseAbpD = SimState.case.currentState.baseAbpD || 80;
    if (!isFinite(SimState.hemo.baseAbpM)) SimState.hemo.baseAbpM = SimState.case.currentState.baseAbpM || 93;
    if (!isFinite(SimState.hemo.baseCo)) SimState.hemo.baseCo = SimState.case.currentState.cardiacOutput || 5.0;

    if (hemo.dead) {
        SimState.case.currentState.rhythm = "Asystole1";
        SimState.case.currentState.spSignal = 0;
        SimState.hemo.hr = 0; SimState.hemo.spRate = 0;
        SimState.hemo.abpS = 0; SimState.hemo.abpD = 0; SimState.hemo.abpM = 0; SimState.hemo.co = 0;
        SimState.hemo.doingCprFlag = false;
        StepPhysiologyNeuro(dt, true);
        return;
    }

    var lbm = Math.max(1, SimState.case.currentCase.leanBodyMass || 70);
    var ageCat = GetPatientAgeCategory(lbm);
    var isStateArrest = (SimState.case.currentState.rhythm == "Asystole1" || SimState.case.currentState.rhythm == "Vfib2" || SimState.case.currentState.baseHr == 0 || hemo.peaActive || (SimState.case.currentState.rhythm == "Vtach3" && hemo.pulselessVtach));
    var circScale = (isStateArrest || SimState.hemo.hr < 11)
        ? (SimState.hemo.doingCprFlag ? 0.38 : 0.03)
        : Math.max(0.10, Math.min(1.4, SimState.hemo.co / Math.max(0.5, SimState.hemo.baseCo)));

    // 1. Advance 3-compartment PK + effect-site
    StepPkCompartments(dt, lbm, circScale);

    // 2. Evaluate dynamic case triggers (MH susceptibility + allergen exposures)
    var caseMods = EvaluateCaseModifiers();

    // 3. Competitive receptor antagonists
    var nalCe = GetDrugCe(CachedDrugIdx.Naloxone);
    var fluCe = GetDrugCe(CachedDrugIdx.Flumazenil);
    var revNmbCe = GetDrugCe(CachedDrugIdx.Neostigmine);
    var sugCe = GetDrugCe(CachedDrugIdx.Sugammadex);
    var antiMuscCe = GetDrugCe(CachedDrugIdx.Atropine) + GetDrugCe(CachedDrugIdx.Glycopyrrolate);

    // 4. Evaluate PD across all drugs
    var targetDeltaHr = 0.0;
    var targetMic = 0.0;
    var targetNmb = 0.0;
    var opioidMic = 0.0;
    var hypnoticMic = 0.0;
    var betaBlockLoad = 0.0;
    var ccbLoad = 0.0;
    var catechoLoad = 0.0;

    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        var ce = d.pkCe || 0;
        if (ce < 0.001) continue;

        var prof = GetPkProfile(d);
        var ec50 = prof.ec50 || 1.0;

        if (prof.cls === "opioid") ec50 *= (1.0 + 3.0 * nalCe);
        else if (prof.cls === "benzo") ec50 *= (1.0 + 3.0 * fluCe);
        else if (prof.cls === "nmb_nd") {
            var isSteroidNmb = (d.nameStr === "Rocuronium" || d.nameStr === "Vecuronium");
            ec50 *= (1.0 + 2.8 * revNmbCe + (isSteroidNmb ? 8.5 * sugCe : 0));
        }

        if (prof.cls === "rev_opioid" || prof.cls === "rev_benzo" || prof.cls === "rev_nmb" ||
            prof.cls === "rev_nmb_steroid" || prof.cls === "antifibrinolytic" ||
            prof.cls === "mh_antidote" || prof.cls === "anticoagulant" || prof.cls === "antihistamine") {
            continue;
        }

        var unitResp = HillResponse(ce, ec50, prof.gamma, prof.emaxScale);
        var tmpDelta = unitResp * d.effectMagnitude;

        switch (d.effect) {
            case "hr": targetDeltaHr += tmpDelta; break;
            case "mic":
                targetMic += tmpDelta;
                if (prof.cls === "opioid") opioidMic += tmpDelta;
                else hypnoticMic += tmpDelta;
                break;
            case "nmb": targetNmb += tmpDelta; break;
            default: break;
        }

        if (prof.cls === "betablocker") betaBlockLoad += unitResp;
        if (prof.cls === "ccb") ccbLoad += unitResp;
        if (d.nameStr === "Epinephrine" || d.nameStr === "Norepinephrine" || d.nameStr === "Dobutamine") {
            catechoLoad += ce;
        }
        if (d.nameStr === "Phenylephrine") {
            catechoLoad += ce * 0.30;
        }

        var sec = PkSecondaryEffects[d.nameStr];
        if (sec && sec.hr) {
            targetDeltaHr += unitResp * sec.hr;
        }
    }

    StepPhysiologyNeuraxial(dt, lbm);
    var nx = SimState.neuraxial || {};
    var nxLevel = isFinite(nx.blockLevel) ? Math.max(0, nx.blockLevel) : 0;
    var nxDens = isFinite(nx.blockDensity) ? Math.max(0, Math.min(1, nx.blockDensity)) : 0;
    var nxSymp = Math.min(1.0, (nxLevel / 16.0) * nxDens);
    var nxOpiEff = GetUnifiedOpioidLoad(nalCe).neuraxialEff;
    if (nxOpiEff > 0.02) {
        var nxOpiMic = Math.min(0.28, nxOpiEff * 0.45);
        targetMic += nxOpiMic;
        opioidMic += nxOpiMic;
    }
    if (opioidMic > 0.05 && hypnoticMic > 0.05) {
        targetMic += Math.min(0.45, 0.30 * Math.sqrt(opioidMic * hypnoticMic));
    }
    if (nx.highSpinalActive && nxLevel >= 19.5) {
        targetMic += Math.min(1.15, (nxLevel - 19.0) * 0.42 * nxDens);
    }

    var totalBbCcb = betaBlockLoad + ccbLoad;

    // Key individual drug concentrations for physiological coupling
    var ntgCe   = GetDrugCe(CachedDrugIdx.Nitroglycerin);
    var nicCe   = GetDrugCe(CachedDrugIdx.Nicardipine);
    var milCe   = GetDrugCe(CachedDrugIdx.Milrinone);
    var propCe  = GetDrugCe(CachedDrugIdx.Propofol);
    var etomCe  = GetDrugCe(CachedDrugIdx.Etomidate);
    var ketCe   = GetDrugCe(CachedDrugIdx.Ketamine);
    var dexCe   = GetDrugCe(CachedDrugIdx.Dexmedetomidine);
    var morphCe = GetDrugCe(CachedDrugIdx.Morphine);
    var epiCe   = GetDrugCe(CachedDrugIdx.Epinephrine);
    var norCe   = GetDrugCe(CachedDrugIdx.Norepinephrine);
    var phenCe  = GetDrugCe(CachedDrugIdx.Phenylephrine);
    var ephCe   = GetDrugCe(CachedDrugIdx.Ephedrine);
    var dobCe   = GetDrugCe(CachedDrugIdx.Dobutamine);
    var vasoCe  = GetDrugCe(CachedDrugIdx.Vasopressin);
    var labCe   = GetDrugCe(CachedDrugIdx.Labetalol);
    var lidoCe  = GetDrugCe(CachedDrugIdx.Lidocaine);
    var magCe   = GetDrugCe(CachedDrugIdx.Magnesium);
    var danCe   = GetDrugCe(CachedDrugIdx.Dantrolene);
    var lipidCe = GetDrugCe(CachedDrugIdx.LipidEmulsion);
    var mbCe    = GetDrugCe(CachedDrugIdx.MethyleneBlue);
    var effLidoToxCe = Math.max(0, lidoCe - lipidCe * 1.45);
    var hydCe   = GetDrugCe(CachedDrugIdx.Hydrocortisone);
    var furCe   = GetDrugCe(CachedDrugIdx.Furosemide);
    var proCe   = GetDrugCe(CachedDrugIdx.Protamine);
    var diphCe  = GetDrugCe(CachedDrugIdx.Diphenhydramine);
    PrpCalciumLoad = GetDrugCe(CachedDrugIdx.Calcium);
    if (SimState && SimState.abg) {
        var lbmAbg = Math.max(1, (SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70);
        var prbcPerKg = (Number(SimState.fluids.totalPrbc) || 0) / lbmAbg;
        var targetIca = 1.20 - Math.min(0.55, prbcPerKg * 0.015) + Math.min(0.50, (PrpCalciumLoad || 0) * 0.42);
        if (!isFinite(targetIca)) targetIca = 1.20;
        targetIca = Math.max(0.45, Math.min(2.0, targetIca));
        var curIca = (typeof SimState.abg.ionizedCa === "number" && isFinite(SimState.abg.ionizedCa)) ? SimState.abg.ionizedCa : 1.20;
        SimState.abg.ionizedCa = curIca + DtAlpha(dt, 4.0) * (targetIca - curIca);

        var hepCe = GetDrugCe(CachedDrugIdx.Heparin);
        var protCe = GetDrugCe(CachedDrugIdx.Protamine);
        var netHep = Math.max(0, hepCe - protCe * 1.1);
        var targetAct = Math.max(95, Math.min(999, 120 + netHep * 420));
        var curAct = (typeof SimState.abg.actSec === "number" && isFinite(SimState.abg.actSec)) ? SimState.abg.actSec : 120;
        SimState.abg.actSec = curAct + DtAlpha(dt, 4.0) * (targetAct - curAct);
    }

    // 5. Smooth state-to-state baseline transitions
    var baseAlpha = isStateArrest ? DtAlpha(dt, 1.44) : DtAlpha(dt, 13.8);
    var slowAlpha = DtAlpha(dt, 12.0);
    if (isFinite(SimState.case.currentState.baseHr))        SimState.hemo.baseHr     += baseAlpha * (SimState.case.currentState.baseHr - SimState.hemo.baseHr);
    if (isFinite(SimState.case.currentState.spRate))        SimState.hemo.baseSpRate += baseAlpha * (SimState.case.currentState.spRate - SimState.hemo.baseSpRate);
    if (isFinite(SimState.case.currentState.baseAbpS))      SimState.hemo.baseAbpS   += baseAlpha * (SimState.case.currentState.baseAbpS - SimState.hemo.baseAbpS);
    if (isFinite(SimState.case.currentState.baseAbpD))      SimState.hemo.baseAbpD   += baseAlpha * (SimState.case.currentState.baseAbpD - SimState.hemo.baseAbpD);
    if (isFinite(SimState.case.currentState.baseAbpM))      SimState.hemo.baseAbpM   += baseAlpha * (SimState.case.currentState.baseAbpM - SimState.hemo.baseAbpM);
    if (isFinite(SimState.case.currentState.cvp))           SimState.hemo.baseCvp    += slowAlpha * (SimState.case.currentState.cvp - SimState.hemo.baseCvp);
    if (isFinite(SimState.case.currentState.papS))          SimState.hemo.basePapS   += slowAlpha * (SimState.case.currentState.papS - SimState.hemo.basePapS);
    if (isFinite(SimState.case.currentState.papD))          SimState.hemo.basePapD   += slowAlpha * (SimState.case.currentState.papD - SimState.hemo.basePapD);
    if (isFinite(SimState.case.currentState.papM))          SimState.hemo.basePapM   += slowAlpha * (SimState.case.currentState.papM - SimState.hemo.basePapM);
    if (isFinite(SimState.case.currentState.papW))          SimState.hemo.basePapW   += slowAlpha * (SimState.case.currentState.papW - SimState.hemo.basePapW);
    if (isFinite(SimState.case.currentState.cardiacOutput)) SimState.hemo.baseCo     += slowAlpha * (SimState.case.currentState.cardiacOutput - SimState.hemo.baseCo);

    // 6. Intravascular volume balance
    var netIntravascMl = 0.25 * (SimState.fluids.totalLr + SimState.fluids.totalNs + SimState.fluids.totalPl) + (SimState.fluids.totalAlb + SimState.fluids.totalPrbc) - SimState.fluids.totalEbl;
    var volRatio = Math.max(-1.6, Math.min(1.5, netIntravascMl / (lbm * 15)));
    var volScale = isStateArrest ? 0 : 1;
    var volAlpha = DtAlpha(dt, 19.5);
    SimState.hemo.volHr  += volAlpha * ((volRatio < 0 ? -volRatio * 20 : (SimState.hemo.baseHr > 90 ? -volRatio * 8 : 0)) - SimState.hemo.volHr);
    SimState.hemo.volCvp += volAlpha * ((volRatio * 4.5) - SimState.hemo.volCvp);

    var effPeep = (SimState && SimState.resp && typeof SimState.resp.effectivePeep === "number")
        ? SimState.resp.effectivePeep
        : ((typeof SimState.vent.peep === "number") ? SimState.vent.peep : 0);
    var peepLoad = (effPeep > 5) ? (effPeep - 5) : 0;

    // 7. Two-Phase Autonomic Baroreceptor Reserve
    var prevMap = isFinite(SimState.hemo.abpM) ? SimState.hemo.abpM : SimState.hemo.baseAbpM;
    var baseMapRef = Math.max(30, SimState.hemo.baseAbpM || 70);
    var mapDeficitRatio = Math.max(-0.85, (baseMapRef - prevMap) / baseMapRef);
    var reflexGain = Math.max(0.06, 1.0 - 0.35 * Math.min(1.8, SimState.drugs.doa) - 0.60 * Math.min(1.5, totalBbCcb) - 0.35 * Math.min(1.0, dexCe));
    var targetBaro = (mapDeficitRatio > 0.04)
        ? Math.min(1.8, mapDeficitRatio * 2.5 * reflexGain)
        : (mapDeficitRatio < -0.10 ? Math.max(-1.0, mapDeficitRatio * 1.4 * reflexGain) : 0);
    hemo.baroDrive += DtAlpha(dt, 3.2) * (targetBaro - hemo.baroDrive);

    var spo2Now = (typeof SimState.gas.spo2 === "number" && isFinite(SimState.gas.spo2)) ? SimState.gas.spo2 : 98;
    var acidPh = (typeof SimState.abg.artPh === "number" && isFinite(SimState.abg.artPh) && SimState.abg.artPh > 5) ? SimState.abg.artPh : 7.40;
    var gluNow = (typeof SimState.abg.glucose === "number" && isFinite(SimState.abg.glucose)) ? SimState.abg.glucose : 100;
    var tempNow = (typeof SimState.hemo.temperature === "number" && isFinite(SimState.hemo.temperature)) ? SimState.hemo.temperature : 36.9;

    // Deplete sympathetic reserve under sustained severe shock, extreme tachycardia, or hypoxemia
    var stressDrain = 0;
    if (prevMap < 0.62 * baseMapRef) stressDrain += (0.62 * baseMapRef - prevMap) * 0.0014;
    if (spo2Now < 82) stressDrain += (82 - spo2Now) * 0.0015;
    if (hemo.baroDrive > 0.8) stressDrain += (hemo.baroDrive - 0.8) * 0.015;
    if (stressDrain > 0) {
        hemo.sympReserve = Math.max(0.05, hemo.sympReserve - stressDrain * dt);
    } else if (prevMap >= 0.82 * baseMapRef && spo2Now >= 90) {
        hemo.sympReserve = Math.min(1.0, hemo.sympReserve + 0.008 * dt);
    }
    var sympComp = (hemo.baroDrive > 0) ? (hemo.baroDrive * hemo.sympReserve) : hemo.baroDrive;

    // 8. Coupled Preload, SVR, + Contractility
    var acidCatSens = (acidPh < 7.30) ? Math.max(0.25, 1.0 - (7.30 - acidPh) * 1.45) : 1.0;

    // 8a. Preload (Venous Return)
    var targetPreload = 1.0;
    targetPreload += (volRatio < 0) ? (volRatio * 0.48) : (volRatio * 0.14);
    targetPreload -= Math.min(0.84, 0.24 * ntgCe + 0.09 * Math.max(0, ntgCe - 1.5));
    targetPreload -= Math.min(0.55, 0.14 * propCe);
    targetPreload -= Math.min(0.45, 0.16 * milCe);
    targetPreload -= Math.min(0.30, 0.06 * SimState.gas.mac);
    targetPreload -= Math.min(0.30, 0.08 * morphCe);
    if (caseMods.anaphSeverity > 0) targetPreload -= 0.40 * caseMods.anaphSeverity;
    if (peepLoad > 0) targetPreload -= peepLoad * 0.024 * (volRatio < 0 ? 1.6 : 1.0);
    if (PrpPneumothorax) targetPreload *= 0.42;
    if (SimState.ui.positionStr === "trend") targetPreload += 0.08;
    else if (SimState.ui.positionStr === "lithotomy") targetPreload += 0.06;
    else if (SimState.ui.positionStr === "prone") targetPreload -= 0.04;
    else if (SimState.ui.positionStr === "reverseTrend" || SimState.ui.positionStr === "sitting" || SimState.ui.positionStr === "beachChair") targetPreload -= 0.08;
    if (sympComp > 0) targetPreload += 0.12 * Math.min(1.0, sympComp);
    if (nxSymp > 0.05) {
        var pregMult = (SimState.case.currentCase && SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.isPregnant && SimState.ui.positionStr !== "leftUterine") ? 1.35 : 1.0;
        targetPreload -= Math.min(0.46, 0.24 * nxSymp * pregMult);
    }
    targetPreload = Math.max(0.06, Math.min(1.40, targetPreload));
    hemo.preloadFactor += DtAlpha(dt, 4.2) * (targetPreload - hemo.preloadFactor);

    // 8b. SVR (Systemic Vascular Resistance)
    var targetSvr = 1.0;
    var vasodilationLoss =
        Math.min(0.85, 0.34 * nicCe) +
        Math.min(0.65, 0.14 * Math.max(0, ntgCe - 0.25)) +
        Math.min(0.65, 0.16 * propCe) +
        Math.min(0.50, 0.13 * SimState.gas.mac) +
        Math.min(0.50, 0.20 * milCe) +
        Math.min(0.45, 0.16 * labCe) +
        Math.min(0.28, 0.08 * magCe) +
        Math.min(0.38, 0.18 * proCe) +
        Math.min(0.22, 0.07 * morphCe) +
        Math.min(0.48, 0.30 * nxSymp + (nx.highSpinalActive ? 0.18 * nxDens : 0)) +
        (caseMods.anaphSeverity > 0 ? 0.50 * caseMods.anaphSeverity : 0) +
        (acidPh < 7.18 ? Math.min(0.55, (7.18 - acidPh) * 0.95) : 0);
    targetSvr -= Math.min(0.92, vasodilationLoss * 0.85);

    var pressorGain =
        (0.44 * phenCe + 0.50 * norCe + 0.34 * epiCe + 0.22 * ephCe + 0.18 * ketCe * hemo.sympReserve) * acidCatSens +
        (0.58 * vasoCe);
    if (nx.epiTestSurgeSec > 0) {
        pressorGain += 0.26 * Math.min(1.0, nx.epiTestSurgeSec / 18.0);
    }
    targetSvr += pressorGain;

    if (hydCe > 0.25 && targetSvr < 0.75) {
        targetSvr += Math.min(0.18, hydCe * 0.10);
    }
    if (mbCe > 0.05 && targetSvr < 1.15) {
        targetSvr += Math.min(0.32, mbCe * 0.26);
    }
    if (sympComp > 0) {
        var alphaBlunt = Math.max(0.25, 1.0 - 0.35 * labCe);
        targetSvr += 0.36 * Math.min(1.1, sympComp) * alphaBlunt * acidCatSens;
    } else if (sympComp < 0) {
        targetSvr += 0.12 * sympComp;
    }
    targetSvr = Math.max(0.08, Math.min(3.6, targetSvr));
    hemo.svrFactor += DtAlpha(dt, 4.0) * (targetSvr - hemo.svrFactor);

    // 8c. Contractility (Inotropy)
    var targetInotropy = 1.0;
    targetInotropy -= Math.min(0.88, 0.22 * Math.max(0, totalBbCcb - 0.25));
    targetInotropy -= Math.min(0.75, 0.16 * Math.max(0, propCe - 0.8));
    targetInotropy -= Math.min(0.55, 0.13 * SimState.gas.mac);
    targetInotropy -= Math.min(0.45, 0.08 * etomCe);
    if (effLidoToxCe > 2.0) targetInotropy -= Math.min(0.75, (effLidoToxCe - 2.0) * 0.26);
    if (acidPh < 7.18) targetInotropy -= Math.min(0.55, (7.18 - acidPh) * 1.15);
    if (hemo.ischemiaLoad > 0.4) targetInotropy -= Math.min(0.60, (hemo.ischemiaLoad - 0.4) * 0.26);
    if (spo2Now < 78) targetInotropy -= Math.min(0.55, (78 - spo2Now) * 0.018);
    if (gluNow < 32) targetInotropy -= Math.min(0.55, (32 - gluNow) * 0.024);

    var bbBlunt = Math.max(0.20, 1.0 - 0.45 * Math.min(1.6, betaBlockLoad));
    var inoBoost = (0.34 * epiCe + 0.28 * dobCe + 0.20 * norCe + 0.14 * ephCe + 0.12 * ketCe * hemo.sympReserve) * acidCatSens * bbBlunt
        + Math.min(0.28, 0.14 * milCe)
        + Math.min(0.25, 0.12 * PrpCalciumLoad);
    targetInotropy += inoBoost;
    if (sympComp > 0) targetInotropy += 0.18 * Math.min(1.0, sympComp) * bbBlunt;
    targetInotropy = Math.max(0.05, Math.min(2.2, targetInotropy));
    hemo.inotropyFactor += DtAlpha(dt, 4.2) * (targetInotropy - hemo.inotropyFactor);

    // 9. Age-Calibrated Heart Rate, Reflexes, + Hypoxic/Ischemic Bradycardia
    var awakeStim = (SimState && SimState.airway && SimState.airway.awakeStimSec > 0)
        ? Math.min(1.0, SimState.airway.awakeStimSec / 12.0)
        : 0;
    if (SimState && SimState.airway && SimState.airway.awakeStimSec > 0) {
        SimState.airway.awakeStimSec = Math.max(0, SimState.airway.awakeStimSec - dt);
    }
    if (PrpLaryngospasm > 0.15 || awakeStim > 0) {
        targetDeltaHr += PrpLaryngospasm * 40 + awakeStim * 35;
    }
    if (caseMods.anaphSeverity > 0) targetDeltaHr += caseMods.anaphSeverity * 32;
    if (PrpPneumothorax) targetDeltaHr += 32;
    if (gluNow < 45 && gluNow >= 28) targetDeltaHr += (45 - gluNow) * 1.4; // adrenergic hypoglycemia response

    if (totalBbCcb > 1.2) {
        targetDeltaHr -= (totalBbCcb - 1.2) * 16.0;
    }
    if (catechoLoad > 1.2) {
        targetDeltaHr += Math.min(72, (catechoLoad - 1.2) * 14.0) * bbBlunt;
    }
    if (lidoCe > 0.01) {
        var lidoCap = Math.min(2.0, lidoCe);
        if (SimState.hemo.baseHr > 85) targetDeltaHr -= lidoCap * Math.min(12, (SimState.hemo.baseHr - 85) * 0.35);
        if (SimState.gas.mac + hypnoticMic > 0.4) targetMic += Math.min(0.18, lidoCap * 0.12);
        if (effLidoToxCe > 2.4) targetDeltaHr -= Math.min(60, (effLidoToxCe - 2.4) * 18.0);
    }
    if (diphCe > 0.2) targetMic += Math.min(0.18, diphCe * 0.10);
    targetNmb += Math.min(0.45, magCe * 0.22) + Math.min(0.35, danCe * 0.18);

    if (nalCe > 0.3 && opioidMic > 0.05) {
        var revSurge = Math.min(1.0, opioidMic * 2.0);
        targetDeltaHr += Math.min(22, nalCe * 12) * revSurge;
    }
    var unopposedMusc = Math.max(0, revNmbCe - antiMuscCe);
    if (unopposedMusc > 0.05) {
        targetDeltaHr -= Math.min(55, unopposedMusc * 24);
    }
    if (nxLevel >= 16 && nxDens > 0.25) {
        targetDeltaHr -= Math.min(34, (nxLevel - 15) * 6.5 * nxDens) * Math.max(0.25, 1.0 - 0.65 * antiMuscCe);
    }
    if (nx.epiTestSurgeSec > 0) {
        targetDeltaHr += 28 * Math.min(1.0, nx.epiTestSurgeSec / 16.0) * bbBlunt;
    }

    // Baroreceptor HR response (brisk tachycardia in children/adults, vagal bradycardia on hypertension)
    var maxBaroTachy = (ageCat === "pediatric") ? 78 : ((ageCat === "neonatal") ? 55 : 52);
    var baroHr = (sympComp > 0)
        ? Math.min(maxBaroTachy, sympComp * maxBaroTachy * 0.85)
        : Math.max(-42 * Math.max(0.2, 1.0 - 0.6 * antiMuscCe), sympComp * 42);

    // Hypoxic / Ischemic / Neuroglycopenic Bradycardic Collapse
    var terminalBrady = 0;
    if (ageCat !== "adult") {
        if (spo2Now < 80) terminalBrady += (80 - spo2Now) * 2.6;
        if (hemo.ischemiaLoad > 1.0) terminalBrady += (hemo.ischemiaLoad - 1.0) * 42;
    } else {
        if (spo2Now < 68) terminalBrady += (68 - spo2Now) * 2.1;
        if (hemo.ischemiaLoad > 1.6) terminalBrady += (hemo.ischemiaLoad - 1.6) * 35;
    }
    if (gluNow < 28) terminalBrady += (28 - gluNow) * 2.8;
    if (acidPh < 7.05) terminalBrady += (7.05 - acidPh) * 95;
    if (tempNow < 33.5) terminalBrady += (33.5 - tempNow) * 14;

    targetDeltaHr = Math.max(-140, Math.min(targetDeltaHr + baroHr - terminalBrady, 130));
    SimState.hemo.deltaHr += DtAlpha(dt, 3.6) * (targetDeltaHr - SimState.hemo.deltaHr);

    targetMic = Math.max(0, Math.min(targetMic, 8));
    SimState.drugs.mic += DtAlpha(dt, 6.15) * (targetMic - SimState.drugs.mic);
    SimState.drugs.doa = SimState.gas.mac + SimState.drugs.mic;

    targetNmb = Math.max(0, Math.min(targetNmb, 5));
    SimState.drugs.nmb += DtAlpha(dt, 5.04) * (targetNmb - SimState.drugs.nmb);

    // 10. Ectopy + Dynamic Arrhythmia Engine
    var potVal = (typeof SimState.abg.potassium === "number" && SimState.abg.potassium > 0) ? SimState.abg.potassium : 4.2;
    var unopposedK = Math.max(0, potVal - 5.5 - PrpCalciumLoad * 1.2);
    var stMax = Math.max(Math.abs(SimState.case.currentState.stSegII || 0), Math.abs(SimState.case.currentState.stSegV5 || 0));

    var targetEctopy = 0;
    if (spo2Now > 0 && spo2Now < 86) targetEctopy += (86 - spo2Now) * 0.028;
    if (unopposedK > 0) targetEctopy += unopposedK * 0.25;
    if (stMax > 0.8) targetEctopy += (stMax - 0.8) * 0.28;
    if (catechoLoad > 1.1) targetEctopy += (catechoLoad - 1.1) * 0.28;
    if (effLidoToxCe > 2.4) targetEctopy += (effLidoToxCe - 2.4) * 0.32;
    if (PrpLaryngospasm > 0.5) targetEctopy += (PrpLaryngospasm - 0.5) * 0.65;
    if (gluNow < 38) targetEctopy += (38 - gluNow) * 0.03;
    targetEctopy = Math.max(0, Math.min(0.95, targetEctopy));
    PddEctopyRisk += DtAlpha(dt, 4.48) * (targetEctopy - PddEctopyRisk);

    var adeCe = GetDrugCe(CachedDrugIdx.Adenosine);
    ProcessDynamicArrhythmia(dt, lbm, catechoLoad, unopposedK, stMax, betaBlockLoad, ccbLoad, acidPh, tempNow, effLidoToxCe, gluNow, adeCe, antiMuscCe, awakeStim, spo2Now);

    // 11. Physiological Variability
    SimState.hemo.physPhase += dt;
    var noiseDecay = Math.pow(0.7, dt);
    SimState.hemo.hrNoise = noiseDecay * SimState.hemo.hrNoise + (Math.random() - 0.5) * 1.4 * Math.sqrt(dt);
    SimState.hemo.bpNoise = noiseDecay * SimState.hemo.bpNoise + (Math.random() - 0.5) * 2.2 * Math.sqrt(dt);

    var hrVar = 0, bpVar = 0;
    if (!isStateArrest && SimState.hemo.baseHr >= 15) {
        var rsaAmp = Math.max(0.4, 1.5 - 0.4 * SimState.drugs.doa);
        hrVar = rsaAmp * Math.sin(SimState.hemo.physPhase * 1.25) + 1.0 * Math.sin(SimState.hemo.physPhase * 0.628) + 0.8 * Math.sin(SimState.hemo.physPhase * 0.105) + SimState.hemo.hrNoise;
        bpVar = 1.6 * Math.sin(SimState.hemo.physPhase * 0.628 + 0.8) + 1.2 * Math.sin(SimState.hemo.physPhase * 0.09) + SimState.hemo.bpNoise;
    }

    // 12. Effective HR + Adenosine Sinus Pause + SVT / AIVR Rate Coupling
    SimState.hemo.hr = Math.max(0, SimState.hemo.baseHr + SimState.hemo.deltaHr + SimState.hemo.volHr * volScale + hrVar);
    SimState.hemo.spRate = Math.max(0, SimState.hemo.baseSpRate + SimState.hemo.deltaHr + SimState.hemo.volHr * volScale + hrVar);
    if (SimState.case.currentState.rhythm === "SVT" && DynamicArrhythmia.svtRate > 0) {
        SimState.hemo.hr = DynamicArrhythmia.svtRate + (hrVar * 0.2);
        SimState.hemo.spRate = SimState.hemo.hr;
    } else if (SimState.case.currentState.rhythm === "AIVR" && DynamicArrhythmia.aivrRate > 0) {
        SimState.hemo.hr = DynamicArrhythmia.aivrRate + (hrVar * 0.35);
        SimState.hemo.spRate = SimState.hemo.hr;
    }

    if (adeCe >= 0.70) {
        SimState.hemo.hr = 0;
        SimState.hemo.spRate = 0;
        hemo.adenosinePauseSec += dt;
        DynamicArrhythmia.pauseActive = (hemo.adenosinePauseSec >= 1.0 && hemo.adenosinePauseSec < 4.5);
        DynamicArrhythmia.pauseSec = hemo.adenosinePauseSec;
    } else {
        hemo.adenosinePauseSec = 0;
        DynamicArrhythmia.pauseActive = false;
        DynamicArrhythmia.pauseSec = 0;
        if (adeCe > 0.15) {
            SimState.hemo.hr = Math.max(0, SimState.hemo.hr - adeCe * 28);
            SimState.hemo.spRate = Math.max(0, SimState.hemo.spRate - adeCe * 28);
        }
    }

    if (SimState.case.currentState.rhythm == "Vtach3") {
        SimState.hemo.hr = Math.max(155, SimState.hemo.hr);
        SimState.hemo.spRate = SimState.hemo.hr;
    } else if (SimState.case.currentState.rhythm == "Vfib2" || SimState.case.currentState.rhythm == "Asystole1") {
        SimState.hemo.hr = 0;
        SimState.hemo.spRate = 0;
    }

    // Severe refractory bradycardia (< 14 bpm when NOT transient adenosine pause) triggers Asystole arrest
    if (SimState.hemo.hr < 14 && SimState.case.currentState.rhythm !== "Vfib2" && SimState.case.currentState.rhythm !== "Asystole1") {
        if (adeCe < 0.70 || hemo.adenosinePauseSec >= 4.5) {
            SimState.hemo.hr = 0;
            SimState.hemo.spRate = 0;
            SimState.case.currentState.rhythm = "Asystole1";
            hemo.peaActive = false;
            hemo.pulselessVtach = false;
            hemo.arrestCause = (adeCe >= 0.70) ? "Adenosine AV Blockade"
                : (totalBbCcb > 1.8 ? "Beta-Blocker / CCB Asystole"
                : (unopposedMusc > 0.5 ? "Cholinergic / Vagal Asystole"
                : (spo2Now < 75 ? "Hypoxic Bradycardic Arrest" : "Severe Bradycardic Asystole")));
            RecordComplication("Asystole Arrest");
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Loss of cardiac activity detected.\n";
            }
        }
    }

    // Transient Adenosine AV blockade self-terminates once plasma adenosine washes out
    if (SimState.case.currentState.rhythm === "Asystole1" && hemo.arrestCause === "Adenosine AV Blockade" && adeCe < 0.45 && !hemo.dead) {
        SimState.case.currentState.rhythm = (DynamicArrhythmia && DynamicArrhythmia.origRhythm) ? DynamicArrhythmia.origRhythm : "Sinus1";
        hemo.arrestCause = "";
        hemo.arrestSec = 0;
        hemo.roscSec = 0;
        hemo.adenosinePauseSec = 0;
        DynamicArrhythmia.pauseActive = false;
        DynamicArrhythmia.pauseSec = 0;
        if (typeof SimState.ui.caseLogStr2 === "string") {
            SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Sinus rhythm resumed after adenosine washout.\n";
        }
    }

    // 13. Coupled CO, MAP, SBP/DBP, CVP, + PAP
    var hrMaxFill = (ageCat === "adult") ? 155 : 190;
    var fillPenalty = (SimState.hemo.hr > hrMaxFill) ? Math.max(0.45, 1.0 - (SimState.hemo.hr - hrMaxFill) * 0.006) : 1.0;
    var afterloadPenalty = (hemo.svrFactor > 1.8) ? Math.max(0.45, 1.0 - (hemo.svrFactor - 1.8) * 0.22) : 1.0;
    var svRatio = hemo.preloadFactor * hemo.inotropyFactor * fillPenalty * afterloadPenalty;
    var hrRatio = (SimState.hemo.baseHr > 10) ? (SimState.hemo.hr / SimState.hemo.baseHr) : 0;
    var effCoRatio = svRatio * Math.pow(Math.max(0.05, hrRatio), 0.75);

    if (SimState.case.currentState.rhythm == "Vtach3") {
        effCoRatio *= 0.36;
    } else if (SimState.case.currentState.rhythm == "SVT") {
        effCoRatio *= (SimState.hemo.hr > 205 ? 0.58 : 0.70);
    } else if (SimState.case.currentState.rhythm == "AIVR") {
        effCoRatio *= 0.80;
    }

    SimState.hemo.cvp  = Math.max(0, SimState.hemo.baseCvp + SimState.hemo.volCvp * volScale);
    SimState.hemo.papS = Math.max(4, SimState.hemo.basePapS + SimState.hemo.volCvp * volScale);
    SimState.hemo.papD = Math.max(2, SimState.hemo.basePapD + SimState.hemo.volCvp * volScale);
    SimState.hemo.papM = Math.max(3, SimState.hemo.basePapM + SimState.hemo.volCvp * volScale);
    SimState.hemo.papW = Math.max(1, SimState.hemo.basePapW + SimState.hemo.volCvp * volScale);

    if (peepLoad > 0) SimState.hemo.cvp += peepLoad * 0.35;
    if (PrpPneumothorax) { SimState.hemo.cvp += 10; SimState.hemo.papS += 8; SimState.hemo.papD += 6; SimState.hemo.papM += 7; }
    SimState.hemo.cvp = Math.max(0, SimState.hemo.cvp - Math.min(4.5, ntgCe * 2.0 + furCe * 1.5));
    var afterloadCongest = (hemo.svrFactor > 2.0) ? Math.min(14, (hemo.svrFactor - 2.0) * 9.0) : 0;
    var papDelta = Math.min(12, proCe * 6.5) + afterloadCongest - Math.min(6, ntgCe * 2.5 + milCe * 3.5);
    SimState.hemo.papS = Math.max(4, SimState.hemo.papS + papDelta);
    SimState.hemo.papD = Math.max(2, SimState.hemo.papD + papDelta * 0.65);
    SimState.hemo.papM = Math.max(3, SimState.hemo.papM + papDelta * 0.8);
    SimState.hemo.papW = Math.max(1, SimState.hemo.papW + afterloadCongest * 0.7);
    if (SimState.ui.positionStr == "trend") { SimState.hemo.cvp += 2; SimState.hemo.papS += 3; SimState.hemo.papD += 2; SimState.hemo.papM += 2; SimState.hemo.papW += 2; }
    if (SimState.ui.positionStr == "lithotomy") { SimState.hemo.cvp += 1; SimState.hemo.papS += 1; SimState.hemo.papD += 1; SimState.hemo.papM += 1; SimState.hemo.papW += 1; }
    if (SimState.ui.positionStr == "prone") { SimState.hemo.cvp += 2; SimState.hemo.papS += 2; SimState.hemo.papD += 1; SimState.hemo.papM += 2; SimState.hemo.papW += 1; }
    if (SimState.ui.positionStr == "reverseTrend" || SimState.ui.positionStr == "sitting" || SimState.ui.positionStr == "beachChair") {
        SimState.hemo.cvp = Math.max(0, SimState.hemo.cvp - 2);
        SimState.hemo.papS = Math.max(4, SimState.hemo.papS - 3); SimState.hemo.papD = Math.max(2, SimState.hemo.papD - 2); SimState.hemo.papM = Math.max(3, SimState.hemo.papM - 2); SimState.hemo.papW = Math.max(1, SimState.hemo.papW - 2);
    }

    // Compute un-clamped perfusing pressure before PEA check
    var calcCo = Math.max(0.05, SimState.hemo.baseCo * effCoRatio);
    var baseCvpRef = Math.min(SimState.hemo.baseAbpM * 0.3, SimState.hemo.baseCvp || 6);
    var perfDrive = Math.max(0, (SimState.hemo.baseAbpM - baseCvpRef)) * effCoRatio * hemo.svrFactor;
    var calcMap = Math.max(4, SimState.hemo.cvp * 0.6 + perfDrive + bpVar * 0.5);
    var basePulseP = Math.max(18, SimState.hemo.baseAbpS - SimState.hemo.baseAbpD);
    var calcPulseP = Math.max(0, basePulseP * svRatio * (0.75 + 0.25 * Math.min(2.2, hemo.svrFactor)));
    var calcSbp = Math.max(5, calcMap + 0.67 * calcPulseP);
    var calcDbp = Math.max(3, calcMap - 0.33 * calcPulseP);
    if (SimState.case.currentState.rhythm == "Vtach3") {
        calcSbp *= 0.62; calcDbp *= 0.62; calcMap = (calcSbp + 2 * calcDbp) / 3;
    }

    if (SimState.case.currentState.rhythm == "SVT") {
        calcSbp *= 0.82; calcDbp *= 0.88; calcMap = (calcSbp + 2 * calcDbp) / 3;
    } else if (SimState.case.currentState.rhythm == "AIVR") {
        calcSbp *= 0.88; calcDbp *= 0.90; calcMap = (calcSbp + 2 * calcDbp) / 3;
    }

    // 14. PEA / Pulseless VTach Detection, Progression to Asystole, + ACLS/PALS ROSC Gate
    var isVtach = (SimState.case.currentState.rhythm == "Vtach3");
    var physArrestRhythm = (SimState.case.currentState.rhythm == "Asystole1" || SimState.case.currentState.rhythm == "Vfib2" || SimState.case.currentState.baseHr == 0 || SimState.hemo.hr < 11);
    var minPerfMap = (ageCat === "neonatal") ? 17 : ((ageCat === "pediatric") ? 19 : 22);
    var isPulselessVt = Boolean(isVtach && (calcMap < minPerfMap || effCoRatio < 0.18 || calcPulseP < 4.5));
    hemo.pulselessVtach = isPulselessVt;
    if (physArrestRhythm || isVtach) {
        hemo.peaActive = false;
    }
    var peaCollapse = (!physArrestRhythm && !isVtach && (calcMap < minPerfMap || effCoRatio < 0.18 || calcPulseP < 4.5));

    if (peaCollapse && !hemo.peaActive && adeCe < 0.70) {
        hemo.peaActive = true;
        hemo.roscSec = 0;
        hemo.arrestCause = PrpPneumothorax ? "Tension Pneumothorax PEA"
            : (volRatio < -0.7 ? "Hemorrhagic / Hypovolemic PEA"
            : (ntgCe > 1.2 || nicCe > 1.2 || milCe > 1.2 ? "Vasodilator / Preload Collapse (PEA)"
            : (propCe > 2.2 || SimState.gas.mac > 2.4 ? "Anesthetic Overdose PEA"
            : (spo2Now < 72 ? "Hypoxic PEA Arrest"
            : (gluNow < 30 ? "Hypoglycemic PEA Arrest" : "Profound Shock PEA Arrest")))));
        RecordComplication("PEA Cardiac Arrest");
        if (typeof SimState.ui.caseLogStr2 === "string") {
            SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  CODE BLUE: Loss of pulsatile circulation.\n";
        }
    }

    var inArrest = (physArrestRhythm || hemo.peaActive || isPulselessVt);
    // Transient Adenosine AV pause (< 4.5s) classifies as PAUSE before escalating to ASY
    var isTransientAdenosine = (adeCe >= 0.70 && hemo.adenosinePauseSec < 4.5 && !hemo.peaActive && !isPulselessVt && SimState.case.currentState.rhythm !== "Vfib2" && SimState.case.currentState.rhythm !== "Asystole1");
    if (isTransientAdenosine) inArrest = false;

    if (inArrest) {
        hemo.arrestSec += dt;
        // Unresuscitated PEA or prolonged Fine VFib degenerates into Asystole
        if (hemo.peaActive && !SimState.hemo.doingCprFlag && (hemo.arrestSec > 75 || hemo.organDebt > 55)) {
            hemo.peaActive = false;
            SimState.case.currentState.rhythm = "Asystole1";
            RecordComplication("Asystole Arrest");
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Arrest rhythm deterioration detected.\n";
            }
        } else if (SimState.case.currentState.rhythm === "Vfib2" && !SimState.hemo.doingCprFlag && (hemo.arrestSec > 95 || hemo.organDebt > 78)) {
            hemo.peaActive = false;
            hemo.pulselessVtach = false;
            SimState.case.currentState.rhythm = "Asystole1";
            DynamicArrhythmia.active = false;
            RecordComplication("Asystole Arrest");
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Arrest rhythm deterioration detected.\n";
            }
        }

        // Check ACLS/PALS ROSC eligibility for dynamically triggered PEA or Asystole
        // (Scripted C58_vfib / C59_asystole also manage their own onTick; DynamicArrhythmia handles VFib/VTach shocks)
        var hasResusEffort = (SimState.hemo.doingCprFlag || epiCe >= 0.25 || vasoCe >= 0.25);
        var perfRestored = (calcMap >= minPerfMap + 8 && effCoRatio >= 0.24 && calcPulseP >= 6.5);
        var metabolicSafe = spo2Now >= 65 && acidPh >= 6.90 && tempNow >= 30.5 && !PrpPneumothorax && gluNow >= 32 && unopposedK < 1.8 && effLidoToxCe < 2.8 && totalBbCcb < 2.2;

        if (hemo.peaActive && hasResusEffort && perfRestored && metabolicSafe) {
            hemo.roscSec += dt;
            if (hemo.roscSec >= 4) {
                var peaReperf = (hemo.arrestSec >= 10 || hemo.organDebt >= 12);
                hemo.peaActive = false;
                hemo.arrestSec = 0;
                hemo.roscSec = 0;
                hemo.postRoscGraceSec = 90;
                DynamicArrhythmia.triggerScore = 0;
                DynamicArrhythmia.shockCooldown = 14;
                if (peaReperf) {
                    DynamicArrhythmia.aivrActive = true;
                    DynamicArrhythmia.aivrSec = 14 + Math.round(Math.random() * 6);
                    DynamicArrhythmia.aivrRate = 72 + Math.round(Math.random() * 18);
                    DynamicArrhythmia.origRhythm = SimState.case.currentState.rhythm || "Sinus1";
                    SimState.case.currentState.rhythm = "AIVR";
                }
                if (typeof SimState.ui.caseLogStr2 === "string") {
                    SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Return of spontaneous circulation.\n";
                }
                if (typeof RecordEvent === "function") RecordEvent("ROSC", "milestone");
            }
        } else if (SimState.case.currentState.rhythm === "Asystole1" && !DynamicArrhythmia.active && !isTransientAdenosine) {
            var c59Active = (SimState.case.currentCase && SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.activeById && SimState.case.currentCase.ctx.activeById["C59_asystole"] && SimState.case.currentCase.ctx.activeById["C59_asystole"].status === "active");
            var asyReserveOk = (hemo.preloadFactor >= 0.25 && hemo.svrFactor >= 0.25 && hemo.inotropyFactor >= 0.25);
            if (!c59Active && hasResusEffort && (epiCe >= 0.30 || antiMuscCe >= 0.35 || PrpCalciumLoad >= 0.30) && metabolicSafe && asyReserveOk) {
                hemo.roscSec += dt;
                if (hemo.roscSec >= 5) {
                    var asyReperf = (hemo.arrestSec >= 10 || hemo.organDebt >= 12);
                    hemo.arrestSec = 0;
                    hemo.roscSec = 0;
                    hemo.postRoscGraceSec = 90;
                    DynamicArrhythmia.triggerScore = 0;
                    DynamicArrhythmia.shockCooldown = 14;
                    if (asyReperf) {
                        DynamicArrhythmia.aivrActive = true;
                        DynamicArrhythmia.aivrSec = 16 + Math.round(Math.random() * 6);
                        DynamicArrhythmia.aivrRate = 70 + Math.round(Math.random() * 18);
                        DynamicArrhythmia.origRhythm = "Sinus1";
                        SimState.case.currentState.rhythm = "AIVR";
                    } else {
                        SimState.case.currentState.rhythm = "Sinus1";
                    }
                    if (typeof SimState.ui.caseLogStr2 === "string") {
                        SimState.ui.caseLogStr2 += MakeTimeStrSafe() + "  Return of spontaneous circulation.\n";
                    }
                    if (typeof RecordEvent === "function") RecordEvent("ROSC", "milestone");
                }
            } else {
                hemo.roscSec = 0;
            }
        } else {
            hemo.roscSec = 0;
        }
    } else {
        hemo.arrestSec = 0;
        hemo.roscSec = 0;
    }

    var arrestOrNoPulse = (SimState.case.currentState.rhythm == "Asystole1" || SimState.case.currentState.rhythm == "Vfib2" || SimState.hemo.hr < 11 || hemo.peaActive || hemo.pulselessVtach);
    if (arrestOrNoPulse) {
        if (SimState.hemo.doingCprFlag) {
            var cprPressor = Math.min(18, epiCe * 0.45 + vasoCe * 3.0 + norCe * 0.6 + phenCe * 0.3);
            var cprS = ((ageCat === "neonatal") ? 46 : ((ageCat === "pediatric") ? 52 : 58)) + cprPressor * 1.1;
            var cprD = ((ageCat === "neonatal") ? 18 : ((ageCat === "pediatric") ? 20 : 24)) + cprPressor * 0.75;
            SimState.hemo.abpS = Math.round(cprS);
            SimState.hemo.abpD = Math.round(cprD);
            SimState.hemo.abpM = Math.round((cprS + 2 * cprD) / 3);
            SimState.hemo.co = Math.max(0.25, SimState.hemo.baseCo * (0.36 + cprPressor * 0.008));
        } else {
            SimState.hemo.abpS = Math.round(Math.min(18, Math.max(8, SimState.hemo.cvp + 6)));
            SimState.hemo.abpD = Math.round(Math.min(16, Math.max(8, SimState.hemo.cvp + 5)));
            SimState.hemo.abpM = Math.round((SimState.hemo.abpS + 2 * SimState.hemo.abpD) / 3);
            SimState.hemo.co = 0;
        }
    } else {
        SimState.hemo.abpS = calcSbp;
        SimState.hemo.abpD = calcDbp;
        SimState.hemo.abpM = Math.round((calcSbp + 2 * calcDbp) / 3);
        SimState.hemo.co = calcCo;
        SimState.hemo.deltaBp = SimState.hemo.abpM - SimState.hemo.baseAbpM;
    }

    // 15. Coronary Perfusion Pressure + Dynamic Myocardial Ischemia (ST Shifts)
    hemo.coronaryPerf = SimState.hemo.abpD - SimState.hemo.cvp;
    var cppCrit = (ageCat === "neonatal") ? 22 : ((ageCat === "pediatric") ? 26 : 38);
    var cppDeficit = (hemo.coronaryPerf < cppCrit) ? ((cppCrit - hemo.coronaryPerf) / cppCrit) : 0;
    var ratePressure = SimState.hemo.hr * SimState.hemo.abpS;
    var demandOverload = (ratePressure > (ageCat === "adult" ? 22000 : 21000)) ? Math.min(1.2, (ratePressure - 21000) / 10000) : 0;
    var hypoxIsch = (spo2Now < 84) ? ((84 - spo2Now) / 28) : 0;
    var targetIsch = Math.min(3.0, cppDeficit * 2.5 + demandOverload + hypoxIsch);
    hemo.ischemiaLoad += DtAlpha(dt, 7.5) * (targetIsch - hemo.ischemiaLoad);

    if (hemo.baseStII === undefined || SimState.case.currentState.stSegII !== hemo.lastWrittenStII) {
        hemo.baseStII = SimState.case.currentState.stSegII || 0;
    }
    if (hemo.baseStV5 === undefined || SimState.case.currentState.stSegV5 !== hemo.lastWrittenStV5) {
        hemo.baseStV5 = SimState.case.currentState.stSegV5 || 0;
    }
    var targetDynStII = (hemo.ischemiaLoad > 0.25) ? -Math.min(2.2, (hemo.ischemiaLoad - 0.25) * 0.85) : 0;
    var targetDynStV5 = (hemo.ischemiaLoad > 0.25) ? -Math.min(3.5, (hemo.ischemiaLoad - 0.25) * 1.35) : 0;
    hemo.dynStII += DtAlpha(dt, 6.0) * (targetDynStII - hemo.dynStII);
    hemo.dynStV5 += DtAlpha(dt, 6.0) * (targetDynStV5 - hemo.dynStV5);
    var stTime = (typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec)) ? SimState.case.timeInSec : 0;
    var stWanderII = 0.08 * Math.sin(stTime * 0.17) + 0.03 * Math.sin(stTime * 0.43 + 1.1);
    var stWanderV5 = 0.08 * Math.sin(stTime * 0.13 + 2.3) + 0.03 * Math.sin(stTime * 0.37 + 0.5);
    SimState.case.currentState.stSegII = +(hemo.baseStII + hemo.dynStII + stWanderII).toFixed(2);
    SimState.case.currentState.stSegV5 = +(hemo.baseStV5 + hemo.dynStV5 + stWanderV5).toFixed(2);
    hemo.lastWrittenStII = SimState.case.currentState.stSegII;
    hemo.lastWrittenStV5 = SimState.case.currentState.stSegV5;

    // 16. Dynamic SpO2 Perfusion Signal (spSignal 0..3)
    var pulseP = Math.max(0, SimState.hemo.abpS - SimState.hemo.abpD);
    var coRatioNow = SimState.hemo.co / Math.max(0.4, SimState.hemo.baseCo);
    var spAgeCat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory() : "adult";
    var spPat = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.patient) ? SimState.case.currentCase.patient : null;
    var refSbp = (spPat && isFinite(spPat.baseAbpS) && spPat.baseAbpS > 30)
        ? spPat.baseAbpS
        : (spAgeCat === "neonatal" ? 65 : (spAgeCat === "pediatric" ? 88 : 115));
    var refPulseP = (spPat && isFinite(spPat.baseAbpS) && isFinite(spPat.baseAbpD) && (spPat.baseAbpS - spPat.baseAbpD) > 10)
        ? (spPat.baseAbpS - spPat.baseAbpD)
        : (spAgeCat === "neonatal" ? 24 : (spAgeCat === "pediatric" ? 30 : 40));
    var sbpRatioNow = SimState.hemo.abpS / Math.max(40, refSbp);
    var ppRatioNow = pulseP / Math.max(15, refPulseP);
    if (arrestOrNoPulse && !SimState.hemo.doingCprFlag) {
        SimState.case.currentState.spSignal = 0;
    } else if (SimState.hemo.doingCprFlag && arrestOrNoPulse) {
        SimState.case.currentState.spSignal = 1;
    } else if (sbpRatioNow < 0.30 || ppRatioNow < 0.18 || coRatioNow < 0.24) {
        SimState.case.currentState.spSignal = 0;
    } else if (sbpRatioNow < 0.49 || ppRatioNow < 0.38 || coRatioNow < 0.48 || hemo.svrFactor > 2.35) {
        SimState.case.currentState.spSignal = 1;
    } else if (sbpRatioNow < 0.66 || coRatioNow < 0.72 || hemo.svrFactor > 1.75) {
        SimState.case.currentState.spSignal = 2;
    } else {
        SimState.case.currentState.spSignal = 3;
    }

    // 17. Weight-normalized Insulin, Dextrose50, Albuterol, Succinylcholine, Steroids
    var insCe = GetDrugCe(CachedDrugIdx.Insulin);
    var d50Ce = GetDrugCe(CachedDrugIdx.Dextrose50);
    var albCe = GetDrugCe(CachedDrugIdx.Albuterol);
    var dexCe = GetDrugCe(CachedDrugIdx.Dexamethasone);
    var succCe = GetDrugCe(CachedDrugIdx.Succinylcholine);

    var gluFactor = Math.max(0.25, SimState.abg.glucose / 200);
    SimState.abg.deltaGlucose -= (insCe * 0.65) * gluFactor * dt;
    SimState.abg.deltaGlucose += (d50Ce * 9.8 + dexCe * 0.08 + hydCe * 0.05) * dt;
    if (insCe < 0.002 && d50Ce < 0.002) {
        SimState.abg.deltaGlucose *= Math.pow(0.999, dt);
    }
    var nextGlu = Math.max(4, Math.min(1200, SimState.case.currentState.glucose + SimState.abg.deltaGlucose));
    SimState.abg.deltaGlucose = nextGlu - SimState.case.currentState.glucose;
    SimState.abg.glucose = nextGlu;

    var targetPotShift = -Math.min(1.8, insCe * 5.6 + albCe * 0.28)
        + Math.min(0.85, succCe * 0.55);
    var curDrugPot = (SimState && SimState.abg && isFinite(SimState.abg.deltaPotDrug)) ? SimState.abg.deltaPotDrug : 0;
    SimState.abg.deltaPotDrug = curDrugPot + DtAlpha(dt, 249.5) * (targetPotShift - curDrugPot);

    // 18. Fluids, Diuretics, EBL (TXA + Heparin/Protamine), Hct, Lactate, Temp
    for (var fIdx = 0; fIdx <= 1; fIdx++) {
        var ivLine = IvAdmin.Iv[fIdx];
        if (ivLine.fluidStr == IvFluidStr[1])      SimState.fluids.totalLr  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[2]) SimState.fluids.totalNs  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[3]) SimState.fluids.totalPl  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[4]) SimState.fluids.totalAlb += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[5]) SimState.fluids.totalPrbc += (ivLine.infusionRate / 3600) * dt;
        ivLine.bolusAmount = 0;
    }
    SimState.fluids.totalFluid = SimState.fluids.totalLr + SimState.fluids.totalNs + SimState.fluids.totalPl + SimState.fluids.totalAlb + SimState.fluids.totalPrbc;

    var manCe = GetDrugCe(CachedDrugIdx.Mannitol);
    var diureticBoost = 1.0 + Math.min(4.0, furCe * 10.5) + Math.min(3.0, manCe * 8.4);
    SimState.fluids.totalUo += ((SimState.case.currentState.rateUo * diureticBoost) / 60.0) * dt;

    var hepCe = GetDrugCe(CachedDrugIdx.Heparin);
    var unrevHep = Math.max(0, hepCe - proCe * 1.2);
    var txaCe = GetDrugCe(CachedDrugIdx.TranexamicAcid);
    var eblScale = (txaCe > 0.25 ? Math.max(0.50, 1.0 - Math.min(0.50, txaCe * 0.45)) : 1.0)
        * (1.0 + Math.min(0.75, unrevHep * 0.45));
    if (SimState.case.surgeonModeStr == "operating" || (SimState.case && SimState.case.surgicalPhase === "operating")) {
        SimState.fluids.totalEbl += ((SimState.case.currentState.rateEbl * eblScale) / 60.0) * dt;
    }

    var rawAgeCat = (SimState.case.currentCase && SimState.case.currentCase.patientCategory) ? String(SimState.case.currentCase.patientCategory).toLowerCase() : "";
    var bvPerKg = (rawAgeCat === "neonatal" || lbm < 12) ? 88
        : ((rawAgeCat === "pediatric" || lbm < 40) ? 78
            : (rawAgeCat === "elderly" ? 62 : 70));
    var estBloodVol = bvPerKg * lbm;
    var rbcVol = estBloodVol * (SimState.case.currentState.hct / 100.0) - SimState.fluids.totalEbl * (SimState.case.currentState.hct / 100.0) + SimState.fluids.totalPrbc * 0.60;
    var plasmaVol = estBloodVol * (1.0 - SimState.case.currentState.hct / 100.0) + 0.25 * (SimState.fluids.totalLr + SimState.fluids.totalNs + SimState.fluids.totalPl) + SimState.fluids.totalAlb + SimState.fluids.totalPrbc * 0.40 - SimState.fluids.totalEbl * (1.0 - SimState.case.currentState.hct / 100.0);
    var minBvFloor = Math.max(50, estBloodVol * 0.25);
    SimState.abg.hct = Math.max(8, Math.min(65, 100.0 * rbcVol / Math.max(minBvFloor, rbcVol + plasmaVol)));

    var minNormalCo = (rawAgeCat === "neonatal" || lbm < 12) ? 0.25
        : ((rawAgeCat === "pediatric" || lbm < 40) ? 0.5 : 0.8);
    var normalCo = Math.max(minNormalCo, SimState.hemo.baseCo || SimState.case.currentState.cardiacOutput || 5.0);
    var coDeficit = Math.max(0, (0.65 * normalCo - SimState.hemo.co) / (0.65 * normalCo));
    var mapDeficit = Math.max(0, (55 - SimState.hemo.abpM) / 35);
    var hypoxDeficit = (typeof SimState.gas.spo2 === "number" && SimState.gas.spo2 > 0 && SimState.gas.spo2 < 85) ? ((85 - SimState.gas.spo2) / 30) : 0;

    var lactProd = 0;
    if (arrestOrNoPulse) {
        lactProd = SimState.hemo.doingCprFlag ? 0.015 : 0.032;
    } else {
        lactProd = Math.min(0.028, 0.018 * Math.max(coDeficit, mapDeficit) + 0.012 * hypoxDeficit);
    }

    if (lactProd > 0.0005) {
        PrpLactate = Math.min(24.0, PrpLactate + lactProd * dt);
    } else {
        PrpLactate += DtAlpha(dt, 900) * (1.0 - PrpLactate);
    }

    var mhActive = SimState.case.currentState.hiCo2ProdFlag && (danCe < 0.35);
    var tempRate = 0;
    if (SimState.drugs.doa > 0.5) tempRate -= 0.00025;
    if (mhActive) tempRate += 0.0014;
    if (SimState.ui.doingWarmBlanketFlag) tempRate += 0.00045;
    if (SimState.ui.doingWarmIvFlag && (SimState.fluids.totalFluid > 0)) tempRate += 0.00025;
    if (SimState.ui.doingIcePackFlag) tempRate -= 0.00055;
    if (SimState.ui.doingIcedIvFlag) tempRate -= 0.00045;
    if (SimState.ui.doingIcedLavageFlag) tempRate -= 0.0013;
    SimState.hemo.deltaTemp = Math.max(-6.0, Math.min(5.5, SimState.hemo.deltaTemp + tempRate * dt));
    SimState.hemo.temperature = Math.max(30.0, Math.min(42.5, SimState.case.currentState.temperature + SimState.hemo.deltaTemp));

    SimState.gas.transientEtco2 *= Math.pow(0.97, dt);

    // 19. Universal Organ-Viability Debt + Permanent Death Check
    var pedDebtMult = (ageCat === "neonatal") ? 1.25 : ((ageCat === "pediatric") ? 1.15 : 1.0);
    var debtRate = 0;
    var activeCause = hemo.arrestCause || "";

    if (arrestOrNoPulse && !isTransientAdenosine) {
        debtRate = (SimState.hemo.doingCprFlag ? 0.17 : 0.56) * pedDebtMult;
        if (spo2Now < 70 && !SimState.hemo.doingCprFlag) debtRate += 0.18;
        if (!activeCause) {
            activeCause = (SimState.case.currentState.rhythm === "Vfib2") ? "Refractory Ventricular Fibrillation"
                : (SimState.case.currentState.rhythm === "Asystole1" ? "Asystole Cardiac Arrest"
                : (hemo.pulselessVtach ? "Pulseless Ventricular Tachycardia" : "Pulseless Electrical Activity"));
        }
    } else {
        if (spo2Now < 65) {
            debtRate += (65 - spo2Now) * 0.032 * pedDebtMult;
            if (!activeCause) activeCause = "Prolonged Lethal Hypoxemia (SpO2 < 65%)";
        }
        if (SimState.hemo.abpM < 35) {
            debtRate += (35 - SimState.hemo.abpM) * 0.025 * pedDebtMult;
            if (!activeCause) activeCause = "Prolonged Refractory Shock (MAP < 35 mmHg)";
        }
        if (SimState.abg.glucose < 25) {
            debtRate += (25 - SimState.abg.glucose) * 0.022;
            if (!activeCause) activeCause = "Severe Neuroglycopenic Hypoglycemia";
        }
    }

    if (debtRate > 0) {
        hemo.organDebt = Math.min(100, hemo.organDebt + debtRate * dt);
    } else if (!arrestOrNoPulse && SimState.hemo.abpM >= 48 && spo2Now >= 88 && SimState.abg.glucose >= 45) {
        hemo.organDebt = Math.max(0, hemo.organDebt - 0.12 * dt);
    }

    if (hemo.organDebt >= 100 && SimState.case.currentState.finalState === 0) {
        TriggerPermanentDeath(activeCause || "Irreversible hypoxic-ischemic cardiac arrest");
    }

    StepPhysiologyNeuro(dt, false);
    SampleDrugPkRing();
}

/**
 * Records normalized plasma (pkC1) and effect-site (pkCe) concentrations for key IV agents.
 * Uses preallocated Float32Array(60) buffers inside SimState.drugs.pkRing with zero allocations.
 */
function SampleDrugPkRing() {
    if (!SimState || !SimState.drugs || !SimState.drugs.pkRing) return;
    var dr = SimState.drugs;
    var nowSec = Math.floor(typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec) ? SimState.case.timeInSec : 0);
    if (nowSec === dr.pkLastSampleSec) return;
    dr.pkLastSampleSec = nowSec;
    var idx = dr.pkRingIdx % 60;
    var keys = ["Propofol", "Sufentanil", "Fentanyl", "Remifentanil", "Rocuronium", "Epinephrine", "Phenylephrine", "Norepinephrine"];
    for (var i = 0; i < keys.length; i++) {
        var name = keys[i];
        var slot = dr.pkRing[name];
        if (!slot || !slot.cp || !slot.ce) continue;
        var dIdx = CachedDrugIdx ? CachedDrugIdx[name] : -1;
        var d = (dIdx > 0 && DrugInfo && DrugInfo.Drugs) ? DrugInfo.Drugs[dIdx] : null;
        var cpVal = (d && isFinite(d.pkC1)) ? d.pkC1 : 0;
        var ceVal = (d && isFinite(d.pkCe)) ? d.pkCe : 0;
        slot.cp[idx] = cpVal;
        slot.ce[idx] = ceVal;
    }
    dr.pkRingIdx = (idx + 1) % 60;
    if (dr.pkRingCount < 60) dr.pkRingCount += 1;
}

function StepPhysiologyNeuro(dt, hemoDead) {
    if (!SimState || !SimState.neuro || !SimState.case.currentState) return;
    var neuro = SimState.neuro;
    var hemo = SimState.hemo || {};
    var spo2Now = (typeof SimState.gas.spo2 === "number" && isFinite(SimState.gas.spo2)) ? SimState.gas.spo2 : 98;
    var tempNow = (typeof SimState.hemo.temperature === "number" && isFinite(SimState.hemo.temperature)) ? SimState.hemo.temperature : 36.9;
    var gluNow = (typeof SimState.abg.glucose === "number" && isFinite(SimState.abg.glucose)) ? SimState.abg.glucose : 100;
    var mapNow = (typeof SimState.hemo.abpM === "number" && isFinite(SimState.hemo.abpM)) ? SimState.hemo.abpM : 80;
    var isArrest = Boolean(hemoDead || hemo.peaActive || hemo.pulselessVtach || SimState.case.currentState.rhythm === "Asystole1" || SimState.case.currentState.rhythm === "Vfib2" || SimState.hemo.hr < 11);

    // Volatile MAC sparing for N2O (N2O deepens clinical anesthesia more than it drops frontal EEG index)
    var gs = (typeof GasState !== "undefined" && GasState) ? GasState : {};
    var n2oAlv = gs.alvN2O || 0;
    var n2oVrg = (gs.vrg && gs.vrg.N2O) ? gs.vrg.N2O : 0;
    var brainN2OMac = (0.4 * n2oAlv + 0.6 * n2oVrg) / 105.0;
    var volMac = Math.max(0, (typeof SimState.gas.mac === "number" && isFinite(SimState.gas.mac)) ? SimState.gas.mac : 0);
    var volatileEegMac = Math.max(0, volMac - brainN2OMac * 0.72);

    var propCe = GetDrugCe(CachedDrugIdx.Propofol);
    var etomCe = GetDrugCe(CachedDrugIdx.Etomidate);
    var midCe  = GetDrugCe(CachedDrugIdx.Midazolam);
    var dexCe  = GetDrugCe(CachedDrugIdx.Dexmedetomidine);
    var ketCe  = GetDrugCe(CachedDrugIdx.Ketamine);
    var lidoCe = GetDrugCe(CachedDrugIdx.Lidocaine);
    var diphCe = GetDrugCe(CachedDrugIdx.Diphenhydramine);
    var opiCe  = GetUnifiedOpioidLoad(GetDrugCe(CachedDrugIdx.Naloxone)).eff;

    // True cortical hypnotic load (excludes Ketamine paradoxical beta drive & most N2O)
    var hypLoad = volatileEegMac * 0.95 + propCe * 0.78 + etomCe * 0.80 + midCe * 0.36 + dexCe * 0.28 + Math.min(0.18, diphCe * 0.10);
    if (lidoCe > 0.01 && hypLoad > 0.25) {
        hypLoad += Math.min(0.18, Math.min(2.0, lidoCe) * 0.12);
    }
    if (hypLoad > 0.15 && opiCe > 0.1) {
        hypLoad += Math.min(0.24, opiCe * 0.10);
    }

    var baseCort = 96.0;
    if (hypLoad > 0.01) {
        var hPow = Math.pow(hypLoad, 1.45);
        baseCort = 96.0 - 88.0 * (hPow / (hPow + Math.pow(0.85, 1.45)));
    }
    var nxNeuro = (SimState && SimState.neuraxial) ? SimState.neuraxial : {};
    if (nxNeuro.highSpinalActive && (nxNeuro.blockLevel || 0) >= 19.5) {
        baseCort -= Math.min(72.0, ((nxNeuro.blockLevel || 0) - 19.0) * 28.0 * (nxNeuro.blockDensity || 0));
    }

    // Cerebral perfusion / hypoxemia / hypothermia / hypoglycemia slowing
    if (tempNow < 35.0) {
        baseCort -= Math.min(20.0, (35.0 - tempNow) * 4.5);
    }
    if (spo2Now < 80) {
        baseCort -= Math.min(26.0, (80 - spo2Now) * 0.85);
    }
    if (mapNow < 48 && !isArrest) {
        baseCort -= Math.min(24.0, (48 - mapNow) * 0.85);
    }
    if (gluNow < 38) {
        baseCort -= Math.min(24.0, (38 - gluNow) * 0.9);
    }
    if (isArrest) {
        baseCort = SimState.hemo.doingCprFlag ? Math.min(baseCort, 22.0) : Math.max(0, 6.0 - Math.min(6.0, (hemo.arrestSec || 0) * 0.25));
    }
    baseCort = Math.max(0, Math.min(98, baseCort));

    // Real-world EEG confounders ("not foolproof IRL"):
    // 1. Ketamine paradoxical fast-wave activation raises processed index
    var ketOffset = (!isArrest && ketCe > 0.05) ? Math.min(28.0, ketCe * 15.5) : 0;

    // 2. Frontalis EMG contamination when NMB is incomplete + nociception/light plane
    var emgTarget = 0;
    if (!isArrest && SimState.drugs.nmb < 0.48 && baseCort > 20) {
        var nmbProtection = Math.max(0, 1.0 - SimState.drugs.nmb / 0.48);
        var awakeOrNocicept = (SimState.case.surgeonModeStr === "operating" ? 0.55 : 0.12) +
                              (PrpLaryngospasm > 0.15 ? 0.45 : 0) +
                              ((SimState.airway && SimState.airway.awakeStimSec > 0) ? 0.50 : 0);
        if (baseCort > 70) awakeOrNocicept = Math.max(awakeOrNocicept, 0.35);
        var analgesicBlunt = Math.max(0.25, 1.0 - Math.min(0.65, opiCe * 0.22));
        emgTarget = Math.max(0, Math.min(1.0, nmbProtection * awakeOrNocicept * analgesicBlunt));
    }
    neuro.emgArtifact += DtAlpha(dt, 2.5) * (emgTarget - neuro.emgArtifact);
    var emgOffset = neuro.emgArtifact * 14.0;

    // 3. Electrocautery artifact contamination
    var cauteryOn = Boolean(DynamicArrhythmia && DynamicArrhythmia.artfActive && DynamicArrhythmia.artfReason === "Electrocautery");
    neuro.cauteryArtifact = cauteryOn;
    var cauteryOffset = cauteryOn ? 11.0 : 0;

    // 4. Burst Suppression Ratio (0-100%)
    var srTarget = 0;
    if (hemoDead) {
        srTarget = 100;
    } else if (isArrest) {
        srTarget = SimState.hemo.doingCprFlag ? 52 : Math.min(100, 45 + (hemo.arrestSec || 0) * 2.2);
    } else {
        if (hypLoad > 1.55) srTarget += Math.min(82, (hypLoad - 1.55) * 44);
        if (tempNow < 33.8) srTarget += Math.min(40, (33.8 - tempNow) * 14);
        if (mapNow < 40)    srTarget += Math.min(45, (40 - mapNow) * 1.8);
        if (spo2Now < 70)   srTarget += Math.min(45, (70 - spo2Now) * 1.4);
    }
    srTarget = Math.max(0, Math.min(100, srTarget));
    neuro.burstSuppressionPct += DtAlpha(dt, isArrest ? 3.5 : 8.5) * (srTarget - neuro.burstSuppressionPct);

    // Suppression lowers true processed index toward 0-20
    var srIdxCap = Math.max(0, 98 - neuro.burstSuppressionPct * 0.94);
    var rawIdx = Math.min(srIdxCap, baseCort + ketOffset + emgOffset + cauteryOffset + (neuro.subjectDrift || 0));
    if (hemoDead) rawIdx = 0;
    rawIdx = Math.max(0, Math.min(99, rawIdx));
    neuro.rawTargetIndex = rawIdx;
    neuro.ketamineOffset = ketOffset;
    neuro.n2oOpioidSparing = Math.max(0, brainN2OMac * 0.72 + Math.min(0.25, opiCe * 0.08));

    // Real-world ~12-second signal processing lag behind rapid changes
    neuro.eegIndex += DtAlpha(dt, hemoDead ? 3.0 : 11.5) * (rawIdx - neuro.eegIndex);
    neuro.eegIndex = Math.max(0, Math.min(99, neuro.eegIndex));

    if (neuro.burstSuppressionPct >= 92 || neuro.eegIndex <= 4) {
        neuro.spectralState = "flatline";
    } else if (neuro.burstSuppressionPct >= 10) {
        neuro.spectralState = "suppression";
    } else if (neuro.eegIndex < 35) {
        neuro.spectralState = "deep";
    } else if (neuro.eegIndex < 62) {
        neuro.spectralState = "surgical";
    } else if (neuro.eegIndex < 82) {
        neuro.spectralState = "sedated";
    } else {
        neuro.spectralState = "awake";
    }
}


// 5. RESPIRATORY MECHANICS, GAS EXCHANGE + ABG


function SeveringhausSpO2(pao2, ph, tempC) {
    if (pao2 <= 0) return 0;
    var p50 = 26.8 * Math.pow(10, 0.40 * (7.40 - ph) + 0.024 * (tempC - 37.0));
    var p = Math.max(0.1, pao2 * (26.8 / p50));
    var p3 = p * p * p;
    return 100.0 / (1.0 + 23400.0 / (p3 + 150.0 * p));
}

function InvertSeveringhausPo2(targetSat, ph, tempC) {
    if (targetSat <= 5) return 10;
    if (targetSat >= 99.5) return 200;
    var lo = 5.0, hi = 180.0;
    for (var it = 0; it < 14; it++) {
        var mid = 0.5 * (lo + hi);
        if (SeveringhausSpO2(mid, ph, tempC) < targetSat) lo = mid;
        else hi = mid;
    }
    return 0.5 * (lo + hi);
}

/**
 * Advances respiratory mechanics, circle-system gas exchange, and ABG/EtCO2 state.
 * @param {number} dt Elapsed simulation time step in seconds.
 */
function StepPhysiologyResp(dt) {
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1.0;
    EnsurePhysState();
    EnsureDrugIndexCache();

    var lbm = Math.max(1, SimState.case.currentCase.leanBodyMass || 70);
    var gasSpeed = (SimState.case.currentCase && SimState.case.currentCase.gasTimeScale != null) ? SimState.case.currentCase.gasTimeScale : GasTimeScale;
    var airwayReact = Math.max(0.2, Number(SimState.case.currentCase.airwayReactivity) || 1.0);
    var vo2Factor = Math.max(0.25, Number(SimState.case.currentCase.vo2Factor) || 1.0);
    var macFactor = Number(SimState.case.currentCase.macFactor);
    if (!isFinite(macFactor) || macFactor <= 0) macFactor = 1.0;
    if (macFactor === 1.0 && typeof SimState.case.currentCase.patientAge === "number" && SimState.case.currentCase.patientAge > 0) {
        macFactor = Math.pow(10, -0.00269 * (SimState.case.currentCase.patientAge - 40));
    }

    // 1. Airway patency & tube status (cricothyroidotomy is subglottic + bypasses cords)
    if (SimState.monitor.connectedFlag == false) { SimState.vent.breathModeStr = "spontaneous"; }
    if (SimState.vent.breathModeStr == "ventilator" && SimState.airway.airwayStr != "lma" && SimState.airway.airwayStr != "tube") {
        SimState.vent.breathModeStr = "spontaneous";
    }
    var isCrico = (SimState.airway.airwayStr == "crico");
    if (SimState.airway.airwayStr == "none" || SimState.airway.airwayStr == "mask" || SimState.airway.airwayStr == "lma" || isCrico) {
        SimState.airway.tubeStatusStr = "noTube";
    } else if (SimState.airway.depthTubeCurrent < SimState.case.currentCase.depthCords) {
        SimState.airway.tubeStatusStr = "tubeAboveCords";
    } else if ((SimState.airway.tubeStatusStr == "tubeInEsophagus" || SimState.airway.tubeStatusStr == "tubeAboveCords") && SimState.airway.depthTubeCurrent >= SimState.case.currentCase.depthCords) {
        SimState.airway.tubeStatusStr = "tubeInEsophagus";
    } else if ((SimState.airway.tubeStatusStr == "tubeInTrachea" || SimState.airway.tubeStatusStr == "tubeInRightMainstem") && SimState.airway.depthTubeCurrent > SimState.case.currentCase.depthCarina) {
        SimState.airway.tubeStatusStr = "tubeInRightMainstem";
    } else {
        SimState.airway.tubeStatusStr = "tubeInTrachea";
    }

    var fSpontRr = 1;
    var fSpontTv = 1;
    if (SimState.drugs.nmb > 0.8) {
        fSpontRr = 0; fSpontTv = 0;
    } else if (SimState.drugs.nmb > 0.5) {
        fSpontRr = 1.3; fSpontTv = 0.6;
    }

    var ketMic = GetDrugCe(CachedDrugIdx.Ketamine);
    var dexMic = GetDrugCe(CachedDrugIdx.Dexmedetomidine);
    var volMac = Math.max(0, isFinite(SimState.gas.mac) ? SimState.gas.mac : 0);
    var nalCe = GetDrugCe(CachedDrugIdx.Naloxone);
    var opiEff = GetUnifiedOpioidLoad(nalCe).eff;
    var nxResp = (SimState && SimState.neuraxial) ? SimState.neuraxial : {};
    var nxRespLvl = isFinite(nxResp.blockLevel) ? nxResp.blockLevel : 0;
    var nxRespDens = isFinite(nxResp.blockDensity) ? nxResp.blockDensity : 0;
    var nxRespDep = 0;
    if (nxRespLvl >= 19.5 && nxRespDens > 0.3) {
        nxRespDep = Math.min(1.0, ((nxRespLvl - 19.0) * 0.55) * nxRespDens);
    } else if (nxRespLvl >= 16 && nxRespDens > 0.4) {
        nxRespDep = Math.min(0.24, (nxRespLvl - 15) * 0.06 * nxRespDens);
    }
    var ivMicBase = Math.max(0, isFinite(SimState.drugs.mic) ? SimState.drugs.mic : 0);
    var nonOpiIvDep = Math.max(0, ivMicBase - 0.6 * ketMic - 0.55 * dexMic - 0.45 * opiEff);
    var ageCatResp = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory() : "adult";
    var ageRespSens = (ageCatResp === "neonatal") ? 1.15 : ((ageCatResp === "elderly") ? 1.12 : ((ageCatResp === "pediatric") ? 1.04 : 1.0));
    var co2Now = (isFinite(SimState.abg.artPco2) && SimState.abg.artPco2 > 0) ? SimState.abg.artPco2 : 40;
    var co2DriveBoost = Math.max(0, (co2Now - 42.0) * 0.025);
    var volRespDep = volMac * 0.52;
    var opiRespDep = opiEff * 0.72 * ageRespSens;
    var ivHypDep = nonOpiIvDep * 0.92 * ageRespSens;
    var synDep = (opiEff > 0.05 && (volMac > 0.1 || nonOpiIvDep > 0.1))
        ? Math.min(0.65, 0.55 * Math.sqrt(opiEff * (volMac * 0.8 + nonOpiIvDep)))
        : 0;
    var respDepress = Math.max(0, volRespDep + opiRespDep + ivHypDep + synDep + nxRespDep);
    var effRespDep = Math.max(0, respDepress - co2DriveBoost);
    var driveScale = (effRespDep >= 0.92 || !isFinite(effRespDep)) ? 0 : Math.min(1.0, Math.max(0, 1.0 - Math.max(0, effRespDep - 0.20) / 0.72));
    var opiRrBrake = Math.max(0.35, 1.0 - Math.min(0.65, opiEff * 0.45));
    var volTachy = (volMac > 0.15 && opiEff < 0.2) ? (Math.min(0.16, (volMac - 0.15) * 0.18) * (1.0 - Math.min(1.0, opiEff * 5.0))) : 0;
    if (effRespDep >= 0.92 || nxRespDep >= 0.85 || !isFinite(effRespDep)) {
        fSpontRr = 0; fSpontTv = 0;
    } else {
        var rrDrive = 0.20 + 0.80 * driveScale;
        var tvDrive = 0.22 + 0.78 * driveScale;
        fSpontRr *= Math.max(0.15, Math.min(1.18, (rrDrive + volTachy * driveScale) * opiRrBrake));
        fSpontTv *= Math.max(0.20, Math.min(1.0, tvDrive * (1.0 - Math.min(0.18, volMac * 0.12))));
        if (effRespDep < 0.25 && co2Now < 39) {
            var hypocapBrake = Math.sqrt(Math.max(0.75, co2Now / 39.0));
            fSpontRr *= hypocapBrake;
            fSpontTv *= hypocapBrake;
        }
    }

    var centerDrive = (effRespDep >= 0.92) ? 0 : Math.min(1.0, (0.92 - effRespDep) / 0.62);
    var nmbDrive = (SimState.drugs.nmb >= 0.72) ? 0 : Math.min(1.0, (0.72 - SimState.drugs.nmb) / 0.57);
    var hemoDeadOrPea = Boolean(SimState && SimState.hemo && (SimState.hemo.peaActive || SimState.hemo.pulselessVtach || SimState.hemo.dead));
    var arrestNow = (SimState.case.currentState.rhythm == "Asystole1" || SimState.case.currentState.rhythm == "Vfib2" || SimState.hemo.hr < 11 || hemoDeadOrPea);
    if (arrestNow) {
        fSpontRr = 0;
        fSpontTv = 0;
    }
    PrpSpontEffort = arrestNow ? 0 : (centerDrive * nmbDrive);

    var fSetTv = 1;
    if (SimState.case.currentState.airwayStr == "obstructed" && !isCrico && SimState.airway.tubeStatusStr != "tubeInTrachea" && SimState.airway.tubeStatusStr != "tubeInRightMainstem") {
        fSetTv = 0.3;
    }

    var bronchoLvl = Math.min(1.0,
        GetDrugCe(CachedDrugIdx.Albuterol) / 0.85 +
        GetDrugCe(CachedDrugIdx.Epinephrine) * 0.42 +
        GetDrugInfRate(CachedDrugIdx.Epinephrine) / 0.05 +
        ketMic * 0.25 +
        GetDrugCe(CachedDrugIdx.Magnesium) * 0.22
    );

    var anaphExtraPip = 0;
    if (SimState.case && SimState.case.exposedAllergens && SimState.case.exposedAllergens.length > 0 && SimState.case.currentCase.autoAnaphylaxis !== false) {
        var epiTreat = Math.min(1.0, GetDrugCe(CachedDrugIdx.Epinephrine) * 0.8 + GetDrugInfRate(CachedDrugIdx.Epinephrine) / 0.05);
        anaphExtraPip = Math.max(0, 1.0 - epiTreat) * 14;
    }

    var effectiveContPip = SimState.case.currentState.contPip + anaphExtraPip;
    if (bronchoLvl > 0.05 && (SimState.case.currentState.airwayStr == "restricted" || effectiveContPip > 30)) {
        effectiveContPip = effectiveContPip - bronchoLvl * Math.max(0, effectiveContPip - 26) * 0.65;
        if (SimState.case.currentState.airwayStr == "obstructed") {
            fSetTv = Math.min(0.8, fSetTv + bronchoLvl * 0.35);
        }
    }

    var lidoCe = GetDrugCe(CachedDrugIdx.Lidocaine);
    var lidoC1 = (CachedDrugIdx.Lidocaine > 0 && DrugInfo.Drugs[CachedDrugIdx.Lidocaine])
        ? (DrugInfo.Drugs[CachedDrugIdx.Lidocaine].pkC1 || 0)
        : 0;
    var lidoAirwayReady = (lidoCe >= 0.35 || lidoC1 >= 0.60);

    if (SimState.airway.prevAirwayStr === undefined) {
        SimState.airway.prevAirwayStr = SimState.airway.airwayStr;
    }
    if (!arrestNow && SimState.airway.airwayStr === "tube" && SimState.airway.prevAirwayStr !== "tube") {
        if (SimState.drugs.doa < 0.50 && SimState.drugs.nmb < 0.50 && !lidoAirwayReady) {
            SimState.airway.airwayStr = "none";
            SimState.airway.tubeStatusStr = "noTube";
            SimState.airway.depthTubeCurrent = 0;
            PrpLaryngospasm = 1.0;
            SimState.airway.awakeStimSec = 18;
            RecordComplication("Laryngospasm");
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += "CRISIS: Unmedicated awake intubation triggered severe laryngospasm!\n";
            }
        }
    } else if (!arrestNow && SimState.airway.airwayStr === "lma" && SimState.airway.prevAirwayStr !== "lma") {
        if (SimState.drugs.doa < 0.60 && SimState.drugs.nmb < 0.50 && !lidoAirwayReady) {
            SimState.airway.airwayStr = "none";
            SimState.airway.tubeStatusStr = "noTube";
            PrpLaryngospasm = 0.95;
            SimState.airway.awakeStimSec = 14;
            RecordComplication("Laryngospasm");
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += "CRISIS: Unmedicated awake LMA triggered laryngospasm!\n";
            }
        }
    }
    SimState.airway.prevAirwayStr = SimState.airway.airwayStr;

    // Emergence gagging if an oral airway is left in as anesthesia wears off
    if (!arrestNow && SimState.airway.insertedOralFlag && SimState.airway.airwayStr !== "tube" && SimState.airway.airwayStr !== "lma" && !isCrico && SimState.drugs.doa < 0.38 && SimState.drugs.nmb < 0.5 && !lidoAirwayReady) {
        SimState.airway.insertedOralFlag = false;
        PrpLaryngospasm = Math.max(PrpLaryngospasm, Math.min(1.0, 0.75 * Math.min(1.35, airwayReact)));
        RecordComplication("Laryngospasm");
        if (typeof SimState.ui.caseLogStr2 === "string") {
            SimState.ui.caseLogStr2 += "Patient gagged on oral airway as anesthesia lightened - airway expelled / laryngospasm!\n";
        }
    }

    if (PrpLaryngospasm > 0) {
        var lidoCalm = Math.min(0.08, lidoCe * 0.06);
        var baseSpasmDecay = ((SimState.drugs.nmb > 0.65 || SimState.drugs.doa > 1.1) ? 0.18 : 0.0175) + lidoCalm;
        PrpLaryngospasm = Math.max(0, PrpLaryngospasm - (baseSpasmDecay / airwayReact) * dt);
    }
    if (PrpRegurgCooldown > 0) {
        PrpRegurgCooldown = Math.max(0, PrpRegurgCooldown - dt);
    }

    // Soft-tissue upper airway obstruction + procedural adjunct ladder (Head Tilt -> Nasal -> Oral)
    var upperPatency = 1.0;
    if (SimState.airway.airwayStr === "none" || SimState.airway.airwayStr === "mask") {
        var softObstruct = (SimState.drugs.doa > 0.35) ? Math.min(0.65, (SimState.drugs.doa - 0.35) * 0.75) : 0;
        if (SimState.airway.insertedOralFlag) softObstruct = 0;
        else if (SimState.airway.insertedNasalFlag) softObstruct *= 0.15;
        else if (SimState.airway.adjustedHeadFlag) softObstruct *= 0.45;
        upperPatency = 1.0 - softObstruct;
    }
    var subglotticSecured = (SimState.airway.tubeStatusStr === "tubeInTrachea" || SimState.airway.tubeStatusStr === "tubeInRightMainstem" || isCrico);
    var spasmPatency = subglotticSecured ? 1.0 : (PrpLaryngospasm >= 0.85 ? 0.0 : Math.max(0.05, 1.0 - PrpLaryngospasm * 1.1));
    var airwayPatency = upperPatency * spasmPatency;

    var sputumLvl = Math.max(0, SimState.case.currentState.sputumAmount || 0);
    var rmFactor = (SimState.airway.tubeStatusStr == "tubeInRightMainstem") ? 1.5 : 1.0;
    var pneumoExtra = PrpPneumothorax ? 18 : 0;
    var rawPipAt10 = rmFactor * effectiveContPip + pneumoExtra + sputumLvl * 5.5 + PrpLaryngospasm * 20 * Math.min(1.5, airwayReact);
    var ieFactor = (UserVentIe === "1:3") ? 0.92 : (UserVentIe === "1:1.5" ? 1.06 : (UserVentIe === "1:1" ? 1.12 : 1.0));

    if (SimState.vent.breathModeStr === "spontaneous") {
        SimState.vent.peep = UserSpontCpap;
    } else if (SimState.vent.breathModeStr === "bagControl") {
        SimState.vent.peep = (UserBagApl >= 40) ? Math.round((UserBagApl - 30) * 0.2) : 0;
    } else {
        SimState.vent.peep = UserVentPeep;
    }

    var upperSupraglotticObstruct = (!subglotticSecured && SimState.case.currentState.airwayStr == "obstructed");

    if (UserVentPausedSec > 0) {
        UserVentPausedSec = Math.max(0, UserVentPausedSec - dt);
        SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0;
        SimState.resp.monPip = SimState.vent.peep; SimState.resp.monPeep = SimState.vent.peep;
    } else {
        var lmaSealLimit = SimState.case.currentCase.lmaSealPressure || 24;

        switch (SimState.vent.breathModeStr) {
            case "spontaneous":
                if (SimState.monitor.connectedFlag && SimState.airway.tubeStatusStr == "noTube") {
                    SimState.resp.alvRr = SimState.case.currentState.spontRr * fSpontRr;
                    SimState.resp.alvTv = SimState.case.currentState.spontTv * fSpontTv * airwayPatency;
                    if (upperSupraglotticObstruct) { SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm); }
                    SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                    SimState.resp.monPip = SimState.vent.peep + 2; SimState.resp.monPeep = SimState.vent.peep;
                } else if (SimState.monitor.connectedFlag && SimState.airway.tubeStatusStr == "tubeAboveCords") {
                    SimState.resp.alvRr = SimState.case.currentState.spontRr * fSpontRr;
                    SimState.resp.alvTv = SimState.case.currentState.spontTv * fSpontTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                    }
                    SimState.resp.monRr = 0; SimState.resp.monTv = 0; SimState.resp.monPip = 0; SimState.resp.monPeep = 0;
                } else if (SimState.monitor.connectedFlag && SimState.airway.tubeStatusStr == "tubeInEsophagus") {
                    SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0;
                    SimState.resp.monPip = SimState.vent.peep; SimState.resp.monPeep = SimState.vent.peep;
                } else if (SimState.monitor.connectedFlag && (SimState.airway.tubeStatusStr == "tubeInRightMainstem" || SimState.airway.tubeStatusStr == "tubeInTrachea")) {
                    SimState.resp.alvRr = SimState.case.currentState.spontRr * fSpontRr; SimState.resp.alvTv = SimState.case.currentState.spontTv * fSpontTv;
                    SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                    SimState.resp.monPip = SimState.vent.peep + 2; SimState.resp.monPeep = SimState.vent.peep;
                } else {
                    if (SimState.airway.tubeStatusStr == "tubeInEsophagus") {
                        SimState.resp.alvRr = 0; SimState.resp.alvTv = 0;
                    } else {
                        SimState.resp.alvRr = SimState.case.currentState.spontRr * fSpontRr;
                        SimState.resp.alvTv = SimState.case.currentState.spontTv * fSpontTv * airwayPatency;
                        if (upperSupraglotticObstruct) {
                            SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                        }
                    }
                    SimState.resp.monRr = 0; SimState.resp.monTv = 0; SimState.resp.monPip = 0; SimState.resp.monPeep = 0;
                }
                break;

            case "bagControl":
                if (SimState.airway.tubeStatusStr == "tubeAboveCords") {
                    SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0; SimState.resp.monPip = 0; SimState.resp.monPeep = 0;
                } else if (SimState.airway.tubeStatusStr == "tubeInEsophagus") {
                    var esophBagPip = Math.min(UserBagApl, 1.5 * effectiveContPip * SimState.vent.bagTv / (10.0 * lbm) + SimState.vent.peep);
                    SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = SimState.vent.bagRr; SimState.resp.monTv = SimState.vent.bagTv;
                    SimState.resp.monPip = esophBagPip; SimState.resp.monPeep = SimState.vent.peep;
                } else {
                    var uncappedBagPip = rawPipAt10 * (SimState.vent.bagTv / (10.0 * lbm)) + SimState.vent.peep + (1.0 - airwayPatency) * 8;
                    var bagTvScale = (UserBagApl <= SimState.vent.peep)
                        ? 0
                        : ((uncappedBagPip > UserBagApl)
                            ? (Math.max(2, UserBagApl - SimState.vent.peep) / Math.max(2, uncappedBagPip - SimState.vent.peep))
                            : 1.0);
                    SimState.resp.alvRr = SimState.vent.bagRr;
                    SimState.resp.alvTv = SimState.vent.bagTv * fSetTv * bagTvScale * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                    }
                    SimState.resp.monPip = Math.min(UserBagApl, uncappedBagPip);
                    SimState.resp.monPeep = SimState.vent.peep;
                    if (SimState.airway.airwayStr === "lma" && SimState.resp.monPip > lmaSealLimit) {
                        var lmaBagLeak = Math.max(0.25, lmaSealLimit / SimState.resp.monPip);
                        SimState.resp.alvTv *= lmaBagLeak;
                        SimState.resp.monPip = lmaSealLimit + (SimState.resp.monPip - lmaSealLimit) * 0.25;
                    }
                    SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                }
                break;

            case "ventilator":
                if (SimState.airway.tubeStatusStr == "tubeAboveCords") {
                    SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0; SimState.resp.monPip = 0; SimState.resp.monPeep = 0;
                } else if (SimState.airway.tubeStatusStr == "tubeInEsophagus") {
                    SimState.resp.alvRr = 0; SimState.resp.alvTv = 0;
                    SimState.resp.monRr = (UserVentSubMode === "PSV") ? (UserApneaBackup ? 10 : 0) : SimState.vent.ventRr;
                    SimState.resp.monTv = (UserVentSubMode === "VC-CMV") ? SimState.vent.ventTv : (6 * lbm);
                    SimState.resp.monPip = (UserVentSubMode === "VC-CMV")
                        ? (1.5 * effectiveContPip * SimState.vent.ventTv / (10.0 * lbm) + SimState.vent.peep)
                        : (SimState.vent.peep + (UserVentSubMode === "PC-CMV" ? UserVentPinsp : UserVentPs));
                    SimState.resp.monPeep = SimState.vent.peep;
                } else if (UserVentSubMode === "PC-CMV") {
                    var pcTv = (UserVentPinsp / Math.max(10, rawPipAt10)) * (10.0 * lbm) * ieFactor;
                    SimState.resp.alvRr = SimState.vent.ventRr;
                    SimState.resp.alvTv = pcTv * fSetTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                    }
                    SimState.resp.monPip = SimState.vent.peep + UserVentPinsp;
                    SimState.resp.monPeep = SimState.vent.peep;
                    if (SimState.airway.airwayStr === "lma" && SimState.resp.monPip > lmaSealLimit) {
                        SimState.resp.alvTv *= Math.max(0.25, lmaSealLimit / SimState.resp.monPip);
                        SimState.resp.monPip = lmaSealLimit + (SimState.resp.monPip - lmaSealLimit) * 0.25;
                    }
                    SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                } else if (UserVentSubMode === "PSV") {
                    if (PrpSpontEffort > 0.08) {
                        var effRr = Math.max(6, SimState.case.currentState.spontRr * (0.5 + 0.5 * PrpSpontEffort));
                        var baseSpont = SimState.case.currentState.spontTv * (0.4 + 0.6 * PrpSpontEffort);
                        var psBoost = (UserVentPs / Math.max(10, rawPipAt10)) * (7.5 * lbm);
                        var spontWeight = 1.0 - 0.45 * Math.min(1.0, UserVentPs / 10.0);
                        SimState.resp.alvRr = effRr;
                        SimState.resp.alvTv = Math.min(14 * lbm, (baseSpont * spontWeight + psBoost) * fSetTv * airwayPatency);
                        if (upperSupraglotticObstruct) {
                            SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                        }
                        SimState.resp.monPip = SimState.vent.peep + UserVentPs;
                        SimState.resp.monPeep = SimState.vent.peep;
                        if (SimState.airway.airwayStr === "lma" && SimState.resp.monPip > lmaSealLimit) {
                            SimState.resp.alvTv *= Math.max(0.25, lmaSealLimit / SimState.resp.monPip);
                            SimState.resp.monPip = lmaSealLimit + (SimState.resp.monPip - lmaSealLimit) * 0.25;
                        }
                        SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                    } else if (UserApneaBackup) {
                        var bkTv = (Math.max(12, UserVentPs) / Math.max(10, rawPipAt10)) * (9.0 * lbm);
                        SimState.resp.alvRr = 10;
                        SimState.resp.alvTv = bkTv * fSetTv * airwayPatency;
                        if (upperSupraglotticObstruct) {
                            SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                        }
                        SimState.resp.monPip = SimState.vent.peep + Math.max(12, UserVentPs);
                        SimState.resp.monPeep = SimState.vent.peep;
                        if (SimState.airway.airwayStr === "lma" && SimState.resp.monPip > lmaSealLimit) {
                            SimState.resp.alvTv *= Math.max(0.25, lmaSealLimit / SimState.resp.monPip);
                            SimState.resp.monPip = lmaSealLimit + (SimState.resp.monPip - lmaSealLimit) * 0.25;
                        }
                        SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                    } else {
                        SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0;
                        SimState.resp.monPip = SimState.vent.peep; SimState.resp.monPeep = SimState.vent.peep;
                    }
                } else {
                    SimState.resp.alvRr = SimState.vent.ventRr;
                    SimState.resp.alvTv = SimState.vent.ventTv * fSetTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        SimState.resp.alvTv = Math.min(SimState.resp.alvTv, 1.9 * lbm);
                    }
                    SimState.resp.monPip = rawPipAt10 * (SimState.vent.ventTv / (10.0 * lbm)) * ieFactor + SimState.vent.peep + (1.0 - airwayPatency) * 8;
                    SimState.resp.monPeep = SimState.vent.peep;
                    if (SimState.airway.airwayStr === "lma" && SimState.resp.monPip > lmaSealLimit) {
                        SimState.resp.alvTv *= Math.max(0.25, lmaSealLimit / SimState.resp.monPip);
                        SimState.resp.monPip = lmaSealLimit + (SimState.resp.monPip - lmaSealLimit) * 0.25;
                    }
                    SimState.resp.monRr = SimState.resp.alvRr; SimState.resp.monTv = SimState.resp.alvTv;
                }
                break;
        }
    }

    var faultDisc = HasCircuitFault("disconnect");
    var faultAbsorb = HasCircuitFault("exhaustedAbsorbent");
    var faultVapEmpty = HasCircuitFault("vaporizerEmpty");
    if (faultDisc && SimState.monitor.connectedFlag) {
        SimState.resp.alvRr = 0; SimState.resp.alvTv = 0; SimState.resp.monRr = 0; SimState.resp.monTv = 0;
        SimState.resp.monPip = 0; SimState.resp.monPeep = 0;
    }

    // Full-stomach passive regurgitation if positive-pressure mask ventilation exceeds 20 cmH2O without Cricoid Pressure
    var isFullStomach = Boolean(SimState.case.currentState.fullStomach || SimState.case.currentCase.fullStomach);
    if (isFullStomach && !SimState.airway.doingCricoidFlag && PrpRegurgCooldown <= 0 &&
        SimState.monitor.connectedFlag && !faultDisc && UserVentPausedSec <= 0 &&
        (SimState.airway.airwayStr === "none" || SimState.airway.airwayStr === "mask" || SimState.airway.airwayStr === "lma") &&
        SimState.vent.breathModeStr === "bagControl" && SimState.resp.monPip > 20 && SimState.resp.monRr > 0) {
        PrpRegurgCooldown = 45;
        PrpAspirated = true;
        RecordComplication("Aspiration");
        SimState.case.currentState.sputumAmount = 2;
        SimState.case.currentState.contPip = Math.max(SimState.case.currentState.contPip || 24, 36);
        SimState.case.currentState.sat20 = Math.min(SimState.case.currentState.sat20, 82);
        SimState.case.currentState.sat40 = Math.min(SimState.case.currentState.sat40, 88);
        SimState.case.currentState.sat100 = Math.min(SimState.case.currentState.sat100, 93);
        SimState.case.currentState.breathSoundsMsg = "Coarse rhonchi and crackles (aspiration!).";
        if (typeof SimState.ui.caseLogStr2 === "string") {
            SimState.ui.caseLogStr2 += "ASPIRATION ALERT: Gastric regurgitation during unguarded mask ventilation! Apply cricoid pressure, suction airway, and secure ETT.\n";
        }
    }

    var circuitToLungs = Boolean(
        SimState.monitor.connectedFlag &&
        !faultDisc &&
        SimState.airway.tubeStatusStr !== "tubeAboveCords" &&
        SimState.airway.tubeStatusStr !== "tubeInEsophagus"
    );
    var effPeep = circuitToLungs ? SimState.vent.peep : 0;
    SimState.resp.effectivePeep = effPeep;

    // Barotrauma / Volutrauma -> Tension Pneumothorax + Chest Tube Decompression
    if (PrpPneumothorax && SimState.airway.insertedChestTubeFlag) {
        PrpPneumothorax = false;
        PrpBaroStrain = 0;
        if (PrePneumoBreathMsg) { SimState.case.currentState.breathSoundsMsg = PrePneumoBreathMsg; }
        if (typeof SimState.ui.caseLogStr2 === "string") {
            SimState.ui.caseLogStr2 += "Chest tube decompressed tension pneumothorax - hemodynamics and oxygenation recovering.\n";
        }
    }

    if (circuitToLungs && SimState.vent.breathModeStr !== "spontaneous" && UserVentPausedSec <= 0 && !SimState.airway.insertedChestTubeFlag && SimState.resp.alvTv > 0) {
        var tvPerKg = SimState.resp.alvTv / lbm;
        var pipLimit = SimState.case.currentState.pipBaroLimit || SimState.case.currentCase.pipBaroLimit || 40;
        var peepLimit = SimState.case.currentState.peepBaroLimit || SimState.case.currentCase.peepBaroLimit || 12;
        var pipExcess = Math.max(0, SimState.resp.monPip - pipLimit);
        var volExcess = Math.max(0, tvPerKg - 12.5);
        var peepExcess = Math.max(0, effPeep - peepLimit);
        var strainRate = pipExcess * 0.004 + volExcess * 0.012 + peepExcess * 0.006;

        if (strainRate > 0) {
            PrpBaroStrain = Math.min(1.0, PrpBaroStrain + strainRate * dt);
        } else {
            PrpBaroStrain += DtAlpha(dt, 15.0) * (0 - PrpBaroStrain);
        }

        if (PrpBaroStrain >= 1.0 && !PrpPneumothorax) {
            PrpPneumothorax = true;
            RecordComplication("Tension Pneumothorax");
            PrePneumoBreathMsg = SimState.case.currentState.breathSoundsMsg || "";
            SimState.case.currentState.breathSoundsMsg = "Absent breath sounds on one side with hyperresonance (tension pneumothorax!).";
            if (typeof SimState.ui.caseLogStr2 === "string") {
                SimState.ui.caseLogStr2 += "BAROTRAUMA ALERT: High airway pressure/volume caused a Tension Pneumothorax! Lower TV/PEEP and insert a Chest Tube (Surgeon tab).\n";
            }
        }
    } else {
        PrpBaroStrain += DtAlpha(dt, 15.0) * (0 - PrpBaroStrain);
    }

    SimState.resp.mv += DtAlpha(dt, 19.5) * (SimState.resp.alvRr * SimState.resp.alvTv - SimState.resp.mv);

    // 2. Circle System + Eger Multi-Compartment Gas Model
    var gs = GasState;
    if (!gs || !gs.vrg) {
        gs = CreateDefaultGasModelState();
        GasState = gs;
    }

    var faultO2Low = HasCircuitFault("o2SupplyLow");
    var effO2Flow = faultO2Low ? 0 : SimState.vent.o2Flow;
    SimState.vent.totalFlow = effO2Flow + SimState.vent.airFlow + SimState.vent.n2oFlow;
    var fgf = SimState.vent.totalFlow;
    var fgO2  = (fgf > 0.05) ? (100 * (effO2Flow + 0.21 * SimState.vent.airFlow) / fgf) : 21.0;
    var fgN2O = (fgf > 0.05) ? (100 * SimState.vent.n2oFlow / fgf) : 0.0;

    var vapFlowWt = faultVapEmpty
        ? 0
        : Math.min(1.0, fgf / 0.35);
    var fgDes = (SimState.vent.vaporizerStr == "Desflurane")  ? SimState.vent.vaporizerAmount * vapFlowWt : 0;
    var fgIso = (SimState.vent.vaporizerStr == "Isoflurane")  ? SimState.vent.vaporizerAmount * vapFlowWt : 0;
    var fgSev = (SimState.vent.vaporizerStr == "Sevoflurane") ? SimState.vent.vaporizerAmount * vapFlowWt : 0;
    var fgEnf = (SimState.vent.vaporizerStr == "Enflurane")   ? SimState.vent.vaporizerAmount * vapFlowWt : 0;
    var fgHal = (SimState.vent.vaporizerStr == "Halothane")   ? SimState.vent.vaporizerAmount * vapFlowWt : 0;

    var vapCodeMap = { Desflurane: "DSF", Isoflurane: "ISF", Sevoflurane: "SEV", Enflurane: "ENF", Halothane: "HAL" };
    if (vapCodeMap[SimState.vent.vaporizerStr]) SimState.vent.vapStr = vapCodeMap[SimState.vent.vaporizerStr];

    var baseAnatDsp = (lbm < 45)
        ? (2.2 * lbm)
        : Math.max((SimState.case.currentCase.volAnDsp || 80), 1.8 * lbm);
    var maskDsp = (SimState.airway.airwayStr === "mask") ? Math.max(6, Math.min(30, 0.4 * lbm)) : 0;
    var deadSpace = baseAnatDsp + maskDsp;
    var vaLmin = (SimState.resp.alvTv > deadSpace && SimState.resp.alvRr > 0)
        ? Math.max(0, (SimState.resp.alvTv - deadSpace) * SimState.resp.alvRr / 1000.0)
        : 0;
    if (SimState.airway.tubeStatusStr == "tubeInRightMainstem") { vaLmin *= 0.85; }

    var vCirc = 5.5;
    var frc = Math.max(0.08, 0.036 * lbm);
    var hemoDead = Boolean(SimState && SimState.hemo && SimState.hemo.dead);
    var coArrestThresh = Math.min(0.3, 0.25 * Math.max(0.2, SimState.hemo.baseCo || 5.0));
    var isArrest = (SimState.case.currentState.rhythm == "Asystole1" || SimState.case.currentState.rhythm == "Vfib2" || SimState.hemo.hr < 11 || SimState.hemo.co < coArrestThresh || hemoDeadOrPea);
    var coLmin = hemoDead ? 0.01 : (isArrest ? (SimState.hemo.doingCprFlag ? Math.max(0.2, SimState.hemo.co) : 0.05) : Math.max(0.25, SimState.hemo.co));

    var danCe = GetDrugCe(CachedDrugIdx.Dantrolene);
    var metScale = (SimState.case.currentState.hiCo2ProdFlag && danCe < 0.35) ? 2.5 : 1.0;
    var pedMetBoost = (lbm < 45) ? Math.min(2.0, Math.pow(70 / Math.max(2.5, lbm), 0.25)) : 1.0;
    var vo2Lmin = (0.0035 * lbm) * metScale * pedMetBoost * vo2Factor;
    var vco2MlMin = (3.1 * lbm) * metScale * pedMetBoost * vo2Factor;

    var subSteps = 4;
    var h = (dt * gasSpeed) / subSteps;
    var agentKeys = ["Des", "Iso", "Sev", "Enf", "Hal", "N2O"];
    var fgMap = { Des: fgDes, Iso: fgIso, Sev: fgSev, Enf: fgEnf, Hal: fgHal, N2O: fgN2O };

    var n2oGradient = Math.max(0, (gs.circN2O - gs.alvN2O) / 100.0);
    var secondGasBoost = 1.0 + 0.18 * n2oGradient;

    for (var s = 0; s < subSteps; s++) {
        var isFlushing = (typeof SimState.vent.o2FlushSec === "number" && SimState.vent.o2FlushSec > 0);
        var flushSec = isFlushing ? (30.0 / 60.0) : 0;
        var effFgf = (UserVentPausedSec > 0) ? 0 : fgf;
        var rebreatheSec = (circuitToLungs && !(UserVentPausedSec > 0)) ? Math.max(0, (vaLmin - effFgf) / 60.0) : 0;
        var fgSec = effFgf / 60.0;

        var ambientLeakSec = (UserVentPausedSec <= 0 && effFgf < 0.25)
            ? ((SimState.airway.airwayStr === "mask" || SimState.airway.airwayStr === "none" ? 0.50 : 0.20) / 60.0)
            : 0;
        var dCircO2 = (fgSec * (fgO2 - gs.circO2) + flushSec * (100.0 - gs.circO2) + rebreatheSec * (gs.alvO2 - gs.circO2) + ambientLeakSec * (21.0 - gs.circO2)) / vCirc;
        gs.circO2 = Math.max(4.0, Math.min(100.0, gs.circO2 + dCircO2 * h));

        var inspO2 = circuitToLungs ? gs.circO2 : 21.0;
        var vaSec = vaLmin / 60.0;
        var effVaSec = Math.min(vaSec, (0.45 * frc) / Math.max(0.001, h));
        var apneicO2 = (circuitToLungs && !(UserVentPausedSec > 0) && vaSec == 0 && SimState.vent.o2Flow >= 4.0)
            ? (vo2Lmin / 60.0) * 0.45
            : 0;
        var o2ConsumePct = isArrest ? 0 : (((vo2Lmin / 60.0) - apneicO2) * 100.0 / frc);
        var dAlvO2 = (effVaSec * (inspO2 - gs.alvO2) / frc) - o2ConsumePct;
        gs.alvO2 = Math.max(4.0, Math.min(96.0, gs.alvO2 + dAlvO2 * h));

        for (var k = 0; k < agentKeys.length; k++) {
            var ag = agentKeys[k];
            var p = GasAgents[ag];
            var cKey = "circ" + ag;
            var aKey = "alv" + ag;

            var dCirc = (fgSec * (fgMap[ag] - gs[cKey]) + flushSec * (0 - gs[cKey]) + rebreatheSec * (gs[aKey] - gs[cKey]) + ambientLeakSec * (0 - gs[cKey])) / vCirc;
            gs[cKey] = Math.max(0, Math.min(100, gs[cKey] + dCirc * h));

            var inspAg = circuitToLungs ? gs[cKey] : 0;
            var alv = gs[aKey];
            var vrgVal = gs.vrg[ag];
            var muscVal = gs.musc[ag];
            var fatVal = gs.fat[ag];

            var ven = 0.70 * vrgVal + 0.20 * muscVal + 0.10 * fatVal;
            var uptakeCoeff = (coLmin / 60.0) * p.lambdaBG;
            var rawEffVa = vaSec * (ag === "N2O" ? 1.0 : secondGasBoost);
            var totalFrac = ((rawEffVa + uptakeCoeff) / frc) * h;
            var stepScale = (totalFrac > 0.45) ? (0.45 / totalFrac) : 1.0;
            var dAlv = ((rawEffVa * (inspAg - alv) - uptakeCoeff * (alv - ven)) / frc) * stepScale;
            gs[aKey] = Math.max(0, Math.min(100, alv + dAlv * h));

            var coRatio = coLmin / 5.0;
            gs.vrg[ag]  += (0.011 / p.lambdaBrB) * coRatio * (gs[aKey] - vrgVal) * h;
            gs.musc[ag] += 0.0012 * coRatio * (gs[aKey] - muscVal) * h;
            gs.fat[ag]  += 0.00004 * coRatio * (gs[aKey] - fatVal) * h;
        }
    }

    if (typeof SimState.vent.o2FlushSec === "number" && SimState.vent.o2FlushSec > 0) {
        SimState.vent.o2FlushSec = Math.max(0, SimState.vent.o2FlushSec - dt);
    }

    SimState.gas.alvO2  = gs.alvO2;
    SimState.gas.alvN2O = gs.alvN2O;
    SimState.gas.alvDes = gs.alvDes;
    SimState.gas.alvIso = gs.alvIso;
    SimState.gas.alvSev = gs.alvSev;
    SimState.gas.alvEnf = gs.alvEnf;
    SimState.gas.alvHal = gs.alvHal;

    var apneaLimitSec = (typeof GetAlarmLimits === "function")
        ? (GetAlarmLimits().apneaSec || 13)
        : ((SimState.case.currentCase.patientCategory === "pediatric" || SimState.case.currentCase.patientCategory === "neonatal" || lbm < 40) ? 6 : 13);

    var respState = SimState.resp;
    if (SimState.resp.monRr > 0 && SimState.resp.monTv > 0) {
        respState.pendingMonRr = SimState.resp.monRr;
        respState.pendingMonTv = SimState.resp.monTv;
        respState.pendingMonPip = SimState.resp.monPip;
        respState.pendingMonPeep = SimState.resp.monPeep;
    }

    var activeBreath = Boolean(circuitToLungs && SimState.resp.alvRr > 0 && SimState.resp.alvTv > 0 && SimState.resp.monRr > 0 && SimState.resp.monTv > 0 && UserVentPausedSec <= 0);
    respState.breathActive = activeBreath;

    var vrg = gs.vrg || {};
    var brainN2O = 0.4 * (gs.alvN2O || 0) + 0.6 * (vrg.N2O || 0);
    var brainDes = 0.4 * (gs.alvDes || 0) + 0.6 * (vrg.Des || 0);
    var brainIso = 0.4 * (gs.alvIso || 0) + 0.6 * (vrg.Iso || 0);
    var brainSev = 0.4 * (gs.alvSev || 0) + 0.6 * (vrg.Sev || 0);
    var brainEnf = 0.4 * (gs.alvEnf || 0) + 0.6 * (vrg.Enf || 0);
    var brainHal = 0.4 * (gs.alvHal || 0) + 0.6 * (vrg.Hal || 0);

    var rawMac = brainN2O / GasAgents.N2O.mac
               + brainDes / GasAgents.Des.mac
               + brainIso / GasAgents.Iso.mac
               + brainSev / GasAgents.Sev.mac
               + brainEnf / GasAgents.Enf.mac
               + brainHal / GasAgents.Hal.mac;
    respState.pendingMac = isFinite(rawMac) ? (rawMac / macFactor) : 0;

    if (SimState.monitor.connectedFlag && !faultDisc) {
        SimState.gas.fiO2  = gs.circO2;
        SimState.gas.fiN2O = gs.circN2O;
        SimState.gas.fiDes = gs.circDes;
        SimState.gas.fiIso = gs.circIso;
        SimState.gas.fiSev = gs.circSev;
        SimState.gas.fiEnf = gs.circEnf;
        SimState.gas.fiHal = gs.circHal;
        SimState.gas.fiAgt = SimState.gas.fiDes + SimState.gas.fiIso + SimState.gas.fiSev + SimState.gas.fiEnf + SimState.gas.fiHal;

        if (activeBreath) {
            respState.agmNoBreathSec = 0;
            respState.agmExpiredValid = Boolean(respState.agmHasValidBreath);

            respState.pendingFeO2 = SimState.gas.alvO2;
            respState.pendingFeAgt = SimState.gas.alvDes + SimState.gas.alvIso + SimState.gas.alvSev + SimState.gas.alvEnf + SimState.gas.alvHal;
            respState.pendingFeN2O = SimState.gas.alvN2O;
            respState.pendingFeDes = SimState.gas.alvDes;
            respState.pendingFeIso = SimState.gas.alvIso;
            respState.pendingFeSev = SimState.gas.alvSev;
            respState.pendingFeEnf = SimState.gas.alvEnf;
            respState.pendingFeHal = SimState.gas.alvHal;

            if (!respState.agmHasValidBreath) {
                SimState.gas.feO2 = respState.pendingFeO2;
                SimState.gas.feAgt = respState.pendingFeAgt;
                SimState.gas.feN2O = respState.pendingFeN2O;
                SimState.gas.feDes = respState.pendingFeDes;
                SimState.gas.feIso = respState.pendingFeIso;
                SimState.gas.feSev = respState.pendingFeSev;
                SimState.gas.feEnf = respState.pendingFeEnf;
                SimState.gas.feHal = respState.pendingFeHal;
                SimState.gas.mac = respState.pendingMac;
            }
        } else if (UserVentPausedSec > 0) {
            respState.agmNoBreathSec = 0;
            respState.agmExpiredValid = false;
            SimState.gas.feO2 = respState.agmHoldFeO2;
            SimState.gas.feAgt = respState.agmHoldFeAgt;
            SimState.gas.feN2O = respState.agmHoldFeN2O || 0;
            SimState.gas.feDes = respState.agmHoldFeDes || 0;
            SimState.gas.feIso = respState.agmHoldFeIso || 0;
            SimState.gas.feSev = respState.agmHoldFeSev || 0;
            SimState.gas.feEnf = respState.agmHoldFeEnf || 0;
            SimState.gas.feHal = respState.agmHoldFeHal || 0;
        } else {
            respState.agmNoBreathSec += dt;
            if (respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
                respState.agmExpiredValid = true;
                SimState.gas.feO2 = respState.agmHoldFeO2;
                SimState.gas.feAgt = respState.agmHoldFeAgt;
                SimState.gas.feN2O = respState.agmHoldFeN2O || 0;
                SimState.gas.feDes = respState.agmHoldFeDes || 0;
                SimState.gas.feIso = respState.agmHoldFeIso || 0;
                SimState.gas.feSev = respState.agmHoldFeSev || 0;
                SimState.gas.feEnf = respState.agmHoldFeEnf || 0;
                SimState.gas.feHal = respState.agmHoldFeHal || 0;
            } else {
                respState.agmExpiredValid = false;
                respState.agmHasValidBreath = false;
                respState.pendingMonRr = 0;
                respState.pendingMonTv = 0;
                respState.latchedMonRr = 0;
                respState.latchedMonTv = 0;
                respState.latchedMonPip = effPeep;
                respState.latchedMonPeep = effPeep;
                SimState.resp.monRr = 0;
                SimState.resp.monTv = 0;
                SimState.resp.monPip = effPeep;
                SimState.resp.monPeep = effPeep;
                SimState.gas.feO2 = respState.agmHoldFeO2;
                SimState.gas.feAgt = respState.agmHoldFeAgt;
                SimState.gas.feN2O = respState.agmHoldFeN2O || 0;
                SimState.gas.feDes = respState.agmHoldFeDes || 0;
                SimState.gas.feIso = respState.agmHoldFeIso || 0;
                SimState.gas.feSev = respState.agmHoldFeSev || 0;
                SimState.gas.feEnf = respState.agmHoldFeEnf || 0;
                SimState.gas.feHal = respState.agmHoldFeHal || 0;
                SimState.gas.mac = respState.pendingMac;
            }
        }
    } else {
        respState.agmHasValidBreath = false;
        respState.agmNoBreathSec = 0;
        respState.agmExpiredValid = false;
        respState.pendingFeO2 = 21;
        respState.pendingFeAgt = 0;
        respState.pendingFeN2O = 0;
        respState.pendingFeDes = 0;
        respState.pendingFeIso = 0;
        respState.pendingFeSev = 0;
        respState.pendingFeEnf = 0;
        respState.pendingFeHal = 0;
        respState.pendingEtCO2 = 0;
        SimState.gas.fiO2  = 21; SimState.gas.feO2  = 21;
        SimState.gas.fiN2O = 0;  SimState.gas.feN2O = 0;
        SimState.gas.fiDes = 0;  SimState.gas.fiIso = 0; SimState.gas.fiSev = 0; SimState.gas.fiEnf = 0; SimState.gas.fiHal = 0;
        SimState.gas.feDes = 0;  SimState.gas.feIso = 0; SimState.gas.feSev = 0; SimState.gas.feEnf = 0; SimState.gas.feHal = 0;
        SimState.gas.fiAgt = 0;  SimState.gas.feAgt = 0;
        SimState.gas.mac = respState.pendingMac;
    }

    // 3. CO2 Mass Balance + ABG
    var minVaLmin = Math.max(0.08, 0.015 * lbm);
    if (vaLmin >= minVaLmin && !isArrest) {
        var targetPco2 = Math.max(18.0, Math.min(85.0, (0.863 * vco2MlMin) / vaLmin));
        var co2Tau = Math.max(45.0, 150.0 / Math.max(1.0, gasSpeed));
        SimState.abg.artPco2 += DtAlpha(dt, co2Tau) * (targetPco2 - SimState.abg.artPco2);
    } else {
        SimState.abg.artPco2 = Math.min(95.0, SimState.abg.artPco2 + 0.065 * metScale * gasSpeed * dt);
    }

    if (SimState.resp.alvTv > 0 && SimState.resp.alvRr > 0) {
        var fullPlateauTv = Math.max(2.2 * deadSpace, 3.5 * lbm);
        if (SimState.case.currentState.airwayStr == "obstructed" || airwayPatency < 0.65 || SimState.resp.alvTv < fullPlateauTv) {
            SimState.resp.respWaveStr = "hump";
        } else if (SimState.case.currentState.airwayStr == "restricted" && bronchoLvl < 0.65) {
            SimState.resp.respWaveStr = "slant";
        } else {
            SimState.resp.respWaveStr = "nl";
        }
    }

    var coRatioResp = Math.max(0, (SimState.hemo.co || 0) / Math.max(0.4, SimState.hemo.baseCo || SimState.case.currentState.cardiacOutput || 5.0));
    var targetEtCO2;
    if (hemoDead || SimState.monitor.connectedFlag == false || SimState.resp.alvRr == 0 || SimState.resp.alvTv == 0 || SimState.resp.monRr == 0 || SimState.resp.monTv == 0) {
        targetEtCO2 = 0;
    } else if (isArrest) {
        targetEtCO2 = SimState.hemo.doingCprFlag ? Math.max(8, Math.min(22, Math.max(0, SimState.abg.artPco2 - 4.0) * 0.42)) : 0;
    } else if (coRatioResp < 0.16) {
        targetEtCO2 = 0;
    } else {
        var baseEtCO2 = Math.max(0, SimState.abg.artPco2 - 4.0);
        if (coRatioResp < 0.88) {
            baseEtCO2 *= Math.max(0.14, Math.min(1.0, (coRatioResp - 0.08) / 0.80));
        }
        if (SimState.resp.respWaveStr == "hump") {
            var effAlvSample = Math.max(0, SimState.resp.monTv - 0.5 * deadSpace);
            var fullAlvSample = Math.max(15, fullPlateauTv - 0.5 * deadSpace);
            var alvEmptyRatio = Math.min(0.92, Math.max(0.08, effAlvSample / fullAlvSample));
            targetEtCO2 = baseEtCO2 * alvEmptyRatio;
        } else {
            targetEtCO2 = baseEtCO2;
        }
    }

    if (targetEtCO2 > 2 && isFinite(SimState.gas.transientEtco2) && Math.abs(SimState.gas.transientEtco2) > 0.1) {
        targetEtCO2 = Math.max(2, targetEtCO2 + SimState.gas.transientEtco2);
    }

    if (hemoDead) {
        respState.pendingEtCO2 = 0;
        SimState.gas.etCo2 = 0;
    } else if (activeBreath) {
        if (respState.pendingEtCO2 < 5 && targetEtCO2 > 10) {
            respState.pendingEtCO2 = targetEtCO2;
        } else {
            respState.pendingEtCO2 += DtAlpha(dt, 3.48) * (targetEtCO2 - respState.pendingEtCO2);
        }
        if (!respState.agmHasValidBreath) {
            SimState.gas.etCo2 = respState.pendingEtCO2;
            respState.agmHoldEtCO2 = SimState.gas.etCo2;
        }
    } else if (SimState.monitor.connectedFlag && !faultDisc && UserVentPausedSec <= 0 && respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
        SimState.gas.etCo2 = respState.agmHoldEtCO2;
    } else {
        respState.pendingEtCO2 = 0;
        SimState.gas.etCo2 = 0;
    }

    if (faultAbsorb && circuitToLungs && !isArrest) {
        SimState.abg.artPco2 = Math.min(95.0, SimState.abg.artPco2 + 0.14 * gasSpeed * dt);
    }

    if (SimState && SimState.gas && SimState.vent) {
        var isFlushingNow = (typeof SimState.vent.o2FlushSec === "number" && SimState.vent.o2FlushSec > 0);
        var effFgfStep = (UserVentPausedSec > 0) ? 0 : fgf;
        var rebreathRatio = (circuitToLungs && vaLmin > 0.05 && effFgfStep < vaLmin)
            ? Math.max(0.15, Math.min(1.0, (vaLmin - effFgfStep) / Math.max(1.0, vaLmin)))
            : 0;
        var targetFiCo2 = (faultAbsorb && circuitToLungs && !isArrest && !(UserVentPausedSec > 0) && !isFlushingNow && rebreathRatio > 0)
            ? Math.min(18.0, Math.max(3.5, (SimState.gas.etCo2 || SimState.abg.artPco2 || 38) * 0.28 * rebreathRatio))
            : 0;
        var prevFiCo2 = Number.isFinite(SimState.gas.fiCo2) ? SimState.gas.fiCo2 : 0;
        var fiCo2Tau = (targetFiCo2 > prevFiCo2) ? 6.0 : (isFlushingNow ? 1.5 : 3.5);
        SimState.gas.fiCo2 = Math.max(0, Math.min(25, prevFiCo2 + DtAlpha(dt, fiCo2Tau) * (targetFiCo2 - prevFiCo2)));

        var sampleDraw = HasCircuitFault("sampleLineOccluded") ? 0 : 0.18;
        var reqCircuitFlow = Math.max(0.08, vo2Lmin + sampleDraw);
        var curDeficit = Number.isFinite(SimState.vent.freshGasDeficitSec) ? SimState.vent.freshGasDeficitSec : 0;
        var inPosPress = (SimState.vent.breathModeStr === "ventilator" || SimState.vent.breathModeStr === "bagControl");
        if (SimState.monitor.connectedFlag && !faultDisc && !(UserVentPausedSec > 0) && inPosPress) {
            if (isFlushingNow) {
                curDeficit = Math.max(0, curDeficit - 15.0 * dt);
            } else if (effFgfStep <= 0.08) {
                curDeficit = Math.min(120, curDeficit + 1.15 * dt);
            } else if (effFgfStep < reqCircuitFlow) {
                curDeficit = Math.min(120, curDeficit + 0.55 * dt);
            } else {
                curDeficit = Math.max(0, curDeficit - 4.0 * dt);
            }
        } else {
            curDeficit = Math.max(0, curDeficit - 3.0 * dt);
        }
        SimState.vent.freshGasDeficitSec = curDeficit;
    }

    SimState.abg.addedBicarb *= Math.pow(0.999, dt);
    var lactateAcidLoad = Math.max(0, (isFinite(PrpLactate) ? PrpLactate : 1.0) - 1.2);
    var nsAcidLoad = Math.min(4.0, 0.75 * (SimState.fluids.totalNs / 1000.0));
    var plBuffer = (SimState.case.currentState.baseBicarb - lactateAcidLoad - nsAcidLoad < 23.0)
        ? Math.min(2.5, 0.5 * (SimState.fluids.totalPl / 1000.0))
        : 0;
    var pco2Shift = (SimState.abg.artPco2 > 40) ? (0.05 * (SimState.abg.artPco2 - 40.0)) : (-0.1 * (40.0 - SimState.abg.artPco2));
    SimState.abg.artBicarb = Math.max(5.0, SimState.case.currentState.baseBicarb + SimState.abg.addedBicarb - lactateAcidLoad - nsAcidLoad + plBuffer + pco2Shift);
    var safePco2 = Math.max(1.0, isFinite(SimState.abg.artPco2) ? SimState.abg.artPco2 : 40.0);
    var safeHco3 = Math.max(1.0, isFinite(SimState.abg.artBicarb) ? SimState.abg.artBicarb : 24.0);
    SimState.abg.artPh = 6.1 + Math.log(safeHco3 / (0.03 * safePco2)) / 2.303;
    PrpBaseExcess = (safeHco3 - 24.4) + 14.8 * (SimState.abg.artPh - 7.40);

    // 4. Shunt-Coupled PaO2 + Severinghaus SpO2
    var pao2Alv = Math.max(20, (SimState.gas.alvO2 / 100.0) * 713.0);
    var aaDrop = 10.0 + 0.08 * Math.max(0, pao2Alv - 100.0) + Math.max(0, SimState.case.currentState.sputumAmount || 0) * 18.0;
    if (SimState.airway.tubeStatusStr == "tubeInRightMainstem") {
        aaDrop += pao2Alv * 0.35;
    } else if (effPeep > 0) {
        aaDrop = Math.max(4.0, aaDrop - effPeep * 1.2);
    }
    if (PrpPneumothorax) {
        aaDrop += pao2Alv * 0.42;
    }

    var targetPaO2 = Math.max(22, pao2Alv - aaDrop);

    var tmpFi = circuitToLungs ? SimState.gas.fiO2 : 21;
    var stateCeil;
    if (tmpFi < 20) stateCeil = 40 + (SimState.case.currentState.sat20 - 40) * tmpFi / 20;
    else if (tmpFi < 40) stateCeil = SimState.case.currentState.sat20 + (SimState.case.currentState.sat40 - SimState.case.currentState.sat20) * (tmpFi - 20) / 20;
    else stateCeil = SimState.case.currentState.sat40 + (SimState.case.currentState.sat100 - SimState.case.currentState.sat40) * (tmpFi - 40) / 60;

    if (effPeep > 0 && SimState.airway.tubeStatusStr != "tubeInRightMainstem" && stateCeil < 99) {
        var peepGain = SimState.case.currentState.peepBenefit || SimState.case.currentCase.peepBenefit || 1.0;
        stateCeil = Math.min(99, stateCeil + Math.min(14.0, effPeep * 0.3 * peepGain));
    }

    if (PrpPneumothorax) {
        stateCeil = Math.min(stateCeil, 84);
    }

    if (stateCeil < 96) {
        var shuntPo2Ceil = InvertSeveringhausPo2(stateCeil, SimState.abg.artPh, SimState.hemo.temperature);
        targetPaO2 = Math.min(targetPaO2, shuntPo2Ceil);
    }

    if (hemoDead || (isArrest && !SimState.hemo.doingCprFlag)) {
        targetPaO2 = 16;
    } else if (isArrest && SimState.hemo.doingCprFlag) {
        var cprHasVent = Boolean(circuitToLungs && SimState.resp.alvRr > 0 && SimState.resp.alvTv > 0);
        if (cprHasVent) {
            var cprO2Cap = 42 + 0.25 * Math.max(0, tmpFi - 21);
            targetPaO2 = Math.min(targetPaO2, cprO2Cap);
        } else {
            targetPaO2 = 22;
        }
    }

    SimState.abg.artPo2 += DtAlpha(dt, 4.48) * (targetPaO2 - SimState.abg.artPo2);
    var curveSpO2 = SeveringhausSpO2(SimState.abg.artPo2, SimState.abg.artPh, SimState.hemo.temperature);
    SimState.gas.spo2 = Math.max(0, Math.min(100, SimState.gas.spo2 + DtAlpha(dt, 5.04) * (curveSpO2 - SimState.gas.spo2)));

    var drugPotShift = (SimState && SimState.abg && isFinite(SimState.abg.deltaPotDrug)) ? SimState.abg.deltaPotDrug : 0;
    SimState.abg.potassium = Math.max(1.5, SimState.case.currentState.basePot + 0.03 * (SimState.abg.artPco2 - 40.0) + SimState.abg.deltaPot + drugPotShift);

    if (SimState.monitor.connectedFlag && !faultDisc && UserVentPausedSec <= 0 &&
        respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
        SimState.resp.monRr = respState.latchedMonRr !== undefined ? respState.latchedMonRr : SimState.resp.monRr;
        SimState.resp.monTv = respState.latchedMonTv !== undefined ? respState.latchedMonTv : SimState.resp.monTv;
        SimState.resp.monPip = respState.latchedMonPip !== undefined ? respState.latchedMonPip : SimState.resp.monPip;
        SimState.resp.monPeep = respState.latchedMonPeep !== undefined ? respState.latchedMonPeep : SimState.resp.monPeep;
    }

    // Update Spirometry Loop Mechanics for P-V and F-V synthesis
    if (respState && respState.loops) {
        var lp = respState.loops;
        var normPipRef = Math.max(12, SimState.case.currentState.contPip || 16);
        var compScale = normPipRef / Math.max(12, effectiveContPip);
        if (PrpPneumothorax) compScale *= 0.48;
        if (SimState.airway.tubeStatusStr === "tubeInRightMainstem") compScale *= 0.62;
        lp.complianceScale = Math.max(0.22, Math.min(1.35, compScale));

        var resFac = 1.0;
        if (SimState.case.currentState.airwayStr === "restricted") resFac += 1.35 * (1.0 - 0.65 * bronchoLvl);
        if (anaphExtraPip > 1) resFac += (anaphExtraPip / 14.0) * 1.1;
        resFac += sputumLvl * 0.48;
        resFac += PrpLaryngospasm * 1.45;
        resFac += (1.0 - upperPatency) * 1.1;
        lp.resistanceFactor = Math.max(0.85, Math.min(4.2, resFac));

        var leak = 0.0;
        var lmaLim = SimState.case.currentCase.lmaSealPressure || 24;
        if (SimState.airway.tubeStatusStr === "tubeAboveCords" || SimState.airway.tubeStatusStr === "tubeInEsophagus") {
            leak = 0.65;
        } else if (SimState.airway.airwayStr === "lma") {
            if (SimState.resp.monPip > lmaLim) {
                leak = Math.min(0.65, (SimState.resp.monPip - lmaLim) / Math.max(8, SimState.resp.monPip));
            } else if (SimState.resp.monPip > lmaLim * 0.78) {
                leak = 0.08;
            }
        } else if (SimState.airway.airwayStr === "mask" || SimState.airway.airwayStr === "none") {
            leak = (SimState.vent.breathModeStr === "spontaneous") ? 0.04 : Math.min(0.45, 0.08 + Math.max(0, SimState.resp.monPip - 14) * 0.018);
        }
        lp.leakFraction = Math.max(0, Math.min(0.70, leak));
        lp.sputumAmount = sputumLvl;
        var bronchospasmAmt = 0;
        if (SimState.case.currentState.airwayStr === "restricted") bronchospasmAmt += 1.0 * (1.0 - 0.65 * bronchoLvl);
        if (anaphExtraPip > 1) bronchospasmAmt += Math.min(1.4, anaphExtraPip / 10.0);
        lp.bronchospasmFactor = Math.max(0, Math.min(2.0, bronchospasmAmt));
        var fixedObsAmt = Math.max(0, PrpLaryngospasm * 1.2 + (1.0 - upperPatency) * 1.15 + (upperSupraglotticObstruct ? 0.55 : 0));
        lp.fixedObstructionFactor = Math.max(0, Math.min(1.5, fixedObsAmt));
        lp.disconnected = Boolean(!SimState.monitor.connectedFlag || faultDisc);
        lp.paused = Boolean(UserVentPausedSec > 0);
        lp.mode = SimState.vent.breathModeStr;
        lp.subMode = UserVentSubMode || "VC-CMV";
        lp.pip = SimState.resp.monPip;
        lp.peep = effPeep;
        lp.tv = SimState.resp.monTv;
        lp.rr = SimState.resp.monRr;
        lp.ieFactor = ieFactor;
        lp.spontEffort = PrpSpontEffort;
        lp.lbm = lbm;
    }
}

function LatchBreathSpiro() {
    if (!SimState || !SimState.resp) return;
    var r = SimState.resp;
    var rr = r.pendingMonRr || 0;
    var tv = r.pendingMonTv || 0;
    var pip = r.pendingMonPip || 0;
    var peep = r.pendingMonPeep || 0;
    var bv = (SimState.monitor && SimState.monitor.synth && SimState.monitor.synth.breathVar)
        ? SimState.monitor.synth.breathVar
        : null;
    if (bv && rr > 0 && tv > 0) {
        tv = Math.max(1, tv * bv.tv);
        rr = Math.max(1, rr * bv.rr);
        pip = Math.max(peep, pip + bv.pipAdd);
    } else if (SimState.vent.breathModeStr == "spontaneous" && rr > 3 && tv > 50) {
        rr = Math.max(1, rr + Math.sin(SimState.hemo.physPhase * 0.21) * 0.6);
        tv = Math.max(20, tv + Math.sin(SimState.hemo.physPhase * 0.37) * 12);
    }
    r.latchedMonRr = rr;
    r.latchedMonTv = tv;
    r.latchedMonPip = pip;
    r.latchedMonPeep = peep;
    SimState.resp.monRr = rr;
    SimState.resp.monTv = tv;
    SimState.resp.monPip = pip;
    SimState.resp.monPeep = peep;
}

function LatchBreathAgm() {
    if (!SimState || !SimState.resp) return;
    var r = SimState.resp;
    r.agmHasValidBreath = true;
    r.agmExpiredValid = true;
    r.agmNoBreathSec = 0;

    var bv = (SimState.monitor && SimState.monitor.synth && SimState.monitor.synth.breathVar)
        ? SimState.monitor.synth.breathVar
        : null;
    var etCo2Val = r.pendingEtCO2 || 0;
    if (bv && SimState.vent.breathModeStr === "spontaneous" && etCo2Val > 0) {
        var co2Mul = Math.max(0.75, Math.min(1.25, bv.co2Amp || 1.0));
        etCo2Val = Math.max(0, Math.min(120, etCo2Val * co2Mul));
    }
    SimState.gas.etCo2 = etCo2Val;
    SimState.gas.feO2 = r.pendingFeO2 || 21;
    SimState.gas.feAgt = r.pendingFeAgt || 0;
    SimState.gas.feN2O = r.pendingFeN2O || 0;
    SimState.gas.feDes = r.pendingFeDes || 0;
    SimState.gas.feIso = r.pendingFeIso || 0;
    SimState.gas.feSev = r.pendingFeSev || 0;
    SimState.gas.feEnf = r.pendingFeEnf || 0;
    SimState.gas.feHal = r.pendingFeHal || 0;
    SimState.gas.mac = r.pendingMac || 0;

    r.agmHoldEtCO2 = SimState.gas.etCo2;
    r.agmHoldFeO2 = SimState.gas.feO2;
    r.agmHoldFeAgt = SimState.gas.feAgt;
    r.agmHoldFeN2O = SimState.gas.feN2O;
    r.agmHoldFeDes = SimState.gas.feDes;
    r.agmHoldFeIso = SimState.gas.feIso;
    r.agmHoldFeSev = SimState.gas.feSev;
    r.agmHoldFeEnf = SimState.gas.feEnf;
    r.agmHoldFeHal = SimState.gas.feHal;
    LatchBreathSpiro();
}


// 6. DEBUG SNAPSHOTS


function GetPkDebugSnapshot() {
    var rows = [];
    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if ((d.pkC1 || 0) > 0.001 || (d.pkC2 || 0) > 0.001 || (d.pkC3 || 0) > 0.001 || (d.pkCe || 0) > 0.001 || d.adminInfusionRate > 0) {
            rows.push({
                Drug: d.nameStr,
                C1_Plasma: +((d.pkC1 || 0).toFixed(3)),
                C2_Fast: +((d.pkC2 || 0).toFixed(3)),
                C3_Slow: +((d.pkC3 || 0).toFixed(3)),
                Ce_Brain: +((d.pkCe || 0).toFixed(3)),
                InfRate: d.adminInfusionRate || 0
            });
        }
    }
    return rows;
}

function GetGasDebugSnapshot() {
    var gs = GasState || CreateDefaultGasModelState();
    return {
        FGF_Lmin: +(SimState.vent.totalFlow.toFixed(2)),
        FiO2: +(SimState.gas.fiO2.toFixed(1)),
        AlvO2: +(SimState.gas.alvO2.toFixed(1)),
        PaO2: +(SimState.abg.artPo2.toFixed(0)),
        SpO2: +(SimState.gas.spo2.toFixed(1)),
        PaCO2: +(SimState.abg.artPco2.toFixed(1)),
        EtCO2: +(SimState.gas.etCo2.toFixed(1)),
        BrainMAC: +(SimState.gas.mac.toFixed(2)),
        Des_Alv_VRG: gs.alvDes.toFixed(2) + " / " + gs.vrg.Des.toFixed(2),
        Sev_Alv_VRG: gs.alvSev.toFixed(2) + " / " + gs.vrg.Sev.toFixed(2),
        Iso_Alv_VRG: gs.alvIso.toFixed(2) + " / " + gs.vrg.Iso.toFixed(2)
    };
}