"use strict";

var PkTimeScale = 3.5;
var GasTimeScale = 2.5;

// ============================================================================
// 1. SIMSTATE EXTENSION & LEGACY GLOBAL BRIDGE
// ============================================================================

function CreateDefaultGasModelState() {
    return {
        circO2: 21, circN2O: 0, circDes: 0, circIso: 0, circSev: 0, circEnf: 0, circHal: 0,
        alvO2: 15,  alvN2O: 0,  alvDes: 0,  alvIso: 0,  alvSev: 0,  alvEnf: 0,  alvHal: 0,
        vrg:  { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 },
        musc: { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 },
        fat:  { Des: 0, Iso: 0, Sev: 0, Enf: 0, Hal: 0, N2O: 0 }
    };
}

function CreateDefaultArrhythmiaState() {
    return {
        active: false,
        origRhythm: null,
        triggerScore: 0,
        vtTimer: 0,
        zapHandled: false,
        shockCooldown: 0
    };
}

function EnsurePhysState() {
    if (typeof SimState === "undefined" || !SimState) return null;

    var abg = SimState.abg;
    if (abg.lactate === undefined)      abg.lactate = 1.0;
    if (abg.baseExcess === undefined)   abg.baseExcess = 0.0;
    if (abg.calciumLoad === undefined)  abg.calciumLoad = 0;

    var hemo = SimState.hemo;
    if (hemo.ectopyRisk === undefined)  hemo.ectopyRisk = 0;
    if (!hemo.arrhythmia)               hemo.arrhythmia = CreateDefaultArrhythmiaState();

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
    if (vent.bagApl === undefined)              vent.bagApl = 30;
    if (vent.subMode === undefined)             vent.subMode = "VC-CMV";
    if (vent.pinsp === undefined)               vent.pinsp = 14;
    if (vent.ps === undefined)                  vent.ps = 10;
    if (vent.ie === undefined)                  vent.ie = "1:2";
    if (vent.apneaBackup === undefined)         vent.apneaBackup = true;
    if (vent.pausedSec === undefined)           vent.pausedSec = 0;
    if (vent.manualBreathPending === undefined) vent.manualBreathPending = false;
    if (vent.ventPeep === undefined)            vent.ventPeep = 0;

    var gas = SimState.gas;
    if (!gas.modelState) gas.modelState = CreateDefaultGasModelState();

    if (SimState.case) {
        if (!Array.isArray(SimState.case.triggeredComplications)) SimState.case.triggeredComplications = [];
        if (!Array.isArray(SimState.case.exposedAllergens))       SimState.case.exposedAllergens = [];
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
        ["UserBagApl",              ["vent",   "bagApl"],             30],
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

// ============================================================================
// 2. STATIC PHARMACOKINETIC & GAS TABLES
// ============================================================================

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
    // Hypnotics & Sedatives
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

    // Vasoactives & Inotropes
    "Epinephrine":     { k10: 0.0140, k12: 0.0050, k21: 0.0025, k13: 0.0003, k31: 0.0001, ke0: 0.035, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.6, cls: "pressor" },
    "Norepinephrine":  { k10: 0.0160, k12: 0.0050, k21: 0.0025, k13: 0.0003, k31: 0.0001, ke0: 0.035, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.6, cls: "pressor" },
    "Phenylephrine":   { k10: 0.0085, k12: 0.0040, k21: 0.0018, k13: 0.0004, k31: 0.0001, ke0: 0.025, bolusGain: 1.75, gamma: 1.5, emaxScale: 2.4, cls: "pressor" },
    "Ephedrine":       { k10: 0.0025, k12: 0.0022, k21: 0.0010, k13: 0.0004, k31: 0.0001, ke0: 0.014, bolusGain: 1.65, gamma: 1.4, emaxScale: 2.2, cls: "pressor" },
    "Dobutamine":      { k10: 0.0120, k12: 0.0040, k21: 0.0020, k13: 0.0003, k31: 0.0001, ke0: 0.025, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.2, cls: "pressor" },
    "Vasopressin":     { k10: 0.0040, k12: 0.0025, k21: 0.0012, k13: 0.0003, k31: 0.0001, ke0: 0.018, bolusGain: 1.70, gamma: 1.5, emaxScale: 2.4, cls: "pressor" },
    "Milrinone":       { k10: 0.0008, k12: 0.0022, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.008, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, cls: "vasodilator" },

    // Beta-blockers, CCBs, Vasodilators & Antiarrhythmics
    "Esmolol":         { k10: 0.0045, k12: 0.0035, k21: 0.0016, k13: 0.0003, k31: 0.0001,  ke0: 0.022, bolusGain: 1.80, gamma: 1.5, emaxScale: 4.5, cls: "betablocker" },
    "Metoprolol":      { k10: 0.0010, k12: 0.0022, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.010, bolusGain: 1.80, gamma: 1.5, emaxScale: 4.5, cls: "betablocker" },
    "Labetalol":       { k10: 0.0012, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.4, cls: "betablocker" },
    "Diltiazem":       { k10: 0.0011, k12: 0.0024, k21: 0.0009, k13: 0.0004, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 3.2, cls: "ccb" },
    "Nitroglycerin":   { k10: 0.0045, k12: 0.0040, k21: 0.0020, k13: 0.0003, k31: 0.0001,  ke0: 0.025, bolusGain: 1.75, gamma: 1.4, emaxScale: 6.5, cls: "vasodilator" },
    "Nicardipine":     { k10: 0.0020, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00007, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 3.5, cls: "vasodilator" },
    "Atropine":        { k10: 0.0015, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00007, ke0: 0.018, bolusGain: 1.75, gamma: 1.5, emaxScale: 2.4, cls: "antimuscarinic" },
    "Glycopyrrolate":  { k10: 0.0012, k12: 0.0022, k21: 0.0009, k13: 0.0003, k31: 0.00006, ke0: 0.012, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, cls: "antimuscarinic" },
    "Calcium":         { k10: 0.0018, k12: 0.0030, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.020, bolusGain: 1.70, gamma: 1.4, emaxScale: 2.2, cls: "electrolyte" },
    "Adenosine":       { k10: 0.1100, k12: 0.0100, k21: 0.0050, k13: 0.0005, k31: 0.0002,  ke0: 0.160, bolusGain: 1.50, gamma: 1.8, emaxScale: 2.5, cls: "antiarrhythmic" },
    "Amiodarone":      { k10: 0.0003, k12: 0.0018, k21: 0.0007, k13: 0.0004, k31: 0.00003, ke0: 0.006, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.2, infE100: 10, cls: "antiarrhythmic" },
    "Lidocaine":       { k10: 0.0018, k12: 0.0028, k21: 0.0011, k13: 0.0004, k31: 0.00006, ke0: 0.016, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.0, infE100: 4,  cls: "antiarrhythmic" },
    "Dantrolene":      { k10: 0.0004, k12: 0.0015, k21: 0.0006, k13: 0.0003, k31: 0.00004, ke0: 0.008, bolusGain: 1.80, gamma: 1.8, emaxScale: 1.5, cls: "mh_antidote" },
    "Heparin":         { k10: 0.0005, k12: 0.0012, k21: 0.0006, k13: 0.0002, k31: 0.00004, ke0: 0.020, bolusGain: 1.80, gamma: 1.4, emaxScale: 1.5, cls: "anticoagulant" },
    "Protamine":       { k10: 0.0015, k12: 0.0020, k21: 0.0008, k13: 0.0003, k31: 0.00005, ke0: 0.028, bolusGain: 1.75, gamma: 1.5, emaxScale: 1.8, cls: "rev_heparin" },
    "Magnesium":       { k10: 0.0012, k12: 0.0025, k21: 0.0010, k13: 0.0004, k31: 0.00006, ke0: 0.015, bolusGain: 1.80, gamma: 1.5, emaxScale: 2.0, cls: "antiarrhythmic" },
    "Diphenhydramine": { k10: 0.0006, k12: 0.0018, k21: 0.0008, k13: 0.0004, k31: 0.00005, ke0: 0.014, bolusGain: 1.75, gamma: 1.5, emaxScale: 1.4, cls: "antihistamine" },

    // Reversals & Antifibrinolytic
    "Naloxone":        { k10: 0.0028, k12: 0.0030, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.022, bolusGain: 1.75, gamma: 1.6, emaxScale: 2.0, cls: "rev_opioid" },
    "Flumazenil":      { k10: 0.0025, k12: 0.0028, k21: 0.0011, k13: 0.0004, k31: 0.00008, ke0: 0.020, bolusGain: 1.75, gamma: 1.6, emaxScale: 2.0, cls: "rev_benzo" },
    "Neostigmine":     { k10: 0.0010, k12: 0.0022, k21: 0.0009, k13: 0.0003, k31: 0.00006, ke0: 0.009, bolusGain: 1.85, gamma: 1.8, emaxScale: 1.5, cls: "rev_nmb" },
    "Sugammadex":      { k10: 0.0012, k12: 0.0028, k21: 0.0012, k13: 0.0004, k31: 0.00008, ke0: 0.035, bolusGain: 1.90, gamma: 2.0, emaxScale: 1.5, cls: "rev_nmb_steroid" },
    "TranexamicAcid":  { k10: 0.0006, k12: 0.0018, k21: 0.0008, k13: 0.0004, k31: 0.00006, ke0: 0.015, bolusGain: 1.80, gamma: 1.5, emaxScale: 1.2, cls: "antifibrinolytic" }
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

// ============================================================================
// 3. HELPERS & INITIALIZATION
// ============================================================================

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
        Adenosine:       SafeDrugIndex("Adenosine"),
        Amiodarone:      SafeDrugIndex("Amiodarone"),
        Magnesium:       SafeDrugIndex("Magnesium"),
        Ketamine:        SafeDrugIndex("Ketamine"),
        Dexmedetomidine: SafeDrugIndex("Dexmedetomidine"),
        Succinylcholine: SafeDrugIndex("Succinylcholine"),
        Diphenhydramine: SafeDrugIndex("Diphenhydramine"),
        Hydrocortisone:  SafeDrugIndex("Hydrocortisone"),
        Dexamethasone:   SafeDrugIndex("Dexamethasone"),
        Heparin:         SafeDrugIndex("Heparin"),
        Protamine:       SafeDrugIndex("Protamine"),
        Nitroglycerin:   SafeDrugIndex("Nitroglycerin"),
        Milrinone:       SafeDrugIndex("Milrinone"),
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
    if (list.indexOf(label) === -1) list.push(label);
}

function InitPhysiologyEngine() {
    EnsurePhysState();

    SimState.resp.agmHoldEtCO2 = 0;

    SimState.vent.circuitFault = null;
    SimState.vent.spontCpap = 0;
    SimState.vent.bagApl = 30;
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
    SimState.gas.modelState = CreateDefaultGasModelState();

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

// ============================================================================
// 4. PHARMACOKINETICS, PHARMACODYNAMICS & DYNAMIC CASE MODIFIERS
// ============================================================================

function PkDeliverBolus(drugIdx, amount) {
    if (!drugIdx || amount <= 0) return;
    var d = DrugInfo.Drugs[drugIdx];
    if (!d) return;
    var prof = GetPkProfile(d);
    var lbm = Math.max(1, CurrentCase.leanBodyMass || 70);
    var e100 = (d.bolusE100 && d.bolusE100 > 0) ? d.bolusE100 : 1;
    var doseNorm = amount / (e100 * lbm);
    d.pkC1 = (d.pkC1 || 0) + doseNorm * prof.bolusGain;
    d.adminBolusLevel = (d.pkC1 / prof.bolusGain) * (e100 * lbm);
}

function HillResponse(ce, ec50, gamma, emax) {
    if (ce <= 0.0001) return 0;
    var c = Math.pow(ce, gamma);
    var e = Math.pow(ec50, gamma);
    var base = emax * (c / (c + e));
    var ratio = ce / Math.max(0.05, ec50);
    if (ratio > 1.5) {
        var extra = emax * 0.55 * Math.log(1.0 + (ratio - 1.5));
        return Math.min(emax * 2.6, base + extra);
    }
    return base;
}

function StepPkCompartments(dt, lbm, circScale) {
    var subSteps = 2;
    var pkSpeed = (CurrentCase && CurrentCase.pkTimeScale != null) ? CurrentCase.pkTimeScale : PkTimeScale;
    var h = (dt * pkSpeed) / subSteps;

    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (!d) continue;
        if (d.pkC1 === undefined) { d.pkC1 = 0; d.pkC2 = 0; d.pkC3 = 0; d.pkCe = 0; }

        var prof = GetPkProfile(d);
        var infE100 = (d.infusionE100 && d.infusionE100 > 0) ? d.infusionE100 : (prof.infE100 || 0);
        var infRateNorm = (d.adminInfusionRate > 0 && infE100 > 0)
            ? (d.adminInfusionRate / infE100)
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
    if (CurrentCase.mhSusceptible) {
        var succCe = GetDrugCe(CachedDrugIdx.Succinylcholine);
        var volAlv = (PrpAlvDes || 0) + (PrpAlvIso || 0) + (PrpAlvSev || 0) + (PrpAlvEnf || 0) + (PrpAlvHal || 0);
        if (succCe > 0.08 || volAlv > 0.15) {
            if (!CurrentState.hiCo2ProdFlag) {
                CurrentState.hiCo2ProdFlag = true;
                RecordComplication("Malignant Hyperthermia");
                if (typeof CaseLogStr2 === "string") {
                    CaseLogStr2 += "MH ALERT: Trigger agent exposed in MH-susceptible patient! Discontinue trigger and give Dantrolene.\n";
                }
            }
        }
    }

    // 2. Allergen exposure tracking & anaphylactic physiology
    var allergies = Array.isArray(CurrentCase.allergies) ? CurrentCase.allergies : [];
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
                    if (typeof CaseLogStr2 === "string") {
                        CaseLogStr2 += "ANAPHYLAXIS ALERT: Patient exposed to allergen " + dObj.nameStr + "!\n";
                    }
                }
            }
        }
        if (SimState.case.exposedAllergens.length > 0 && CurrentCase.autoAnaphylaxis !== false) {
            var epiTreat = Math.min(1.0, GetDrugCe(CachedDrugIdx.Epinephrine) * 0.8 + GetDrugInfRate(CachedDrugIdx.Epinephrine) / 0.05);
            var adjTreat = Math.min(0.4, GetDrugCe(CachedDrugIdx.Hydrocortisone) * 0.25 + GetDrugCe(CachedDrugIdx.Diphenhydramine) * 0.25);
            anaphSeverity = Math.max(0, 1.0 - epiTreat - adjTreat);
        }
    }

    return { anaphSeverity: anaphSeverity };
}

function ProcessDynamicArrhythmia(dt, lbm, catechoLoad, unopposedK, stMax, betaBlockLoad) {
    if (!CurrentCase || !CurrentState) return;
    if (CurrentState.finalState !== 0 && !DynamicArrhythmia.active) return;

    var r = CurrentState.rhythm || "Sinus1";
    if (r === "Asystole1" && !DynamicArrhythmia.active) return;

    if (DynamicArrhythmia.shockCooldown > 0) {
        DynamicArrhythmia.shockCooldown = Math.max(0, DynamicArrhythmia.shockCooldown - dt);
    }

    var amioCe = GetDrugCe(CachedDrugIdx.Amiodarone);
    var lidoCe = GetDrugCe(CachedDrugIdx.Lidocaine);
    var magCe  = GetDrugCe(CachedDrugIdx.Magnesium);
    var bbProtection = Math.min(1.2, (betaBlockLoad || 0) * 0.45);
    var antiArrLoad = Math.min(2.8, amioCe * 1.1 + Math.min(1.2, lidoCe * 0.9) + magCe * 0.8 + bbProtection);
    var lastDrive = (lidoCe > 4.2) ? Math.min(2.0, (lidoCe - 4.2) * 0.6) : 0;

    var effCatecho = Math.max(0, catechoLoad - (betaBlockLoad || 0) * 1.4);
    var kDrive = (unopposedK > 1.4) ? Math.min(2.0, (unopposedK - 1.4) * 1.1) : 0;
    var catDrive = (effCatecho > 5.5) ? Math.min(2.0, (effCatecho - 5.5) * 0.45) : 0;
    var ischDrive = (stMax >= 1.5 && typeof PrpSpO2 === "number" && PrpSpO2 < 82) ? 0.9 : 0;
    var hypoxDrive = (typeof PrpSpO2 === "number" && PrpSpO2 > 0 && PrpSpO2 < 68) ? ((68 - PrpSpO2) * 0.05) : 0;
    var acidDrive = (typeof PrpArtPh === "number" && PrpArtPh > 6.5 && PrpArtPh < 7.08) ? ((7.08 - PrpArtPh) * 3.0) : 0;

    var netDrive = (kDrive + catDrive + ischDrive + hypoxDrive + acidDrive + lastDrive) - antiArrLoad * 0.85;

    // 1. Handle Defibrillation / Cardioversion Shock
    if (typeof HemoZapCount === "number" && HemoZapCount > 0) {
        if (!DynamicArrhythmia.zapHandled) {
            DynamicArrhythmia.zapHandled = true;
            var energy = (typeof UserDefibedEnergy === "number") ? UserDefibedEnergy : 0;
            var minUnsyncJ = (lbm < 40) ? (2 * lbm) : 150;
            var minCardioJ = (lbm < 40) ? (1 * lbm) : 50;

            if (r === "Vfib2") {
                if (UserSyncedFlag) {
                    if (typeof CaseLogStr2 === "string") CaseLogStr2 += "Synchronized shock failed: no QRS detected in VFib.\n";
                } else if (energy >= minUnsyncJ) {
                    var vfConvertOk = (netDrive < 1.2) || (antiArrLoad >= 0.45 && netDrive < 2.1);
                    if (vfConvertOk) {
                        CurrentState.rhythm = DynamicArrhythmia.origRhythm || "Sinus1";
                        DynamicArrhythmia.active = false;
                        DynamicArrhythmia.vtTimer = 0;
                        DynamicArrhythmia.triggerScore = 0;
                        DynamicArrhythmia.shockCooldown = 14;
                        if (typeof CaseLogStr2 === "string") CaseLogStr2 += "Defibrillation successful (" + energy + " J): rhythm restored.\n";
                    } else if (typeof CaseLogStr2 === "string") {
                        CaseLogStr2 += "Refractory VFib (" + energy + " J): treat cause (Amiodarone / Calcium / Magnesium) + CPR.\n";
                    }
                }
            } else if (r === "Vtach3") {
                var reqJ = UserSyncedFlag ? minCardioJ : minUnsyncJ;
                if (energy >= reqJ) {
                    var vtConvertOk = (netDrive < 1.5) || (antiArrLoad >= 0.35);
                    if (vtConvertOk) {
                        CurrentState.rhythm = DynamicArrhythmia.origRhythm || "Sinus1";
                        DynamicArrhythmia.active = false;
                        DynamicArrhythmia.vtTimer = 0;
                        DynamicArrhythmia.triggerScore = 0;
                        DynamicArrhythmia.shockCooldown = 14;
                        if (typeof CaseLogStr2 === "string") CaseLogStr2 += "Cardioversion/defib successful (" + energy + " J): sinus rhythm restored.\n";
                    }
                }
            }
        }
    } else {
        DynamicArrhythmia.zapHandled = false;
    }

    r = CurrentState.rhythm || "Sinus1";

    // 2. Spontaneous / Drug-Assisted Progression & Recovery
    if (r !== "Vtach3" && r !== "Vfib2") {
        if (DynamicArrhythmia.shockCooldown <= 0 && netDrive > 0.65) {
            DynamicArrhythmia.triggerScore += netDrive * 0.12 * dt;
            if (DynamicArrhythmia.triggerScore >= 1.0) {
                if (!DynamicArrhythmia.active) DynamicArrhythmia.origRhythm = r;
                DynamicArrhythmia.active = true;
                DynamicArrhythmia.vtTimer = 0;
                CurrentState.rhythm = (kDrive > 1.3 || netDrive > 1.8) ? "Vfib2" : "Vtach3";
                RecordComplication(CurrentState.rhythm === "Vfib2" ? "Ventricular Fibrillation" : "Ventricular Tachycardia");
                if (typeof CaseLogStr2 === "string") {
                    CaseLogStr2 += "ARRHYTHMIA ALERT: Degenerated into " + (CurrentState.rhythm === "Vfib2" ? "Ventricular Fibrillation" : "Ventricular Tachycardia") + "!\n";
                }
            }
        } else {
            DynamicArrhythmia.triggerScore = Math.max(0, DynamicArrhythmia.triggerScore - 0.15 * dt);
        }
    } else if (r === "Vtach3") {
        DynamicArrhythmia.vtTimer += dt;
        if (DynamicArrhythmia.active && antiArrLoad >= 0.65 && netDrive < 0.7) {
            CurrentState.rhythm = DynamicArrhythmia.origRhythm || "Sinus1";
            DynamicArrhythmia.active = false;
            DynamicArrhythmia.vtTimer = 0;
            DynamicArrhythmia.triggerScore = 0;
            DynamicArrhythmia.shockCooldown = 12;
            if (typeof CaseLogStr2 === "string") CaseLogStr2 += "VTach terminated pharmacologically.\n";
        } else if (DynamicArrhythmia.active && netDrive > 0.8 && DynamicArrhythmia.vtTimer > 18) {
            CurrentState.rhythm = "Vfib2";
            RecordComplication("Ventricular Fibrillation");
            if (typeof CaseLogStr2 === "string") CaseLogStr2 += "ARRHYTHMIA ALERT: VTach degenerated into Ventricular Fibrillation!\n";
        }
    }
}

function StepPhysiologyDrugs(dt) {
    if (!CurrentCase || !CurrentState) return;
    dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1.0;
    EnsurePhysState();
    EnsureDrugIndexCache();

    // Guard finite baselines
    if (!isFinite(PrpMac)) PrpMac = 0;
    if (!isFinite(PddMic)) PddMic = 0;
    if (!isFinite(PddDoa)) PddDoa = 0;
    if (!isFinite(PddNmb)) PddNmb = 0;
    if (!isFinite(PddDeltaHr)) PddDeltaHr = 0;
    if (!isFinite(PddDeltaBp)) PddDeltaBp = 0;
    if (!isFinite(PddVolHr)) PddVolHr = 0;
    if (!isFinite(PddVolBp)) PddVolBp = 0;
    if (!isFinite(PddVolCvp)) PddVolCvp = 0;
    if (!isFinite(PddPhysPhase)) PddPhysPhase = 0;
    if (!isFinite(PddHrNoise)) PddHrNoise = 0;
    if (!isFinite(PddBpNoise)) PddBpNoise = 0;
    if (!isFinite(PddHr)) PddHr = CurrentState.baseHr || 75;
    if (!isFinite(PddCo)) PddCo = CurrentState.cardiacOutput || 5.0;
    if (!isFinite(PddBaseHr)) PddBaseHr = CurrentState.baseHr || 75;
    if (!isFinite(PddBaseSpRate)) PddBaseSpRate = CurrentState.spRate || PddBaseHr;
    if (!isFinite(PddBaseAbpS)) PddBaseAbpS = CurrentState.baseAbpS || 120;
    if (!isFinite(PddBaseAbpD)) PddBaseAbpD = CurrentState.baseAbpD || 80;
    if (!isFinite(PddBaseAbpM)) PddBaseAbpM = CurrentState.baseAbpM || 93;
    if (!isFinite(PddBaseCo)) PddBaseCo = CurrentState.cardiacOutput || 5.0;

    var lbm = Math.max(1, CurrentCase.leanBodyMass || 70);
    var isStateArrest = (CurrentState.rhythm == "Asystole1" || CurrentState.rhythm == "Vfib2" || CurrentState.baseHr == 0);
    var circScale = (isStateArrest || PddHr < 11)
        ? (UserDoingCprFlag ? 0.45 : 0.04)
        : Math.max(0.30, Math.min(1.4, PddCo / Math.max(1.0, (CurrentCase.coMin || 2.5) * 3.5)));

    // 1. Advance 3-compartment PK + effect-site
    StepPkCompartments(dt, lbm, circScale);

    // 2. Evaluate dynamic case triggers (MH susceptibility & allergen exposures)
    var caseMods = EvaluateCaseModifiers();

    // 3. Competitive receptor antagonists
    var nalCe = GetDrugCe(CachedDrugIdx.Naloxone);
    var fluCe = GetDrugCe(CachedDrugIdx.Flumazenil);
    var revNmbCe = GetDrugCe(CachedDrugIdx.Neostigmine);
    var sugCe = GetDrugCe(CachedDrugIdx.Sugammadex);
    var antiMuscCe = GetDrugCe(CachedDrugIdx.Atropine) + GetDrugCe(CachedDrugIdx.Glycopyrrolate);

    // 4. Evaluate PD across all drugs
    var targetDeltaHr = 0.0;
    var targetDeltaBp = 0.0;
    var targetMic = 0.0;
    var targetNmb = 0.0;
    var opioidMic = 0.0;
    var hypnoticMic = 0.0;
    var betaBlockLoad = 0.0;
    var inotropeLoad = 0.0;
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
            case "bp": targetDeltaBp += tmpDelta; break;
            case "mic":
                targetMic += tmpDelta;
                if (prof.cls === "opioid") opioidMic += tmpDelta;
                else hypnoticMic += tmpDelta;
                break;
            case "nmb": targetNmb += tmpDelta; break;
            case "none": break;
        }

        if (prof.cls === "betablocker" || prof.cls === "ccb") betaBlockLoad += unitResp;
        if (d.nameStr === "Epinephrine" || d.nameStr === "Norepinephrine" || d.nameStr === "Dobutamine" || d.nameStr === "Milrinone") {
            inotropeLoad += unitResp;
            if (d.nameStr !== "Milrinone") catechoLoad += ce;
        }

        var sec = PkSecondaryEffects[d.nameStr];
        if (sec) {
            if (sec.hr) targetDeltaHr += unitResp * sec.hr;
            if (sec.bp) targetDeltaBp += unitResp * sec.bp;
        }
    }

    if (opioidMic > 0.05 && hypnoticMic > 0.05) {
        targetMic += Math.min(0.45, 0.30 * Math.sqrt(opioidMic * hypnoticMic));
    }

    targetDeltaBp -= PrpMac * 10.5;

    if (caseMods.anaphSeverity > 0) {
        targetDeltaBp -= caseMods.anaphSeverity * 42;
        targetDeltaHr += caseMods.anaphSeverity * 28;
    }

    var effPeep = (SimState && SimState.resp && typeof SimState.resp.effectivePeep === "number")
        ? SimState.resp.effectivePeep
        : ((typeof UserPeep === "number") ? UserPeep : 0);
    var peepLoad = (effPeep > 5) ? (effPeep - 5) : 0;
    if (peepLoad > 0) targetDeltaBp -= peepLoad * 1.4;
    if (PrpPneumothorax) {
        targetDeltaBp -= 42;
        targetDeltaHr += 32;
    }
    var awakeStim = (SimState && SimState.airway && SimState.airway.awakeStimSec > 0)
        ? Math.min(1.0, SimState.airway.awakeStimSec / 12.0)
        : 0;
    if (SimState && SimState.airway && SimState.airway.awakeStimSec > 0) {
        SimState.airway.awakeStimSec = Math.max(0, SimState.airway.awakeStimSec - dt);
    }
    if (PrpLaryngospasm > 0.15 || awakeStim > 0) {
        targetDeltaBp += PrpLaryngospasm * 45 + awakeStim * 35;
        targetDeltaHr += PrpLaryngospasm * 40 + awakeStim * 35;
    }

    if (betaBlockLoad > 1.8) {
        var bbExcess = betaBlockLoad - 1.8;
        targetDeltaBp -= bbExcess * 12.5;
        targetDeltaHr -= bbExcess * 9.0;
    }

    if (catechoLoad > 1.5) {
        targetDeltaHr += Math.min(60, (catechoLoad - 1.5) * 9.5);
    }

    var lidoCe = GetDrugCe(CachedDrugIdx.Lidocaine);
    if (lidoCe > 0.01) {
        var lidoCap = Math.min(2.0, lidoCe);
        if (PddBaseHr > 85) targetDeltaHr -= lidoCap * Math.min(12, (PddBaseHr - 85) * 0.35);
        if (PddBaseAbpS > 125) targetDeltaBp -= lidoCap * Math.min(15, (PddBaseAbpS - 125) * 0.35);
        if (PrpMac + hypnoticMic > 0.4) targetMic += Math.min(0.18, lidoCap * 0.12);
    }

    var diphCe = GetDrugCe(CachedDrugIdx.Diphenhydramine);
    if (diphCe > 0.2) targetMic += Math.min(0.18, diphCe * 0.10);

    var magCe = GetDrugCe(CachedDrugIdx.Magnesium);
    var danCe = GetDrugCe(CachedDrugIdx.Dantrolene);
    targetNmb += Math.min(0.45, magCe * 0.22) + Math.min(0.35, danCe * 0.18);

    var hydCe = GetDrugCe(CachedDrugIdx.Hydrocortisone);
    if (hydCe > 0.25 && PddBaseAbpM < 70) {
        targetDeltaBp += Math.min(14, hydCe * 8);
    }
    if (nalCe > 0.3 && opioidMic > 0.05) {
        var revSurge = Math.min(1.0, opioidMic * 2.0);
        targetDeltaHr += Math.min(18, nalCe * 10) * revSurge;
        targetDeltaBp += Math.min(18, nalCe * 10) * revSurge;
    }

    var unopposedMusc = Math.max(0, revNmbCe - antiMuscCe);
    if (unopposedMusc > 0.05) {
        targetDeltaHr -= Math.min(38, unopposedMusc * 18);
    }

    PrpCalciumLoad = GetDrugCe(CachedDrugIdx.Calcium);

    var targetEctopy = 0;
    if (typeof PrpSpO2 === "number" && PrpSpO2 > 0 && PrpSpO2 < 86) {
        targetEctopy += (86 - PrpSpO2) * 0.025;
    }
    var potVal = (typeof PrpPotassium === "number" && PrpPotassium > 0) ? PrpPotassium : 4.2;
    var unopposedK = Math.max(0, potVal - 5.6 - PrpCalciumLoad * 1.2);
    if (unopposedK > 0) targetEctopy += unopposedK * 0.22;
    var stMax = Math.max(Math.abs(CurrentState.stSegII || 0), Math.abs(CurrentState.stSegV5 || 0));
    if (stMax > 0.8) targetEctopy += (stMax - 0.8) * 0.25;
    if (catechoLoad > 1.2) targetEctopy += (catechoLoad - 1.2) * 0.24;
    if (lidoCe > 4.2) targetEctopy += (lidoCe - 4.2) * 0.28;
    if (PrpLaryngospasm > 0.5) targetEctopy += (PrpLaryngospasm - 0.5) * 0.65;
    targetEctopy = Math.max(0, Math.min(0.95, targetEctopy));
    PddEctopyRisk += DtAlpha(dt, 4.48) * (targetEctopy - PddEctopyRisk);

    ProcessDynamicArrhythmia(dt, lbm, catechoLoad, unopposedK, stMax, betaBlockLoad);
    isStateArrest = (CurrentState.rhythm == "Asystole1" || CurrentState.rhythm == "Vfib2" || CurrentState.baseHr == 0);

    targetDeltaBp = Math.max(-110, Math.min(targetDeltaBp, 145));
    PddDeltaBp += DtAlpha(dt, 4.02) * (targetDeltaBp - PddDeltaBp);

    var reflexGain = Math.max(0.10, 1.0 - 0.35 * PddDoa - 0.55 * Math.min(1.5, betaBlockLoad));
    var baroHr = -0.22 * PddDeltaBp * reflexGain;
    targetDeltaHr = Math.max(-110, Math.min(targetDeltaHr + baroHr, 130));
    PddDeltaHr += DtAlpha(dt, 4.02) * (targetDeltaHr - PddDeltaHr);

    targetMic = Math.max(0, Math.min(targetMic, 5));
    PddMic += DtAlpha(dt, 6.15) * (targetMic - PddMic);
    PddDoa = PrpMac + PddMic;

    targetNmb = Math.max(0, Math.min(targetNmb, 5));
    PddNmb += DtAlpha(dt, 5.04) * (targetNmb - PddNmb);

    // 5. Smooth state-to-state baseline transitions
    var baseAlpha = isStateArrest ? DtAlpha(dt, 1.44) : DtAlpha(dt, 13.8);
    var slowAlpha = DtAlpha(dt, 12.0);
    PddBaseHr     += baseAlpha * (CurrentState.baseHr - PddBaseHr);
    PddBaseSpRate += baseAlpha * (CurrentState.spRate - PddBaseSpRate);
    PddBaseAbpS   += baseAlpha * (CurrentState.baseAbpS - PddBaseAbpS);
    PddBaseAbpD   += baseAlpha * (CurrentState.baseAbpD - PddBaseAbpD);
    PddBaseAbpM   += baseAlpha * (CurrentState.baseAbpM - PddBaseAbpM);
    PddBaseCvp    += slowAlpha * (CurrentState.cvp - PddBaseCvp);
    PddBasePapS   += slowAlpha * (CurrentState.papS - PddBasePapS);
    PddBasePapD   += slowAlpha * (CurrentState.papD - PddBasePapD);
    PddBasePapM   += slowAlpha * (CurrentState.papM - PddBasePapM);
    PddBasePapW   += slowAlpha * (CurrentState.papW - PddBasePapW);
    PddBaseCo     += slowAlpha * (CurrentState.cardiacOutput - PddBaseCo);

    // 6. Physiological variability
    PddPhysPhase += dt;
    var noiseDecay = Math.pow(0.7, dt);
    PddHrNoise = noiseDecay * PddHrNoise + (Math.random() - 0.5) * 1.4 * Math.sqrt(dt);
    PddBpNoise = noiseDecay * PddBpNoise + (Math.random() - 0.5) * 2.2 * Math.sqrt(dt);

    var hrVar = 0;
    var bpVar = 0;
    if (!isStateArrest && PddBaseHr >= 15) {
        var rsaAmp = Math.max(0.4, 1.5 - 0.4 * PddDoa);
        hrVar = rsaAmp * Math.sin(PddPhysPhase * 1.25)
            + 1.0 * Math.sin(PddPhysPhase * 0.628)
            + 0.8 * Math.sin(PddPhysPhase * 0.105)
            + PddHrNoise;
        bpVar = 2.0 * Math.sin(PddPhysPhase * 0.628 + 0.8)
            + 1.5 * Math.sin(PddPhysPhase * 0.09)
            + PddBpNoise;
    }

    // 7. Intravascular volume balance & Starling preload
    var netIntravascMl = 0.25 * (PddTlr + PddTns + PddTpl) + (PddTalb + PddTprbc) - PddTebl;
    var volRatio = Math.max(-1.5, Math.min(1.5, netIntravascMl / (lbm * 15)));
    var targetVolBp = (volRatio < 0) ? (volRatio * 26) : (volRatio * 10);
    var targetVolHr = (volRatio < 0) ? (-volRatio * 18) : (PddBaseHr > 90 ? -volRatio * 8 : 0);
    var targetVolCvp = volRatio * 4.0;
    var volAlpha = DtAlpha(dt, 19.5);
    PddVolBp  += volAlpha * (targetVolBp - PddVolBp);
    PddVolHr  += volAlpha * (targetVolHr - PddVolHr);
    PddVolCvp += volAlpha * (targetVolCvp - PddVolCvp);

    var volScale = isStateArrest ? 0 : 1;
    PddHr = Math.max(0, PddBaseHr + PddDeltaHr + PddVolHr * volScale + hrVar);
    PddSpRate = Math.max(0, PddBaseSpRate + PddDeltaHr + PddVolHr * volScale + hrVar);
    var adeCe = GetDrugCe(CachedDrugIdx.Adenosine);
    if (adeCe >= 0.75) {
        PddHr = 0;
        PddSpRate = 0;
    } else if (adeCe > 0.15) {
        PddHr = Math.max(0, PddHr - adeCe * 28);
        PddSpRate = Math.max(0, PddSpRate - adeCe * 28);
    }
    if (PddHr < 11) {
        PddHr = 0;
        PddSpRate = 0;
    }

    if (CurrentState.rhythm == "Vtach3") {
        PddHr = Math.max(155, PddHr);
        PddSpRate = PddHr;
    }

    var arrestOrNoPulse = (isStateArrest || PddHr < 11);
    if (arrestOrNoPulse) {
        if (UserDoingCprFlag) {
            PddAbpS = 55; PddAbpD = 22; PddAbpM = 33;
        } else {
            PddAbpS = 18; PddAbpD = 18; PddAbpM = 18;
        }
    } else {
        var rawS = Math.max(20, PddBaseAbpS + PddDeltaBp + PddVolBp * volScale + bpVar);
        var rawD = Math.max(16, PddBaseAbpD + 0.55 * (PddDeltaBp + PddVolBp * volScale) + 0.6 * bpVar);
        if (rawS < rawD + 6) rawS = rawD + 6;
        PddAbpS = rawS; PddAbpD = rawD;
        PddAbpM = Math.round((rawS + 2 * rawD) / 3);
    }

    PddCvp  = Math.max(0, PddBaseCvp  + PddVolCvp * volScale);
    PddPapS = Math.max(4, PddBasePapS + PddVolCvp * volScale);
    PddPapD = Math.max(2, PddBasePapD + PddVolCvp * volScale);
    PddPapM = Math.max(3, PddBasePapM + PddVolCvp * volScale);
    PddPapW = Math.max(1, PddBasePapW + PddVolCvp * volScale);

    if (peepLoad > 0) PddCvp += peepLoad * 0.35;
    if (PrpPneumothorax) {
        PddCvp += 10; PddPapS += 8; PddPapD += 6; PddPapM += 7;
    }

    var ntgCe = GetDrugCe(CachedDrugIdx.Nitroglycerin);
    var milCe = GetDrugCe(CachedDrugIdx.Milrinone);
    var furCe = GetDrugCe(CachedDrugIdx.Furosemide);
    var proCe = GetDrugCe(CachedDrugIdx.Protamine);
    PddCvp = Math.max(0, PddCvp - Math.min(3.5, ntgCe * 1.8 + furCe * 1.5));
    var papDelta = Math.min(12, proCe * 6.5) - Math.min(6, ntgCe * 2.5 + milCe * 3.5);
    PddPapS = Math.max(4, PddPapS + papDelta);
    PddPapD = Math.max(2, PddPapD + papDelta * 0.65);
    PddPapM = Math.max(3, PddPapM + papDelta * 0.8);

    if (UserPositionStr == "trend") {
        if (!arrestOrNoPulse) {
            PddAbpS += 6; PddAbpD += 3; PddAbpM += 4;
        }
        PddCvp += 2; PddPapS += 3; PddPapD += 2; PddPapM += 2; PddPapW += 2;
    }
    if (UserPositionStr == "reverseTrend" || UserPositionStr == "sitting") {
        if (!arrestOrNoPulse) {
            PddAbpS = Math.max(20, PddAbpS - 6);
            PddAbpD = Math.max(16, PddAbpD - 3);
            if (PddAbpS < PddAbpD + 6) PddAbpS = PddAbpD + 6;
            PddAbpM = Math.round((PddAbpS + 2 * PddAbpD) / 3);
        }
        PddCvp  = Math.max(0, PddCvp - 2);
        PddPapS = Math.max(4, PddPapS - 3);
        PddPapD = Math.max(2, PddPapD - 2);
        PddPapM = Math.max(3, PddPapM - 2);
        PddPapW = Math.max(1, PddPapW - 2);
    }

    if (UserDoingCprFlag) {
        PddCo = CurrentCase.coMin * 0.7;
    } else if (arrestOrNoPulse) {
        PddCo = 0.05;
    } else {
        var coMod = 1.0
            - Math.min(0.25, PrpMac * 0.08)
            + Math.min(0.15, PrpCalciumLoad * 0.05)
            + Math.min(0.55, inotropeLoad * 0.14)
            - Math.min(0.80, Math.max(0, betaBlockLoad - 0.8) * 0.16);
        coMod = Math.max(0.15, coMod);

        if (peepLoad > 0) {
            var hypovFactor = (volRatio < 0) ? (1.0 + Math.abs(volRatio) * 0.8) : 1.0;
            coMod *= Math.max(0.65, 1.0 - peepLoad * 0.02 * hypovFactor);
        }
        if (PrpPneumothorax) coMod *= 0.48;

        if (CurrentState.rhythm == "Vtach3") {
            coMod *= 0.42;
            PddAbpS = Math.max(45, PddAbpS * 0.62);
            PddAbpD = Math.max(25, PddAbpD * 0.62);
            PddAbpM = Math.round((PddAbpS + 2 * PddAbpD) / 3);
        }
        PddCo = Math.max(0.2, (PddBaseCo + volScale * (PddVolCvp * 0.25)) * coMod);
    }

    // 8. Weight-normalized Insulin, Dextrose50, Albuterol, Succinylcholine, Steroids
    var insCe = GetDrugCe(CachedDrugIdx.Insulin);
    var insInfNorm = GetDrugInfRate(CachedDrugIdx.Insulin) / lbm;
    var d50Ce = GetDrugCe(CachedDrugIdx.Dextrose50);
    var albCe = GetDrugCe(CachedDrugIdx.Albuterol);
    var dexCe = GetDrugCe(CachedDrugIdx.Dexamethasone);
    var succCe = GetDrugCe(CachedDrugIdx.Succinylcholine);

    var gluFactor = Math.max(0.3, PrpGlucose / 200);
    PddDeltaGlucose -= (insCe * 0.56 + insInfNorm * 0.84) * gluFactor * dt;
    PddDeltaGlucose += (d50Ce * 9.8 + dexCe * 0.08 + hydCe * 0.05) * dt;
    if (insCe < 0.002 && insInfNorm === 0 && d50Ce < 0.002) {
        PddDeltaGlucose *= Math.pow(0.999, dt);
    }
    var nextGlu = Math.max(25, Math.min(1200, CurrentState.glucose + PddDeltaGlucose));
    PddDeltaGlucose = nextGlu - CurrentState.glucose;
    PrpGlucose = nextGlu;

    var targetPotShift = -Math.min(1.6, insCe * 5.6 + insInfNorm * 4.2 + albCe * 0.28)
        + Math.min(0.65, succCe * 0.45);
    PddDeltaPot += DtAlpha(dt, 249.5) * (targetPotShift - PddDeltaPot);

    // 9. Fluids, Diuretics, EBL (TXA + Heparin/Protamine), Hct, Lactate, Temp
    for (var fIdx = 0; fIdx <= 1; fIdx++) {
        var ivLine = IvAdmin.Iv[fIdx];
        if (ivLine.fluidStr == IvFluidStr[1])      PddTlr  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[2]) PddTns  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[3]) PddTpl  += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[4]) PddTalb += (ivLine.infusionRate / 3600) * dt;
        else if (ivLine.fluidStr == IvFluidStr[5]) PddTprbc += (ivLine.infusionRate / 3600) * dt;
        ivLine.bolusAmount = 0;
    }
    PddTfluid = PddTlr + PddTns + PddTpl + PddTalb + PddTprbc;

    var manCe = GetDrugCe(CachedDrugIdx.Mannitol);
    var diureticBoost = 1.0 + Math.min(4.0, furCe * 10.5) + Math.min(3.0, manCe * 8.4);
    PddTuo += ((CurrentState.rateUo * diureticBoost) / 60.0) * dt;

    var hepCe = GetDrugCe(CachedDrugIdx.Heparin);
    var unrevHep = Math.max(0, hepCe - proCe * 1.2);
    var txaCe = GetDrugCe(CachedDrugIdx.TranexamicAcid);
    var eblScale = (txaCe > 0.25 ? Math.max(0.50, 1.0 - Math.min(0.50, txaCe * 0.45)) : 1.0)
        * (1.0 + Math.min(0.75, unrevHep * 0.45));
    if (UserSurgeonModeStr == "operating" || (SimState.case && SimState.case.surgicalPhase === "operating")) {
        PddTebl += ((CurrentState.rateEbl * eblScale) / 60.0) * dt;
    }

    var estBloodVol = 70 * lbm;
    var rbcVol = estBloodVol * (CurrentState.hct / 100.0) - PddTebl * (CurrentState.hct / 100.0) + PddTprbc * 0.60;
    var plasmaVol = estBloodVol * (1.0 - CurrentState.hct / 100.0) + 0.25 * (PddTlr + PddTns + PddTpl) + PddTalb + PddTprbc * 0.40 - PddTebl * (1.0 - CurrentState.hct / 100.0);
    PrpHct = Math.max(10, Math.min(65, 100.0 * rbcVol / Math.max(500, rbcVol + plasmaVol)));

    var normalCo = Math.max(1.5, CurrentState.cardiacOutput || 5.0);
    var coDeficit = Math.max(0, (0.65 * normalCo - PddCo) / (0.65 * normalCo));
    var mapDeficit = Math.max(0, (55 - PddAbpM) / 35);
    var hypoxDeficit = (typeof PrpSpO2 === "number" && PrpSpO2 > 0 && PrpSpO2 < 85) ? ((85 - PrpSpO2) / 30) : 0;

    var lactProd = 0;
    if (arrestOrNoPulse) {
        lactProd = UserDoingCprFlag ? 0.012 : 0.028;
    } else {
        lactProd = Math.min(0.025, 0.016 * Math.max(coDeficit, mapDeficit) + 0.010 * hypoxDeficit);
    }

    if (lactProd > 0.0005) {
        PrpLactate = Math.min(20.0, PrpLactate + lactProd * dt);
    } else {
        PrpLactate += DtAlpha(dt, 900) * (1.0 - PrpLactate);
    }

    var mhActive = CurrentState.hiCo2ProdFlag && (danCe < 0.35);

    var tempRate = 0;
    if (PddDoa > 0.5) tempRate -= 0.00025;
    if (mhActive) tempRate += 0.0012;
    if (UserDoingWarmBlanketFlag) tempRate += 0.00045;
    if (UserDoingWarmIvFlag && (PddTfluid > 0)) tempRate += 0.00025;
    if (UserDoingIcePackFlag) tempRate -= 0.00055;
    if (UserDoingIcedIvFlag) tempRate -= 0.00045;
    if (UserDoingIcedLavageFlag) tempRate -= 0.0013;
    PddDeltaTemp = Math.max(-4.0, Math.min(5.0, PddDeltaTemp + tempRate * dt));
    PrpTemperature = Math.max(32.0, Math.min(42.5, CurrentState.temperature + PddDeltaTemp));

    PddTransientEtco2 *= Math.pow(0.97, dt);
}

// ============================================================================
// 5. RESPIRATORY MECHANICS, GAS EXCHANGE & ABG
// ============================================================================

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

function StepPhysiologyResp(dt) {
    if (!CurrentCase || !CurrentState) return;
    dt = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1.0;
    EnsurePhysState();
    EnsureDrugIndexCache();

    var lbm = Math.max(1, CurrentCase.leanBodyMass || 70);
    var gasSpeed = (CurrentCase && CurrentCase.gasTimeScale != null) ? CurrentCase.gasTimeScale : GasTimeScale;
    var airwayReact = Math.max(0.2, Number(CurrentCase.airwayReactivity) || 1.0);
    var vo2Factor = Math.max(0.25, Number(CurrentCase.vo2Factor) || 1.0);
    var macFactor = Number(CurrentCase.macFactor);
    if (!isFinite(macFactor) || macFactor <= 0) macFactor = 1.0;
    if (macFactor === 1.0 && typeof CurrentCase.patientAge === "number" && CurrentCase.patientAge > 0) {
        macFactor = Math.pow(10, -0.00269 * (CurrentCase.patientAge - 40));
    }

    // 1. Airway patency & tube status (cricothyroidotomy is subglottic & bypasses cords)
    if (UserConnectedFlag == false) { UserBreathModeStr = "spontaneous"; }
    if (UserBreathModeStr == "ventilator" && UserAirwayStr != "lma" && UserAirwayStr != "tube") {
        UserBreathModeStr = "spontaneous";
    }
    var isCrico = (UserAirwayStr == "crico");
    if (UserAirwayStr == "none" || UserAirwayStr == "mask" || UserAirwayStr == "lma" || isCrico) {
        PrpTubeStatusStr = "noTube";
    } else if (UserDepthTubeCurrent < CurrentCase.depthCords) {
        PrpTubeStatusStr = "tubeAboveCords";
    } else if ((PrpTubeStatusStr == "tubeInEsophagus" || PrpTubeStatusStr == "tubeAboveCords") && UserDepthTubeCurrent >= CurrentCase.depthCords) {
        PrpTubeStatusStr = "tubeInEsophagus";
    } else if ((PrpTubeStatusStr == "tubeInTrachea" || PrpTubeStatusStr == "tubeInRightMainstem") && UserDepthTubeCurrent > CurrentCase.depthCarina) {
        PrpTubeStatusStr = "tubeInRightMainstem";
    } else {
        PrpTubeStatusStr = "tubeInTrachea";
    }

    var fSpontRr = 1;
    var fSpontTv = 1;
    if (PddNmb > 0.8) {
        fSpontRr = 0; fSpontTv = 0;
    } else if (PddNmb > 0.5) {
        fSpontRr = 1.3; fSpontTv = 0.6;
    }

    var ketMic = GetDrugCe(CachedDrugIdx.Ketamine);
    var dexMic = GetDrugCe(CachedDrugIdx.Dexmedetomidine);
    var respDepress = Math.max(0, PddDoa - 0.6 * ketMic - 0.55 * dexMic);
    if (respDepress > 0.85) {
        fSpontRr = 0; fSpontTv = 0;
    } else if (respDepress > 0.35) {
        var driveScale = 1.0 - (respDepress - 0.35) / 0.5;
        fSpontRr *= Math.max(0.25, 0.35 + 0.65 * driveScale);
        fSpontTv *= Math.max(0.30, 0.40 + 0.60 * driveScale);
    } else if ((PrpArtPco2 || 40) < 39) {
        var hypocapBrake = Math.sqrt(Math.max(0.75, (PrpArtPco2 || 40) / 39.0));
        fSpontRr *= hypocapBrake;
        fSpontTv *= hypocapBrake;
    }

    var co2DriveBoost = Math.max(0, ((PrpArtPco2 || 40) - 42.0) * 0.025);
    var effRespDep = Math.max(0, respDepress - co2DriveBoost);
    var centerDrive = (effRespDep >= 0.95) ? 0 : Math.min(1.0, (0.95 - effRespDep) / 0.60);
    var nmbDrive = (PddNmb >= 0.72) ? 0 : Math.min(1.0, (0.72 - PddNmb) / 0.57);
    var arrestNow = (CurrentState.rhythm == "Asystole1" || CurrentState.rhythm == "Vfib2" || PddHr < 11);
    if (arrestNow) {
        fSpontRr = 0;
        fSpontTv = 0;
    }
    PrpSpontEffort = arrestNow ? 0 : (centerDrive * nmbDrive);

    var fSetTv = 1;
    if (CurrentState.airwayStr == "obstructed" && !isCrico && PrpTubeStatusStr != "tubeInTrachea" && PrpTubeStatusStr != "tubeInRightMainstem") {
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
    if (SimState.case && SimState.case.exposedAllergens && SimState.case.exposedAllergens.length > 0 && CurrentCase.autoAnaphylaxis !== false) {
        var epiTreat = Math.min(1.0, GetDrugCe(CachedDrugIdx.Epinephrine) * 0.8 + GetDrugInfRate(CachedDrugIdx.Epinephrine) / 0.05);
        anaphExtraPip = Math.max(0, 1.0 - epiTreat) * 14;
    }

    var effectiveContPip = CurrentState.contPip + anaphExtraPip;
    if (bronchoLvl > 0.05 && (CurrentState.airwayStr == "restricted" || effectiveContPip > 30)) {
        effectiveContPip = effectiveContPip - bronchoLvl * Math.max(0, effectiveContPip - 26) * 0.65;
        if (CurrentState.airwayStr == "obstructed") {
            fSetTv = Math.min(0.8, fSetTv + bronchoLvl * 0.35);
        }
    }

    var lidoCe = GetDrugCe(CachedDrugIdx.Lidocaine);
    var lidoC1 = (CachedDrugIdx.Lidocaine > 0 && DrugInfo.Drugs[CachedDrugIdx.Lidocaine])
        ? (DrugInfo.Drugs[CachedDrugIdx.Lidocaine].pkC1 || 0)
        : 0;
    var lidoAirwayReady = (lidoCe >= 0.35 || lidoC1 >= 0.60);

    if (SimState.airway.prevAirwayStr === undefined) {
        SimState.airway.prevAirwayStr = UserAirwayStr;
    }
    if (UserAirwayStr === "tube" && SimState.airway.prevAirwayStr !== "tube") {
        if (PddDoa < 0.50 && PddNmb < 0.50 && !lidoAirwayReady) {
            UserAirwayStr = "none";
            PrpTubeStatusStr = "noTube";
            UserDepthTubeCurrent = 0;
            PrpLaryngospasm = 1.0;
            SimState.airway.awakeStimSec = 18;
            RecordComplication("Laryngospasm");
            if (typeof CaseLogStr2 === "string") {
                CaseLogStr2 += "CRISIS: Unmedicated awake intubation triggered severe laryngospasm!\n";
            }
        }
    } else if (UserAirwayStr === "lma" && SimState.airway.prevAirwayStr !== "lma") {
        if (PddDoa < 0.60 && PddNmb < 0.50 && !lidoAirwayReady) {
            UserAirwayStr = "none";
            PrpTubeStatusStr = "noTube";
            PrpLaryngospasm = 0.95;
            SimState.airway.awakeStimSec = 14;
            RecordComplication("Laryngospasm");
            if (typeof CaseLogStr2 === "string") {
                CaseLogStr2 += "CRISIS: Unmedicated awake LMA triggered laryngospasm!\n";
            }
        }
    }
    SimState.airway.prevAirwayStr = UserAirwayStr;

    // Emergence gagging if an oral airway is left in as anesthesia wears off
    if (UserInsertedOralFlag && UserAirwayStr !== "tube" && UserAirwayStr !== "lma" && !isCrico && PddDoa < 0.38 && PddNmb < 0.5 && !lidoAirwayReady) {
        UserInsertedOralFlag = false;
        PrpLaryngospasm = Math.max(PrpLaryngospasm, Math.min(1.0, 0.75 * Math.min(1.35, airwayReact)));
        RecordComplication("Laryngospasm");
        if (typeof CaseLogStr2 === "string") {
            CaseLogStr2 += "Patient gagged on oral airway as anesthesia lightened — airway expelled / laryngospasm!\n";
        }
    }

    if (PrpLaryngospasm > 0) {
        var lidoCalm = Math.min(0.08, lidoCe * 0.06);
        var baseSpasmDecay = ((PddNmb > 0.65 || PddDoa > 1.1) ? 0.18 : 0.0175) + lidoCalm;
        PrpLaryngospasm = Math.max(0, PrpLaryngospasm - (baseSpasmDecay / airwayReact) * dt);
    }
    if (PrpRegurgCooldown > 0) {
        PrpRegurgCooldown = Math.max(0, PrpRegurgCooldown - dt);
    }

    // Soft-tissue upper airway obstruction & procedural adjunct ladder (Head Tilt -> Nasal -> Oral)
    var upperPatency = 1.0;
    if (UserAirwayStr === "none" || UserAirwayStr === "mask") {
        var softObstruct = (PddDoa > 0.35) ? Math.min(0.65, (PddDoa - 0.35) * 0.75) : 0;
        if (UserInsertedOralFlag) softObstruct = 0;
        else if (UserInsertedNasalFlag) softObstruct *= 0.15;
        else if (UserAdjustedHeadFlag) softObstruct *= 0.45;
        upperPatency = 1.0 - softObstruct;
    }
    var subglotticSecured = (PrpTubeStatusStr === "tubeInTrachea" || PrpTubeStatusStr === "tubeInRightMainstem" || isCrico);
    var spasmPatency = subglotticSecured ? 1.0 : (PrpLaryngospasm >= 0.85 ? 0.0 : Math.max(0.05, 1.0 - PrpLaryngospasm * 1.1));
    var airwayPatency = upperPatency * spasmPatency;

    var sputumLvl = Math.max(0, CurrentState.sputumAmount || 0);
    var rmFactor = (PrpTubeStatusStr == "tubeInRightMainstem") ? 1.5 : 1.0;
    var pneumoExtra = PrpPneumothorax ? 18 : 0;
    var rawPipAt10 = rmFactor * effectiveContPip + pneumoExtra + sputumLvl * 5.5 + PrpLaryngospasm * 20 * Math.min(1.5, airwayReact);
    var ieFactor = (UserVentIe === "1:3") ? 0.92 : (UserVentIe === "1:1.5" ? 1.06 : (UserVentIe === "1:1" ? 1.12 : 1.0));

    if (UserBreathModeStr === "spontaneous") {
        UserPeep = UserSpontCpap;
    } else if (UserBreathModeStr === "bagControl") {
        UserPeep = (UserBagApl >= 40) ? Math.round((UserBagApl - 30) * 0.2) : 0;
    } else {
        UserPeep = UserVentPeep;
    }

    var upperSupraglotticObstruct = (!subglotticSecured && CurrentState.airwayStr == "obstructed");

    if (UserVentPausedSec > 0) {
        UserVentPausedSec = Math.max(0, UserVentPausedSec - dt);
        PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0;
        PrpMonPip = UserPeep; PrpMonPeep = UserPeep;
    } else {
        var lmaSealLimit = CurrentCase.lmaSealPressure || 24;

        switch (UserBreathModeStr) {
            case "spontaneous":
                if (UserConnectedFlag && PrpTubeStatusStr == "noTube") {
                    PrpAlvRr = CurrentState.spontRr * fSpontRr;
                    PrpAlvTv = CurrentState.spontTv * fSpontTv * airwayPatency;
                    if (upperSupraglotticObstruct) { PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm); }
                    PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                    PrpMonPip = UserPeep + 2; PrpMonPeep = UserPeep;
                } else if (UserConnectedFlag && PrpTubeStatusStr == "tubeAboveCords") {
                    PrpAlvRr = CurrentState.spontRr * fSpontRr;
                    PrpAlvTv = CurrentState.spontTv * fSpontTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                    }
                    PrpMonRr = 0; PrpMonTv = 0; PrpMonPip = 0; PrpMonPeep = 0;
                } else if (UserConnectedFlag && PrpTubeStatusStr == "tubeInEsophagus") {
                    PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0;
                    PrpMonPip = UserPeep; PrpMonPeep = UserPeep;
                } else if (UserConnectedFlag && (PrpTubeStatusStr == "tubeInRightMainstem" || PrpTubeStatusStr == "tubeInTrachea")) {
                    PrpAlvRr = CurrentState.spontRr * fSpontRr; PrpAlvTv = CurrentState.spontTv * fSpontTv;
                    PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                    PrpMonPip = UserPeep + 2; PrpMonPeep = UserPeep;
                } else {
                    if (PrpTubeStatusStr == "tubeInEsophagus") {
                        PrpAlvRr = 0; PrpAlvTv = 0;
                    } else {
                        PrpAlvRr = CurrentState.spontRr * fSpontRr;
                        PrpAlvTv = CurrentState.spontTv * fSpontTv * airwayPatency;
                        if (upperSupraglotticObstruct) {
                            PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                        }
                    }
                    PrpMonRr = 0; PrpMonTv = 0; PrpMonPip = 0; PrpMonPeep = 0;
                }
                break;

            case "bagControl":
                if (PrpTubeStatusStr == "tubeAboveCords") {
                    PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0; PrpMonPip = 0; PrpMonPeep = 0;
                } else if (PrpTubeStatusStr == "tubeInEsophagus") {
                    var esophBagPip = Math.min(UserBagApl, 1.5 * effectiveContPip * UserBagTv / (10.0 * lbm) + UserPeep);
                    PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = UserBagRr; PrpMonTv = UserBagTv;
                    PrpMonPip = esophBagPip; PrpMonPeep = UserPeep;
                } else {
                    var uncappedBagPip = rawPipAt10 * (UserBagTv / (10.0 * lbm)) + UserPeep + (1.0 - airwayPatency) * 8;
                    var bagTvScale = (uncappedBagPip > UserBagApl)
                        ? (Math.max(2, UserBagApl - UserPeep) / Math.max(2, uncappedBagPip - UserPeep))
                        : 1.0;
                    PrpAlvRr = UserBagRr;
                    PrpAlvTv = UserBagTv * fSetTv * bagTvScale * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                    }
                    PrpMonPip = Math.min(UserBagApl, uncappedBagPip);
                    PrpMonPeep = UserPeep;
                    if (UserAirwayStr === "lma" && PrpMonPip > lmaSealLimit) {
                        var lmaBagLeak = Math.max(0.25, lmaSealLimit / PrpMonPip);
                        PrpAlvTv *= lmaBagLeak;
                        PrpMonPip = lmaSealLimit + (PrpMonPip - lmaSealLimit) * 0.25;
                    }
                    PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                }
                break;

            case "ventilator":
                if (PrpTubeStatusStr == "tubeAboveCords") {
                    PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0; PrpMonPip = 0; PrpMonPeep = 0;
                } else if (PrpTubeStatusStr == "tubeInEsophagus") {
                    PrpAlvRr = 0; PrpAlvTv = 0;
                    PrpMonRr = (UserVentSubMode === "PSV") ? (UserApneaBackup ? 10 : 0) : UserVentRr;
                    PrpMonTv = (UserVentSubMode === "VC-CMV") ? UserVentTv : (6 * lbm);
                    PrpMonPip = (UserVentSubMode === "VC-CMV")
                        ? (1.5 * effectiveContPip * UserVentTv / (10.0 * lbm) + UserPeep)
                        : (UserPeep + (UserVentSubMode === "PC-CMV" ? UserVentPinsp : UserVentPs));
                    PrpMonPeep = UserPeep;
                } else if (UserVentSubMode === "PC-CMV") {
                    var pcTv = (UserVentPinsp / Math.max(10, rawPipAt10)) * (10.0 * lbm) * ieFactor;
                    PrpAlvRr = UserVentRr;
                    PrpAlvTv = pcTv * fSetTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                    }
                    PrpMonPip = UserPeep + UserVentPinsp;
                    PrpMonPeep = UserPeep;
                    if (UserAirwayStr === "lma" && PrpMonPip > lmaSealLimit) {
                        PrpAlvTv *= Math.max(0.25, lmaSealLimit / PrpMonPip);
                        PrpMonPip = lmaSealLimit + (PrpMonPip - lmaSealLimit) * 0.25;
                    }
                    PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                } else if (UserVentSubMode === "PSV") {
                    if (PrpSpontEffort > 0.08) {
                        var effRr = Math.max(6, CurrentState.spontRr * (0.5 + 0.5 * PrpSpontEffort));
                        var baseSpont = CurrentState.spontTv * (0.4 + 0.6 * PrpSpontEffort);
                        var psBoost = (UserVentPs / Math.max(10, rawPipAt10)) * (7.5 * lbm);
                        var spontWeight = 1.0 - 0.45 * Math.min(1.0, UserVentPs / 10.0);
                        PrpAlvRr = effRr;
                        PrpAlvTv = Math.min(14 * lbm, (baseSpont * spontWeight + psBoost) * fSetTv * airwayPatency);
                        if (upperSupraglotticObstruct) {
                            PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                        }
                        PrpMonPip = UserPeep + UserVentPs;
                        PrpMonPeep = UserPeep;
                        if (UserAirwayStr === "lma" && PrpMonPip > lmaSealLimit) {
                            PrpAlvTv *= Math.max(0.25, lmaSealLimit / PrpMonPip);
                            PrpMonPip = lmaSealLimit + (PrpMonPip - lmaSealLimit) * 0.25;
                        }
                        PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                    } else if (UserApneaBackup) {
                        var bkTv = (Math.max(12, UserVentPs) / Math.max(10, rawPipAt10)) * (9.0 * lbm);
                        PrpAlvRr = 10;
                        PrpAlvTv = bkTv * fSetTv * airwayPatency;
                        if (upperSupraglotticObstruct) {
                            PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                        }
                        PrpMonPip = UserPeep + Math.max(12, UserVentPs);
                        PrpMonPeep = UserPeep;
                        if (UserAirwayStr === "lma" && PrpMonPip > lmaSealLimit) {
                            PrpAlvTv *= Math.max(0.25, lmaSealLimit / PrpMonPip);
                            PrpMonPip = lmaSealLimit + (PrpMonPip - lmaSealLimit) * 0.25;
                        }
                        PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                    } else {
                        PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0;
                        PrpMonPip = UserPeep; PrpMonPeep = UserPeep;
                    }
                } else {
                    PrpAlvRr = UserVentRr;
                    PrpAlvTv = UserVentTv * fSetTv * airwayPatency;
                    if (upperSupraglotticObstruct) {
                        PrpAlvTv = Math.min(PrpAlvTv, 1.9 * lbm);
                    }
                    PrpMonPip = rawPipAt10 * (UserVentTv / (10.0 * lbm)) * ieFactor + UserPeep + (1.0 - airwayPatency) * 8;
                    PrpMonPeep = UserPeep;
                    if (UserAirwayStr === "lma" && PrpMonPip > lmaSealLimit) {
                        PrpAlvTv *= Math.max(0.25, lmaSealLimit / PrpMonPip);
                        PrpMonPip = lmaSealLimit + (PrpMonPip - lmaSealLimit) * 0.25;
                    }
                    PrpMonRr = PrpAlvRr; PrpMonTv = PrpAlvTv;
                }
                break;
        }
    }

    var fault = (SimState && SimState.vent) ? SimState.vent.circuitFault : null;
    if (fault === "disconnect" && UserConnectedFlag) {
        PrpAlvRr = 0; PrpAlvTv = 0; PrpMonRr = 0; PrpMonTv = 0;
        PrpMonPip = 0; PrpMonPeep = 0;
    }

    // Full-stomach passive regurgitation if positive-pressure mask ventilation exceeds 20 cmH2O without Cricoid Pressure
    var isFullStomach = Boolean(CurrentState.fullStomach || CurrentCase.fullStomach);
    if (isFullStomach && !UserDoingCricoidFlag && PrpRegurgCooldown <= 0 &&
        UserConnectedFlag && fault !== "disconnect" && UserVentPausedSec <= 0 &&
        (UserAirwayStr === "none" || UserAirwayStr === "mask" || UserAirwayStr === "lma") &&
        UserBreathModeStr === "bagControl" && PrpMonPip > 20 && PrpMonRr > 0) {
        PrpRegurgCooldown = 45;
        PrpAspirated = true;
        RecordComplication("Aspiration");
        CurrentState.sputumAmount = 2;
        CurrentState.contPip = Math.max(CurrentState.contPip || 24, 36);
        CurrentState.sat20 = Math.min(CurrentState.sat20, 82);
        CurrentState.sat40 = Math.min(CurrentState.sat40, 88);
        CurrentState.sat100 = Math.min(CurrentState.sat100, 93);
        CurrentState.breathSoundsMsg = "Coarse rhonchi and crackles (aspiration!).";
        if (typeof CaseLogStr2 === "string") {
            CaseLogStr2 += "ASPIRATION ALERT: Gastric regurgitation during unguarded mask ventilation! Apply cricoid pressure, suction airway, and secure ETT.\n";
        }
    }

    var circuitToLungs = Boolean(
        UserConnectedFlag &&
        fault !== "disconnect" &&
        PrpTubeStatusStr !== "tubeAboveCords" &&
        PrpTubeStatusStr !== "tubeInEsophagus"
    );
    var effPeep = circuitToLungs ? UserPeep : 0;
    SimState.resp.effectivePeep = effPeep;

    // Barotrauma / Volutrauma -> Tension Pneumothorax & Chest Tube Decompression
    if (PrpPneumothorax && UserInsertedChestTubeFlag) {
        PrpPneumothorax = false;
        PrpBaroStrain = 0;
        if (PrePneumoBreathMsg) { CurrentState.breathSoundsMsg = PrePneumoBreathMsg; }
        if (typeof CaseLogStr2 === "string") {
            CaseLogStr2 += "Chest tube decompressed tension pneumothorax — hemodynamics and oxygenation recovering.\n";
        }
    }

    if (circuitToLungs && UserBreathModeStr !== "spontaneous" && UserVentPausedSec <= 0 && !UserInsertedChestTubeFlag && PrpAlvTv > 0) {
        var tvPerKg = PrpAlvTv / lbm;
        var pipLimit = CurrentState.pipBaroLimit || CurrentCase.pipBaroLimit || 40;
        var peepLimit = CurrentState.peepBaroLimit || CurrentCase.peepBaroLimit || 12;
        var pipExcess = Math.max(0, PrpMonPip - pipLimit);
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
            PrePneumoBreathMsg = CurrentState.breathSoundsMsg || "";
            CurrentState.breathSoundsMsg = "Absent breath sounds on one side with hyperresonance (tension pneumothorax!).";
            if (typeof CaseLogStr2 === "string") {
                CaseLogStr2 += "BAROTRAUMA ALERT: High airway pressure/volume caused a Tension Pneumothorax! Lower TV/PEEP and insert a Chest Tube (Surgeon tab).\n";
            }
        }
    } else {
        PrpBaroStrain += DtAlpha(dt, 15.0) * (0 - PrpBaroStrain);
    }

    PrpMv += DtAlpha(dt, 19.5) * (PrpAlvRr * PrpAlvTv - PrpMv);

    // 2. Circle System + Eger Multi-Compartment Gas Model
    var gs = GasState;
    if (!gs || !gs.vrg) {
        gs = CreateDefaultGasModelState();
        GasState = gs;
    }

    PrpTotalFlow = UserO2Flow + UserAirFlow + UserN2OFlow;
    var fgf = PrpTotalFlow;
    var fgO2  = (fgf > 0.05) ? (100 * (UserO2Flow + 0.21 * UserAirFlow) / fgf) : 21.0;
    var fgN2O = (fgf > 0.05) ? (100 * UserN2OFlow / fgf) : 0.0;

    var vapFlowWt = (fault === "vaporizerEmpty")
        ? 0
        : Math.min(1.0, fgf / 0.35);
    var fgDes = (UserVaporizerStr == "Desflurane")  ? UserVaporizerAmount * vapFlowWt : 0;
    var fgIso = (UserVaporizerStr == "Isoflurane")  ? UserVaporizerAmount * vapFlowWt : 0;
    var fgSev = (UserVaporizerStr == "Sevoflurane") ? UserVaporizerAmount * vapFlowWt : 0;
    var fgEnf = (UserVaporizerStr == "Enflurane")   ? UserVaporizerAmount * vapFlowWt : 0;
    var fgHal = (UserVaporizerStr == "Halothane")   ? UserVaporizerAmount * vapFlowWt : 0;

    var vapCodeMap = { Desflurane: "DSF", Isoflurane: "ISF", Sevoflurane: "SEV", Enflurane: "ENF", Halothane: "HAL" };
    if (vapCodeMap[UserVaporizerStr]) UserVapStr = vapCodeMap[UserVaporizerStr];

    var baseAnatDsp = (lbm < 20)
        ? (1.6 * lbm)
        : ((lbm < 45) ? (1.8 * lbm) : Math.max((CurrentCase.volAnDsp || 80), 1.8 * lbm));
    var maskDsp = (UserAirwayStr === "mask") ? Math.min(30, 0.4 * lbm) : 0;
    var deadSpace = baseAnatDsp + maskDsp;
    var vaLmin = (PrpAlvTv > deadSpace && PrpAlvRr > 0)
        ? Math.max(0, (PrpAlvTv - deadSpace) * PrpAlvRr / 1000.0)
        : 0;
    if (PrpTubeStatusStr == "tubeInRightMainstem") { vaLmin *= 0.85; }

    var vCirc = 5.5;
    var frc = Math.max(1.0, 0.036 * lbm);
    var isArrest = (CurrentState.rhythm == "Asystole1" || CurrentState.rhythm == "Vfib2" || PddHr < 11 || PddCo < 0.3);
    var coLmin = isArrest ? (UserDoingCprFlag ? PddCo : 0.05) : Math.max(0.5, PddCo);

    var danCe = GetDrugCe(CachedDrugIdx.Dantrolene);
    var metScale = (CurrentState.hiCo2ProdFlag && danCe < 0.35) ? 2.5 : 1.0;
    var pedMetBoost = (lbm < 45) ? (1.0 + (45 - lbm) * 0.011) : 1.0;
    var vo2Lmin = (0.0035 * lbm) * metScale * pedMetBoost * vo2Factor;
    var vco2MlMin = (3.1 * lbm) * metScale * pedMetBoost * vo2Factor;

    var subSteps = 4;
    var h = (dt * gasSpeed) / subSteps;
    var agentKeys = ["Des", "Iso", "Sev", "Enf", "Hal", "N2O"];
    var fgMap = { Des: fgDes, Iso: fgIso, Sev: fgSev, Enf: fgEnf, Hal: fgHal, N2O: fgN2O };

    var n2oGradient = Math.max(0, (gs.circN2O - gs.alvN2O) / 100.0);
    var secondGasBoost = 1.0 + 0.18 * n2oGradient;

    for (var s = 0; s < subSteps; s++) {
        var isFlushing = (typeof UserO2FlushSec === "number" && UserO2FlushSec > 0);
        var flushSec = isFlushing ? (30.0 / 60.0) : 0;
        var effFgf = (UserVentPausedSec > 0) ? 0 : fgf;
        var rebreatheSec = (circuitToLungs && !(UserVentPausedSec > 0)) ? Math.max(0, (vaLmin - effFgf) / 60.0) : 0;
        var fgSec = effFgf / 60.0;

        var ambientLeakSec = (UserVentPausedSec <= 0 && effFgf < 0.25)
            ? ((UserAirwayStr === "mask" || UserAirwayStr === "none" ? 0.50 : 0.20) / 60.0)
            : 0;
        var dCircO2 = (fgSec * (fgO2 - gs.circO2) + flushSec * (100.0 - gs.circO2) + rebreatheSec * (gs.alvO2 - gs.circO2) + ambientLeakSec * (21.0 - gs.circO2)) / vCirc;
        gs.circO2 = Math.max(4.0, Math.min(100.0, gs.circO2 + dCircO2 * h));

        var inspO2 = circuitToLungs ? gs.circO2 : 21.0;
        var vaSec = vaLmin / 60.0;
        var apneicO2 = (circuitToLungs && !(UserVentPausedSec > 0) && vaSec == 0 && UserO2Flow >= 4.0)
            ? (vo2Lmin / 60.0) * 0.45
            : 0;
        var o2ConsumePct = isArrest ? 0 : (((vo2Lmin / 60.0) - apneicO2) * 100.0 / frc);
        var dAlvO2 = (vaSec * (inspO2 - gs.alvO2) / frc) - o2ConsumePct;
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
            var uptake = (coLmin / 60.0) * p.lambdaBG * (alv - ven);
            var effVa = vaSec * (ag === "N2O" ? 1.0 : secondGasBoost);

            var dAlv = (effVa * (inspAg - alv) - uptake) / frc;
            gs[aKey] = Math.max(0, Math.min(100, alv + dAlv * h));

            var coRatio = coLmin / 5.0;
            gs.vrg[ag]  += (0.011 / p.lambdaBrB) * coRatio * (gs[aKey] - vrgVal) * h;
            gs.musc[ag] += 0.0012 * coRatio * (gs[aKey] - muscVal) * h;
            gs.fat[ag]  += 0.00004 * coRatio * (gs[aKey] - fatVal) * h;
        }
    }

    if (typeof UserO2FlushSec === "number" && UserO2FlushSec > 0) {
        UserO2FlushSec = Math.max(0, UserO2FlushSec - dt);
    }

    PrpAlvO2  = gs.alvO2;
    PrpAlvN2O = gs.alvN2O;
    PrpAlvDes = gs.alvDes;
    PrpAlvIso = gs.alvIso;
    PrpAlvSev = gs.alvSev;
    PrpAlvEnf = gs.alvEnf;
    PrpAlvHal = gs.alvHal;

    var apneaLimitSec = (typeof GetAlarmLimits === "function")
        ? (GetAlarmLimits().apneaSec || 10)
        : ((CurrentCase.patientCategory === "pediatric" || CurrentCase.patientCategory === "neonatal" || lbm < 40) ? 5 : 10);

    var respState = SimState.resp;
    if (PrpMonRr > 0 && PrpMonTv > 0) {
        respState.pendingMonRr = PrpMonRr;
        respState.pendingMonTv = PrpMonTv;
        respState.pendingMonPip = PrpMonPip;
        respState.pendingMonPeep = PrpMonPeep;
    }

    var activeBreath = Boolean(circuitToLungs && PrpAlvRr > 0 && PrpAlvTv > 0 && PrpMonRr > 0 && PrpMonTv > 0 && UserVentPausedSec <= 0);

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

    if (UserConnectedFlag && fault !== "disconnect") {
        PrpFiO2  = gs.circO2;
        PrpFiN2O = gs.circN2O;
        PrpFiDes = gs.circDes;
        PrpFiIso = gs.circIso;
        PrpFiSev = gs.circSev;
        PrpFiEnf = gs.circEnf;
        PrpFiHal = gs.circHal;
        PrpFiAgt = PrpFiDes + PrpFiIso + PrpFiSev + PrpFiEnf + PrpFiHal;

        if (activeBreath) {
            respState.agmNoBreathSec = 0;
            respState.agmExpiredValid = Boolean(respState.agmHasValidBreath);

            respState.pendingFeO2 = PrpAlvO2;
            respState.pendingFeAgt = PrpAlvDes + PrpAlvIso + PrpAlvSev + PrpAlvEnf + PrpAlvHal;
            PrpFeN2O = PrpAlvN2O;
            PrpFeDes = PrpAlvDes;
            PrpFeIso = PrpAlvIso;
            PrpFeSev = PrpAlvSev;
            PrpFeEnf = PrpAlvEnf;
            PrpFeHal = PrpAlvHal;

            if (!respState.agmHasValidBreath) {
                PrpFeO2 = respState.pendingFeO2;
                PrpFeAgt = respState.pendingFeAgt;
                PrpMac = respState.pendingMac;
            }
        } else if (UserVentPausedSec > 0) {
            respState.agmNoBreathSec = 0;
            respState.agmExpiredValid = false;
            PrpFeO2 = respState.agmHoldFeO2;
            PrpFeAgt = respState.agmHoldFeAgt;
            PrpFeN2O = 0; PrpFeDes = 0; PrpFeIso = 0; PrpFeSev = 0; PrpFeEnf = 0; PrpFeHal = 0;
        } else {
            respState.agmNoBreathSec += dt;
            if (respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
                respState.agmExpiredValid = true;
                PrpFeO2 = respState.agmHoldFeO2;
                PrpFeAgt = respState.agmHoldFeAgt;
            } else {
                respState.agmExpiredValid = false;
                respState.agmHasValidBreath = false;
                respState.latchedMonRr = 0;
                respState.latchedMonTv = 0;
                respState.latchedMonPip = effPeep;
                respState.latchedMonPeep = effPeep;
                PrpMonRr = 0;
                PrpMonTv = 0;
                PrpMonPip = effPeep;
                PrpMonPeep = effPeep;
                PrpFeO2 = respState.agmHoldFeO2;
                PrpFeAgt = respState.agmHoldFeAgt;
            }
            PrpFeN2O = 0; PrpFeDes = 0; PrpFeIso = 0; PrpFeSev = 0; PrpFeEnf = 0; PrpFeHal = 0;
        }
    } else {
        respState.agmHasValidBreath = false;
        respState.agmNoBreathSec = 0;
        respState.agmExpiredValid = false;
        respState.pendingFeO2 = 21;
        respState.pendingFeAgt = 0;
        respState.pendingEtCO2 = 0;
        PrpFiO2  = 21; PrpFeO2  = 21;
        PrpFiN2O = 0;  PrpFeN2O = 0;
        PrpFiDes = 0;  PrpFiIso = 0; PrpFiSev = 0; PrpFiEnf = 0; PrpFiHal = 0;
        PrpFeDes = 0;  PrpFeIso = 0; PrpFeSev = 0; PrpFeEnf = 0; PrpFeHal = 0;
        PrpFiAgt = 0;  PrpFeAgt = 0;
        PrpMac = respState.pendingMac;
    }

    // 3. CO2 Mass Balance & ABG
    var minVaLmin = Math.max(0.08, 0.015 * lbm);
    if (vaLmin >= minVaLmin && !isArrest) {
        var targetPco2 = Math.max(18.0, Math.min(85.0, (0.863 * vco2MlMin) / vaLmin));
        var co2Tau = Math.max(45.0, 150.0 / Math.max(1.0, gasSpeed));
        PrpArtPco2 += DtAlpha(dt, co2Tau) * (targetPco2 - PrpArtPco2);
    } else {
        PrpArtPco2 = Math.min(95.0, PrpArtPco2 + 0.065 * metScale * gasSpeed * dt);
    }

    var fullPlateauTv = Math.max(2.2 * deadSpace, 3.5 * lbm);
    if (CurrentState.airwayStr == "obstructed" || airwayPatency < 0.65 || PrpAlvTv < fullPlateauTv) {
        PrpRespWaveStr = "hump";
    } else if (CurrentState.airwayStr == "restricted" && bronchoLvl < 0.65) {
        PrpRespWaveStr = "slant";
    } else {
        PrpRespWaveStr = "nl";
    }

    var targetEtCO2;
    if (UserConnectedFlag == false || PrpAlvRr == 0 || PrpAlvTv == 0 || PrpMonRr == 0 || PrpMonTv == 0) {
        targetEtCO2 = 0;
    } else if (PddCo / (CurrentCase.coMin || 1.2) < 0.5) {
        targetEtCO2 = 0;
    } else {
        var baseEtCO2 = Math.max(0, PrpArtPco2 - 4.0);
        if (PddCo / (CurrentCase.coMin || 1.2) < 0.75) {
            baseEtCO2 *= 0.5;
        } else if (PddCo / (CurrentCase.coMin || 1.2) < 1.0) {
            baseEtCO2 *= 0.75;
        }
        if (PrpRespWaveStr == "hump") {
            var effAlvSample = Math.max(0, PrpMonTv - 0.5 * deadSpace);
            var fullAlvSample = Math.max(15, fullPlateauTv - 0.5 * deadSpace);
            var alvEmptyRatio = Math.min(0.92, Math.max(0.08, effAlvSample / fullAlvSample));
            targetEtCO2 = baseEtCO2 * alvEmptyRatio;
        } else {
            targetEtCO2 = baseEtCO2;
        }
    }

    if (targetEtCO2 > 2 && PddTransientEtco2 > 0.1) {
        targetEtCO2 += PddTransientEtco2;
    }

    if (activeBreath) {
        if (respState.pendingEtCO2 < 5 && targetEtCO2 > 10) {
            respState.pendingEtCO2 = targetEtCO2;
        } else {
            respState.pendingEtCO2 += DtAlpha(dt, 3.48) * (targetEtCO2 - respState.pendingEtCO2);
        }
        if (!respState.agmHasValidBreath) {
            PrpEtCO2 = respState.pendingEtCO2;
            respState.agmHoldEtCO2 = PrpEtCO2;
        }
    } else if (UserConnectedFlag && fault !== "disconnect" && UserVentPausedSec <= 0 && respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
        PrpEtCO2 = respState.agmHoldEtCO2;
    } else {
        respState.pendingEtCO2 = 0;
        PrpEtCO2 = 0;
    }

    if (fault === "exhaustedAbsorbent" && circuitToLungs && !isArrest) {
        PrpArtPco2 = Math.min(95.0, PrpArtPco2 + 0.14 * gasSpeed * dt);
    }

    PddAddedBicarb *= Math.pow(0.999, dt);
    var lactateAcidLoad = Math.max(0, (isFinite(PrpLactate) ? PrpLactate : 1.0) - 1.2);
    var nsAcidLoad = Math.min(4.0, 0.75 * (PddTns / 1000.0));
    var plBuffer = (CurrentState.baseBicarb - lactateAcidLoad - nsAcidLoad < 23.0)
        ? Math.min(2.5, 0.5 * (PddTpl / 1000.0))
        : 0;
    var pco2Shift = (PrpArtPco2 > 40) ? (0.05 * (PrpArtPco2 - 40.0)) : (-0.1 * (40.0 - PrpArtPco2));
    PrpArtBicarb = Math.max(5.0, CurrentState.baseBicarb + PddAddedBicarb - lactateAcidLoad - nsAcidLoad + plBuffer + pco2Shift);
    PrpArtPh = 6.1 + Math.log(PrpArtBicarb / (0.03 * PrpArtPco2)) / 2.303;
    PrpBaseExcess = (PrpArtBicarb - 24.4) + 14.8 * (PrpArtPh - 7.40);

    // 4. Shunt-Coupled PaO2 & Severinghaus SpO2
    var pao2Alv = Math.max(20, (PrpAlvO2 / 100.0) * 713.0);
    var aaDrop = 10.0 + 0.08 * Math.max(0, pao2Alv - 100.0) + Math.max(0, CurrentState.sputumAmount || 0) * 18.0;
    if (PrpTubeStatusStr == "tubeInRightMainstem") {
        aaDrop += pao2Alv * 0.35;
    } else if (effPeep > 0) {
        aaDrop = Math.max(4.0, aaDrop - effPeep * 1.2);
    }
    if (PrpPneumothorax) {
        aaDrop += pao2Alv * 0.42;
    }

    var targetPaO2 = Math.max(22, pao2Alv - aaDrop);

    var tmpFi = circuitToLungs ? PrpFiO2 : 21;
    var stateCeil;
    if (tmpFi < 20) stateCeil = 40 + (CurrentState.sat20 - 40) * tmpFi / 20;
    else if (tmpFi < 40) stateCeil = CurrentState.sat20 + (CurrentState.sat40 - CurrentState.sat20) * (tmpFi - 20) / 20;
    else stateCeil = CurrentState.sat40 + (CurrentState.sat100 - CurrentState.sat40) * (tmpFi - 40) / 60;

    if (effPeep > 0 && PrpTubeStatusStr != "tubeInRightMainstem" && stateCeil < 99) {
        var peepGain = CurrentState.peepBenefit || CurrentCase.peepBenefit || 1.0;
        stateCeil = Math.min(99, stateCeil + Math.min(14.0, effPeep * 0.3 * peepGain));
    }

    if (PrpPneumothorax) {
        stateCeil = Math.min(stateCeil, 84);
    }

    if (stateCeil < 96) {
        var shuntPo2Ceil = InvertSeveringhausPo2(stateCeil, PrpArtPh, PrpTemperature);
        targetPaO2 = Math.min(targetPaO2, shuntPo2Ceil);
    }

    PrpArtPo2 += DtAlpha(dt, 4.48) * (targetPaO2 - PrpArtPo2);
    var curveSpO2 = SeveringhausSpO2(PrpArtPo2, PrpArtPh, PrpTemperature);
    PrpSpO2 = Math.max(40, Math.min(100, PrpSpO2 + DtAlpha(dt, 5.04) * (curveSpO2 - PrpSpO2)));

    PrpPotassium = Math.max(1.5, CurrentState.basePot + 0.03 * (PrpArtPco2 - 40.0) + PddDeltaPot);

    if (UserConnectedFlag && fault !== "disconnect" && UserVentPausedSec <= 0 &&
        respState.agmHasValidBreath && respState.agmNoBreathSec < apneaLimitSec) {
        PrpMonRr = respState.latchedMonRr !== undefined ? respState.latchedMonRr : PrpMonRr;
        PrpMonTv = respState.latchedMonTv !== undefined ? respState.latchedMonTv : PrpMonTv;
        PrpMonPip = respState.latchedMonPip !== undefined ? respState.latchedMonPip : PrpMonPip;
        PrpMonPeep = respState.latchedMonPeep !== undefined ? respState.latchedMonPeep : PrpMonPeep;
    }
}

function LatchBreathSpiro() {
    if (!SimState || !SimState.resp) return;
    var r = SimState.resp;
    var rr = r.pendingMonRr || 0;
    var tv = r.pendingMonTv || 0;
    if (UserBreathModeStr == "spontaneous" && rr > 3 && tv > 50) {
        rr = Math.max(1, rr + Math.sin(PddPhysPhase * 0.21) * 0.6);
        tv = Math.max(20, tv + Math.sin(PddPhysPhase * 0.37) * 12);
    }
    r.latchedMonRr = rr;
    r.latchedMonTv = tv;
    r.latchedMonPip = r.pendingMonPip || 0;
    r.latchedMonPeep = r.pendingMonPeep || 0;
    PrpMonRr = rr;
    PrpMonTv = tv;
    PrpMonPip = r.latchedMonPip;
    PrpMonPeep = r.latchedMonPeep;
}

function LatchBreathAgm() {
    if (!SimState || !SimState.resp) return;
    var r = SimState.resp;
    r.agmHasValidBreath = true;
    r.agmExpiredValid = true;
    r.agmNoBreathSec = 0;

    PrpEtCO2 = r.pendingEtCO2 || 0;
    PrpFeO2 = r.pendingFeO2 || 21;
    PrpFeAgt = r.pendingFeAgt || 0;
    PrpMac = r.pendingMac || 0;

    r.agmHoldEtCO2 = PrpEtCO2;
    r.agmHoldFeO2 = PrpFeO2;
    r.agmHoldFeAgt = PrpFeAgt;
    LatchBreathSpiro();
}

// ============================================================================
// 6. DEBUG SNAPSHOTS
// ============================================================================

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
        FGF_Lmin: +(PrpTotalFlow.toFixed(2)),
        FiO2: +(PrpFiO2.toFixed(1)),
        AlvO2: +(PrpAlvO2.toFixed(1)),
        PaO2: +(PrpArtPo2.toFixed(0)),
        SpO2: +(PrpSpO2.toFixed(1)),
        PaCO2: +(PrpArtPco2.toFixed(1)),
        EtCO2: +(PrpEtCO2.toFixed(1)),
        BrainMAC: +(PrpMac.toFixed(2)),
        Des_Alv_VRG: gs.alvDes.toFixed(2) + " / " + gs.vrg.Des.toFixed(2),
        Sev_Alv_VRG: gs.alvSev.toFixed(2) + " / " + gs.vrg.Sev.toFixed(2),
        Iso_Alv_VRG: gs.alvIso.toFixed(2) + " / " + gs.vrg.Iso.toFixed(2)
    };
}