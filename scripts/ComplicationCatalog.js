"use strict";


// COMPLICATION CATALOG FOR CAREER MODE & DYNAMIC CRISIS DIRECTOR


function CcDrugCe(name) {
    try {
        var idx = ConvertDrugKeyToIndex(name);
        return (DrugInfo.Drugs[idx] && DrugInfo.Drugs[idx].pkCe) ? DrugInfo.Drugs[idx].pkCe : 0;
    } catch (e) {
        return 0;
    }
}

function CcDrugActive(name, minCe) {
    try {
        var idx = ConvertDrugKeyToIndex(name);
        var d = DrugInfo.Drugs[idx];
        if (!d) return false;
        return Boolean((d.pkCe || 0) >= (minCe || 0.05) || d.adminBolusFlag || d.adminInfusionFlag);
    } catch (e) {
        return false;
    }
}

function CcSaveState(inst, keys) {
    if (!inst.saved) inst.saved = {};
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (inst.saved[k] === undefined && SimState.case.currentState) {
            inst.saved[k] = SimState.case.currentState[k];
        }
    }
}

function CcRestoreState(inst) {
    if (!inst.saved || !SimState.case.currentState) return;
    for (var k in inst.saved) {
        if (Object.prototype.hasOwnProperty.call(inst.saved, k)) {
            SimState.case.currentState[k] = inst.saved[k];
        }
    }
}

/**
 * Returns the active patient lean body mass clamped to a neonatal-safe floor.
 * @returns {number} Weight in kg.
 */
function CcPatientWeight() {
    return Math.max(3, (SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70);
}

/**
 * Returns the age-appropriate minimum acceptable MAP target in mmHg.
 * @returns {number} MAP target in mmHg.
 */
function CcMinMapForPatient() {
    var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
    if (cat === "neonatal") return 38;
    if (cat === "pediatric") return 46;
    return 60;
}

/**
 * Scales an adult fluid volume threshold proportionally to patient lean body mass.
 * @param {number} adultMl Adult reference volume in mL.
 * @returns {number} Weight-scaled volume in mL.
 */
function CcFluidScaled(adultMl) {
    return Math.max(20, Math.round(adultMl * (CcPatientWeight() / 70)));
}

/**
 * Applies a proportional blood pressure drop to CurrentState baselines and records original values.
 * @param {object} inst Active complication instance.
 * @param {number} sbpDropFrac Fractional reduction in systolic pressure (0 to 0.7).
 * @param {number} dbpDropFrac Fractional reduction in diastolic pressure (0 to 0.7).
 */
function CcDropBp(inst, sbpDropFrac, dbpDropFrac) {
    CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
    var sFloor = Math.max(38, Math.round(inst.saved.baseAbpS * 0.45));
    var dFloor = Math.max(22, Math.round(inst.saved.baseAbpD * 0.45));
    SimState.case.currentState.baseAbpS = Math.max(sFloor, Math.round(SimState.case.currentState.baseAbpS * (1 - sbpDropFrac)));
    SimState.case.currentState.baseAbpD = Math.max(dFloor, Math.round(SimState.case.currentState.baseAbpD * (1 - dbpDropFrac)));
    SimState.case.currentState.baseAbpM = Math.round((SimState.case.currentState.baseAbpS + 2 * SimState.case.currentState.baseAbpD) / 3);
}

/**
 * Ramps CurrentState blood pressure back toward its saved baseline, scaled to patient size.
 * @param {object} inst Active complication instance.
 * @param {number} dt Elapsed step in seconds.
 * @param {number} rateS Adult systolic recovery rate in mmHg/s.
 * @param {number} rateD Adult diastolic recovery rate in mmHg/s.
 */
function CcRecoverBp(inst, dt, rateS, rateD) {
    if (!inst.saved) return;
    var scale = Math.max(0.5, (inst.saved.baseAbpS || 110) / 115);
    SimState.case.currentState.baseAbpS = Math.min(inst.saved.baseAbpS, SimState.case.currentState.baseAbpS + rateS * scale * dt);
    SimState.case.currentState.baseAbpD = Math.min(inst.saved.baseAbpD, SimState.case.currentState.baseAbpD + rateD * scale * dt);
    SimState.case.currentState.baseAbpM = Math.round((SimState.case.currentState.baseAbpS + 2 * SimState.case.currentState.baseAbpD) / 3);
}

/**
 * Raises CurrentState baseline heart rate and spRate, clamped to an age-appropriate ceiling.
 * @param {object} inst Active complication instance.
 * @param {number} deltaHr Heart rate increase in bpm.
 */
function CcRaiseHr(inst, deltaHr) {
    CcSaveState(inst, ["baseHr", "spRate"]);
    var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
    var maxHr = (cat === "neonatal") ? 195 : ((cat === "pediatric") ? 175 : 160);
    SimState.case.currentState.baseHr = Math.min(maxHr, SimState.case.currentState.baseHr + deltaHr);
    SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
}

/**
 * Scales an adult peak inspiratory pressure target for neonatal and pediatric patients.
 * @param {number} adultTarget Adult peak airway pressure target in cmH2O.
 * @returns {number} Age-scaled peak airway pressure target in cmH2O.
 */
function CcScaledPip(adultTarget) {
    var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
    var basePip = (SimState.case.currentState && SimState.case.currentState.contPip) ? SimState.case.currentState.contPip : 20;
    if (cat === "neonatal") {
        return Math.min(30, Math.max(basePip + 10, adultTarget - 8));
    }
    if (cat === "pediatric") {
        return Math.min(34, Math.max(basePip + 12, adultTarget - 4));
    }
    return adultTarget;
}

/**
 * Scales an adult pulmonary artery pressure increment for neonatal and pediatric patients.
 * @param {number} adultDelta Adult PAP pressure increment in mmHg.
 * @returns {number} Age-scaled PAP pressure increment in mmHg.
 */
function CcScaledPapDelta(adultDelta) {
    var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
    if (cat === "neonatal") return Math.round(adultDelta * 0.55);
    if (cat === "pediatric") return Math.round(adultDelta * 0.75);
    return adultDelta;
}

var ComplicationCatalog = [
    // REACTIVE / IATROGENIC COMPLICATIONS
    {
        id: "C11_cefazolin_anaph",
        name: "Cefazolin Anaphylaxis",
        cat: "Allergy",
        phases: ["induction", "maintenance"],
        trigger: function () { return CcDrugActive("Cefazolin", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM", "contPip", "airwayStr", "sat20", "sat40", "sat100", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Anaphylaxis after Cefazolin! Give Epinephrine, 100% O2, IVF bolus, Hydrocortisone/Diphenhydramine, Albuterol.";
            CcDropBp(inst, 0.46, 0.42);
            CcRaiseHr(inst, 38);
            SimState.case.currentState.contPip = CcScaledPip(38);
            SimState.case.currentState.airwayStr = "restricted";
            SimState.case.currentState.sat20 = 78; SimState.case.currentState.sat40 = 86; SimState.case.currentState.sat100 = 92;
            SimState.case.currentState.breathSoundsMsg = "Diffuse expiratory wheezing; high peak pressures.";
            SimState.case.currentState.skinMsg = "Flushed urticarial rash across chest and neck.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                CcRecoverBp(inst, dt, 2.2, 1.2);
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.9 * dt);
                SimState.case.currentState.sat20 = Math.min(inst.saved.sat20 || 93, SimState.case.currentState.sat20 + 1.2 * dt);
                SimState.case.currentState.sat40 = Math.min(inst.saved.sat40 || 98, SimState.case.currentState.sat40 + 1.0 * dt);
                SimState.case.currentState.sat100 = Math.min(inst.saved.sat100 || 100, SimState.case.currentState.sat100 + 0.8 * dt);
            } else if (CcDrugCe("Albuterol") >= 0.08) {
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.5 * dt);
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.epiGiven && SimState.hemo.abpM >= CcMinMapForPatient() && SimState.gas.spo2 >= 92);
        },
        onResolve: function (inst) {
            CcRestoreState(inst);
        },
        explain: "IgE-mediated mast cell degranulation causing profound vasodilation, capillary leak, and bronchospasm.",
        fixSummary: "Administer Epinephrine bolus/infusion, 100% FiO2, aggressive crystalloid, H1/H2 blockers + steroid."
    },
    {
        id: "C12_rocuronium_anaph",
        name: "Rocuronium Anaphylaxis",
        cat: "Allergy",
        phases: ["induction"],
        trigger: function () { return CcDrugActive("Rocuronium", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM", "contPip", "airwayStr", "sat20", "sat40", "sat100", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Severe anaphylactic shock following Rocuronium! Give Epinephrine + IVF bolus + 100% O2.";
            CcDropBp(inst, 0.48, 0.44);
            CcRaiseHr(inst, 42);
            SimState.case.currentState.contPip = CcScaledPip(39);
            SimState.case.currentState.airwayStr = "restricted";
            SimState.case.currentState.sat20 = 76; SimState.case.currentState.sat40 = 85; SimState.case.currentState.sat100 = 91;
            SimState.case.currentState.breathSoundsMsg = "Tight bilateral wheezing, elevated PIP.";
            SimState.case.currentState.skinMsg = "Generalized erythema and periorbital edema.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                CcRecoverBp(inst, dt, 2.4, 1.3);
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.9 * dt);
                SimState.case.currentState.sat20 = Math.min(inst.saved.sat20 || 93, SimState.case.currentState.sat20 + 1.2 * dt);
                SimState.case.currentState.sat40 = Math.min(inst.saved.sat40 || 98, SimState.case.currentState.sat40 + 1.0 * dt);
                SimState.case.currentState.sat100 = Math.min(inst.saved.sat100 || 100, SimState.case.currentState.sat100 + 0.8 * dt);
            } else if (CcDrugCe("Albuterol") >= 0.08) {
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.5 * dt);
            }
        },
        isResolved: function (inst) { return Boolean(inst.epiGiven && SimState.hemo.abpM >= CcMinMapForPatient() && SimState.gas.spo2 >= 92); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Quaternary ammonium epitope anaphylaxis triggered by aminosteroid NMB administration.",
        fixSummary: "Epinephrine titration, rapid IV crystalloid resuscitation, consider Sugammadex, steroids + antihistamines."
    },
    {
        id: "C13_succ_anaph",
        name: "Succinylcholine Anaphylaxis",
        cat: "Allergy",
        phases: ["induction"],
        trigger: function () { return CcDrugActive("Succinylcholine", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM", "contPip", "airwayStr", "sat20", "sat40", "sat100", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Anaphylaxis after Succinylcholine! Administer Epinephrine, IVF, 100% O2.";
            CcDropBp(inst, 0.45, 0.40);
            CcRaiseHr(inst, 40);
            SimState.case.currentState.contPip = CcScaledPip(37);
            SimState.case.currentState.airwayStr = "restricted";
            SimState.case.currentState.sat20 = 78; SimState.case.currentState.sat40 = 86; SimState.case.currentState.sat100 = 92;
            SimState.case.currentState.breathSoundsMsg = "Marked bronchospasm after induction.";
            SimState.case.currentState.skinMsg = "Flushed skin and urticaria.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                CcRecoverBp(inst, dt, 2.2, 1.2);
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.9 * dt);
                SimState.case.currentState.sat20 = Math.min(inst.saved.sat20 || 93, SimState.case.currentState.sat20 + 1.2 * dt);
                SimState.case.currentState.sat40 = Math.min(inst.saved.sat40 || 98, SimState.case.currentState.sat40 + 1.0 * dt);
                SimState.case.currentState.sat100 = Math.min(inst.saved.sat100 || 100, SimState.case.currentState.sat100 + 0.8 * dt);
            } else if (CcDrugCe("Albuterol") >= 0.08) {
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 0.5 * dt);
            }
        },
        isResolved: function (inst) { return Boolean(inst.epiGiven && SimState.hemo.abpM >= CcMinMapForPatient() && SimState.gas.spo2 >= 92); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Immediate hypersensitivity reaction to succinylcholine.",
        fixSummary: "Treat promptly with Epinephrine, IVF bolus, 100% O2, and steroids."
    },
    {
        id: "C14_protamine_rxn",
        name: "Protamine Pulmonary Vasoconstriction",
        cat: "Allergy",
        phases: ["maintenance"],
        trigger: function () { return CcDrugActive("Protamine", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "papS", "papD", "papM"]);
            inst.hint = "ALERT: Protamine reaction - hypotension and elevated PA pressure. Support BP and ventilate with 100% O2.";
            CcDropBp(inst, 0.30, 0.25);
            SimState.case.currentState.papS = (SimState.case.currentState.papS || 24) + CcScaledPapDelta(18);
            SimState.case.currentState.papM = (SimState.case.currentState.papM || 15) + CcScaledPapDelta(12);
        },
        onTick: function () {},
        isResolved: function (inst) { return (SimState.case.timeInSec - inst.startTimeSec >= 35) && SimState.hemo.abpM >= CcMinMapForPatient() + 2; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Rapid protamine administration can release thromboxane A2 causing acute RV afterload surge and systemic hypotension.",
        fixSummary: "Stop protamine, support SVR/RV with Epinephrine/vasopressors, 100% O2."
    },
    {
        id: "C15_albumin_rxn",
        name: "Albumin Infusion Reaction",
        cat: "Allergy",
        phases: ["maintenance"],
        trigger: function () { return SimState.fluids.totalAlb >= CcFluidScaled(250) && SimState.hemo.abpM < CcMinMapForPatient() + 5; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "Hypotension and flushing following Albumin administration. Support BP with vasopressors and Diphenhydramine.";
            CcDropBp(inst, 0.24, 0.20);
        },
        onTick: function () {},
        isResolved: function (inst) { return (SimState.case.timeInSec - inst.startTimeSec >= 30) && SimState.hemo.abpM >= CcMinMapForPatient() + 5; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Anaphylactoid vasodilatory reaction to colloid stabilizers.",
        fixSummary: "Hold albumin, give Phenylephrine/Ephedrine and Diphenhydramine."
    },
    {
        id: "C16_morphine_histamine",
        name: "Morphine Histamine Release",
        cat: "Pharmacology",
        phases: ["induction", "maintenance"],
        trigger: function () { return CcDrugCe("Morphine") >= 0.45; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "Morphine histamine release: mild hypotension and flushing. Support BP with Phenylephrine/Ephedrine or IVF.";
            CcDropBp(inst, 0.20, 0.18);
        },
        onTick: function () {},
        isResolved: function (inst) { return (SimState.case.timeInSec - inst.startTimeSec >= 25) && SimState.hemo.abpM >= CcMinMapForPatient() + 2; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Non-immunologic mast cell histamine release following rapid large morphine boluses.",
        fixSummary: "Administer small vasopressor bolus and IV fluid."
    },
    {
        id: "C20_wooden_chest",
        name: "Opioid-Induced Chest Wall Rigidity",
        cat: "Airway",
        phases: ["induction"],
        trigger: function () { return CcDrugCe("Fentanyl") >= 0.8 || CcDrugCe("Sufentanil") >= 0.8 || CcDrugCe("Remifentanil") >= 0.8; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "breathSoundsMsg"]);
            inst.hint = "CRISIS: Wooden chest syndrome! Unable to bag-ventilate after high-dose opioid. Give Rocuronium or Succinylcholine (or Naloxone).";
            SimState.case.currentState.contPip = 44;
            SimState.case.currentState.breathSoundsMsg = "Silent chest, extreme resistance to bag ventilation (thoracic rigidity).";
        },
        onTick: function () {},
        isResolved: function () { return SimState.drugs.nmb >= 0.5 || CcDrugCe("Naloxone") >= 0.2 || (SimState.drugs.doa < 0.3 && CcDrugCe("Fentanyl") < 0.3); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Central mu-receptor mediated thoracoabdominal skeletal muscle rigidity impairing ventilation.",
        fixSummary: "Administer fast-acting neuromuscular blocker (Succinylcholine or Rocuronium) or Naloxone."
    },
    {
        id: "C22_esoph_ett",
        name: "Esophageal Intubation",
        cat: "Airway",
        phases: ["induction"],
        trigger: function () { return SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeInEsophagus"; },
        onStart: function (inst) { inst.hint = "CRITICAL: Absent EtCO2 & falling SpO2 - esophageal intubation! Verify by laryngoscopy/FO and re-intubate trachea."; },
        onTick: function () {},
        isResolved: function () { return SimState.airway.airwayStr !== "tube" || SimState.airway.tubeStatusStr === "tubeInTrachea"; },
        onResolve: function (inst) {
            if (inst && inst.saved && inst.saved.rhythm && inst.saved.rhythm !== "Asystole1" && inst.saved.rhythm !== "Vfib2") {
                CcRestoreState(inst);
            }
        },
        explain: "ETT positioned posteriorly in esophagus delivers zero alveolar ventilation.",
        fixSummary: "Remove esophageal tube immediately, mask ventilate with 100% O2, and re-intubate."
    },
    {
        id: "C24_ett_above",
        name: "Supraglottic / Shallow ETT Migration",
        cat: "Airway",
        phases: ["maintenance"],
        trigger: function () { return SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeAboveCords"; },
        onStart: function (inst) { inst.hint = "ETT tip migrated above vocal cords! Advance tube depth on Airway tab."; },
        onTick: function () {},
        isResolved: function () { return SimState.airway.airwayStr !== "tube" || SimState.airway.tubeStatusStr === "tubeInTrachea"; },
        onResolve: function () {},
        explain: "Shallow ETT depth withdraws cuff above the glottis causing massive circuit leak.",
        fixSummary: "Advance ETT back to appropriate centimeter mark."
    },
    {
        id: "C30_lma_leak",
        name: "LMA Positive-Pressure Leak",
        cat: "Airway",
        phases: ["maintenance"],
        trigger: function () { return SimState.airway.airwayStr === "lma" && SimState.resp.monPip > 24; },
        onStart: function (inst) { inst.hint = "Airway pressure >24 cmH2O causing LMA leak. Lower TV/Pinsp or convert to ETT."; },
        onTick: function () {},
        isResolved: function () { return SimState.airway.airwayStr !== "lma" || SimState.resp.monPip <= 22; },
        onResolve: function () {},
        explain: "Supraglottic seal fails above ~24 cmH2O risking gastric insufflation.",
        fixSummary: "Reduce inspiratory pressure/tidal volume or place an ETT."
    },
    {
        id: "C40_psv_apnea",
        name: "PSV Apnea",
        cat: "Ventilation",
        phases: ["maintenance"],
        trigger: function () { return SimState.vent.breathModeStr === "ventilator" && UserVentSubMode === "PSV" && PrpSpontEffort < 0.15; },
        onStart: function (inst) { inst.hint = "Patient apneic on PSV! Switch to VC-CMV/PC-CMV, enable Apnea Backup, or lighten anesthetic/opioid."; },
        onTick: function () {},
        isResolved: function () { return SimState.vent.breathModeStr !== "ventilator" || UserVentSubMode !== "PSV" || PrpSpontEffort >= 0.25; },
        onResolve: function () {},
        explain: "Deep anesthesia or opioid suppresses respiratory drive below PSV trigger threshold.",
        fixSummary: "Switch ventilator to controlled ventilation (VC-CMV or PC-CMV)."
    },
    {
        id: "C53_neo_brady",
        name: "Neostigmine-Induced Muscarinic Bradycardia",
        cat: "Pharmacology",
        phases: ["emergence"],
        trigger: function () {
            var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
            var bradyThresh = (cat === "neonatal") ? 85 : ((cat === "pediatric") ? 68 : 52);
            return CcDrugCe("Neostigmine") >= 0.25 && CcDrugCe("Glycopyrrolate") < 0.08 && CcDrugCe("Atropine") < 0.08 && SimState.hemo.hr < bradyThresh;
        },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate"]);
            inst.hint = "Severe bradycardia after unopposed Neostigmine! Administer Glycopyrrolate or Atropine.";
            var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
            var hrDrop = (cat === "neonatal") ? 40 : ((cat === "pediatric") ? 34 : 28);
            var hrFloor = (cat === "neonatal") ? 55 : ((cat === "pediatric") ? 45 : 34);
            SimState.case.currentState.baseHr = Math.max(hrFloor, SimState.case.currentState.baseHr - hrDrop);
            SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
        },
        onTick: function () {},
        isResolved: function () {
            var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
            var okHr = (cat === "neonatal") ? 100 : ((cat === "pediatric") ? 82 : 58);
            return CcDrugCe("Glycopyrrolate") >= 0.08 || CcDrugCe("Atropine") >= 0.08 || SimState.hemo.hr >= okHr;
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Cholinergic muscarinic stimulation of SA/AV nodes without co-administered anticholinergic.",
        fixSummary: "Administer Glycopyrrolate 0.4 mg or Atropine 0.5 mg."
    },
    {
        id: "C64_ns_acidosis",
        name: "Hyperchloremic Acidosis (Excessive Normal Saline)",
        cat: "Metabolic",
        phases: ["maintenance"],
        trigger: function () { return SimState.fluids.totalNs >= CcFluidScaled(2500); },
        onStart: function (inst) {
            inst.hint = "Large Normal Saline volume causing non-anion gap metabolic acidosis. Switch to LR or Plasma-Lyte.";
            inst.acidShift = 4.0;
            SimState.abg.addedBicarb -= inst.acidShift;
        },
        onTick: function () {},
        isResolved: function () { return SimState.fluids.totalLr + SimState.fluids.totalPl >= CcFluidScaled(500) || SimState.abg.artPh >= 7.32; },
        onResolve: function (inst) { SimState.abg.addedBicarb += (inst.acidShift || 0); inst.acidShift = 0; },
        explain: "0.9% NaCl supraphysiologic chloride load reduces strong ion difference.",
        fixSummary: "Transition IV maintenance/resuscitation to balanced crystalloid (LR or Plasma-Lyte)."
    },
    {
        id: "C66_insulin_hypoglycemia",
        name: "Iatrogenic Hypoglycemia",
        cat: "Metabolic",
        phases: ["maintenance", "emergence"],
        trigger: function () { return SimState.abg.glucose < 60; },
        onStart: function (inst) { inst.hint = "CRITICAL HYPOGLYCEMIA (Glucose < 60 mg/dL)! Administer Dextrose 50% (D50) immediately."; },
        onTick: function () {},
        isResolved: function () { return SimState.abg.glucose >= 75; },
        onResolve: function () {},
        explain: "Excessive insulin administration depletes circulating glucose.",
        fixSummary: "Administer Dextrose50 IV bolus and recheck blood glucose."
    },
    {
        id: "C70_hypocalcemia",
        name: "Citrate-Induced Hypocalcemia (Massive PRBC)",
        cat: "Metabolic",
        phases: ["maintenance"],
        trigger: function () { return SimState.fluids.totalPrbc >= CcFluidScaled(900) && (SimState.abg.calciumLoad || 0) < 1; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "Massive transfusion citrate toxicity - hypotension from hypocalcemia! Give IV Calcium.";
            CcDropBp(inst, 0.22, 0.18);
        },
        onTick: function () {},
        isResolved: function () { return CcDrugCe("Calcium") >= 0.1 || (SimState.abg.calciumLoad || 0) >= 0.5; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Banked PRBC citrate chelates ionized calcium, depressing myocardial contractility and SVR.",
        fixSummary: "Administer Calcium Chloride / Gluconate bolus."
    },
    {
        id: "C71_hypoxic_mix",
        name: "Hypoxic Fresh Gas Mixture",
        cat: "Equipment",
        phases: ["induction", "maintenance", "emergence"],
        trigger: function () { return SimState.case.running && SimState.vent.totalFlow > 0 && (SimState.gas.fiO2 < 21 || (SimState.vent.carrierStr === "N2O" && SimState.gas.fiO2 < 25)); },
        onStart: function (inst) { inst.hint = "ALARM: Hypoxic inspired O2 mixture! Increase FiO2 / hit O2+ flush."; },
        onTick: function () {},
        isResolved: function () { return SimState.gas.fiO2 >= 25; },
        onResolve: function () {},
        explain: "Low inspired oxygen fraction risks severe arterial hypoxemia.",
        fixSummary: "Increase FiO2 >= 30% and press O2+ flush if needed."
    },
    {
        id: "C73_apl_barotrauma",
        name: "APL Valve Barotrauma / Pneumothorax",
        cat: "Equipment",
        phases: ["induction", "maintenance"],
        trigger: function () { return Boolean(PrpPneumothorax) && UserBagApl >= 50; },
        onStart: function (inst) { inst.hint = "CRISIS: High APL pressure caused tension pneumothorax! Lower APL, go to 100% O2, and place Chest Tube (OR and Setup tab)."; },
        onTick: function () {},
        isResolved: function () { return !PrpPneumothorax; },
        onResolve: function () {},
        explain: "Closing APL >=50 cmH2O during manual ventilation causes alveolar rupture and tension pneumothorax.",
        fixSummary: "Open APL valve, support hemodynamics, and ask surgeon to Insert Chest Tube."
    },
    {
        id: "C75_awareness",
        name: "Intraoperative Light Anesthesia / Awareness",
        cat: "Anesthesia",
        phases: ["maintenance"],
        trigger: function () { return SimState.case.surgeonModeStr === "operating" && SimState.drugs.doa < 0.42 && SimState.drugs.nmb >= 0.6; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "WARNING: Patient paralyzed with inadequate hypnotic depth (DOA low, HR/BP rising)! Increase volatile agent or give Propofol.";
            CcRaiseHr(inst, 24);
            var sScale = Math.max(0.6, SimState.case.currentState.baseAbpS / 115);
            SimState.case.currentState.baseAbpS = Math.min(200, Math.round(SimState.case.currentState.baseAbpS + 32 * sScale));
            SimState.case.currentState.baseAbpD = Math.min(125, Math.round(SimState.case.currentState.baseAbpD + 16 * sScale));
            SimState.case.currentState.baseAbpM = Math.round((SimState.case.currentState.baseAbpS + 2 * SimState.case.currentState.baseAbpD) / 3);
        },
        onTick: function () {},
        isResolved: function () { return SimState.drugs.doa >= 0.65 || SimState.case.surgeonModeStr !== "operating"; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Neuromuscular blockade masks movement while insufficient hypnotic/MAC allows awareness and sympathetic surge.",
        fixSummary: "Deepen volatile anesthetic or give IV hypnotic (Propofol/Midazolam) + analgesia."
    },
    {
        id: "C76_overdose",
        name: "Volatile / Hypnotic Overdose",
        cat: "Anesthesia",
        phases: ["maintenance"],
        trigger: function () { return (SimState.gas.mac > 2.4 || SimState.drugs.doa > 1.8) && SimState.hemo.abpM < 55; },
        onStart: function (inst) { inst.hint = "Severe hypotension from excessive anesthetic depth! Dial down vaporizer & support BP."; },
        onTick: function () {},
        isResolved: function () { return SimState.gas.mac <= 1.6 && SimState.hemo.abpM >= 60; },
        onResolve: function () {},
        explain: "Excessive MAC causes profound myocardial depression and systemic vasodilation.",
        fixSummary: "Decrease vaporizer concentration, increase FGF, and give Ephedrine/Phenylephrine."
    },
    {
        id: "C77_diffusion_hypoxia",
        name: "Nitrous Oxide Diffusion Hypoxia",
        cat: "Gas",
        phases: ["emergence"],
        trigger: function () { return SimState.gas.alvN2O > 25 && SimState.vent.carrierStr === "AIR" && SimState.vent.setO2Pct < 30 && SimState.gas.spo2 < 91; },
        onStart: function (inst) { inst.hint = "Diffusion hypoxia on emergence after N2O! Deliver 100% O2 for 3-5 minutes."; },
        onTick: function () {},
        isResolved: function () { return SimState.gas.alvN2O < 8 || SimState.gas.spo2 >= 94; },
        onResolve: function () {},
        explain: "Rapid outpouring of N2O into alveoli dilutes alveolar O2 and CO2 when discontinuing N2O onto room air.",
        fixSummary: "Switch to 100% O2 at high fresh gas flow."
    },
    {
        id: "C78_n2o_expansion",
        name: "N2O Expansion of Closed Air Space",
        cat: "Gas",
        phases: ["maintenance"],
        trigger: function () { return Boolean(PrpPneumothorax) && SimState.gas.alvN2O > 20; },
        onStart: function (inst) { inst.hint = "N2O is expanding pneumothorax gas space! Switch carrier gas immediately from N2O to AIR / 100% O2."; },
        onTick: function () {},
        isResolved: function () { return SimState.vent.carrierStr === "AIR"; },
        onResolve: function () {},
        explain: "Nitrous oxide diffuses into closed gas cavities 34x faster than nitrogen leaves.",
        fixSummary: "Discontinue N2O immediately and switch to 100% O2."
    },
    {
        id: "C79_vap_empty",
        name: "Vaporizer Empty / Unseated",
        cat: "Equipment",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return SimState.vent.vaporizerAmount > 0.4 && SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "ALERT: Delivered agent falling despite dial set! Use 'Check Circuit' on Airway and Vent tab to refill/reseat vaporizer.";
            if (typeof AddCircuitFault === "function") AddCircuitFault("vaporizerEmpty");
            else if (SimState && SimState.vent) SimState.vent.circuitFault = "vaporizerEmpty";
        },
        onTick: function () {},
        isResolved: function () {
            if (typeof HasCircuitFault === "function") return !HasCircuitFault("vaporizerEmpty");
            return !SimState || !SimState.vent || SimState.vent.circuitFault !== "vaporizerEmpty";
        },
        onResolve: function () {
            if (typeof RenderDarkVaporizerCanister === "function") {
                RenderDarkVaporizerCanister(SimState.vent.vaporizerStr, SimState.vent.vaporizerAmount);
            }
        },
        explain: "Depleted or unseated vaporizer drops inspired anesthetic concentration causing light anesthesia.",
        fixSummary: "Click 'Check Circuit' in Airway and Vent tab to refill and reseat the vaporizer."
    },
    {
        id: "C80_peep_collapse",
        name: "Excessive PEEP Hypotension",
        cat: "Ventilation",
        phases: ["maintenance"],
        trigger: function () { return SimState.vent.peep >= 12.5 && SimState.hemo.abpM < CcMinMapForPatient() && SimState.hemo.cvp >= 12; },
        onStart: function (inst) { inst.hint = "High PEEP reducing venous return and cardiac output! Lower PEEP and give IV fluid bolus."; },
        onTick: function () {},
        isResolved: function () { return SimState.vent.peep <= 7.5 && SimState.hemo.abpM >= CcMinMapForPatient(); },
        onResolve: function () {},
        explain: "High intrathoracic pressure compresses vena cava, lowering preload and cardiac output.",
        fixSummary: "Reduce PEEP and administer IV crystalloid."
    },
    {
        id: "C84_peds_succ_hyperk",
        name: "Pediatric Succinylcholine Hyperkalemic Surge",
        cat: "Electrolyte",
        phases: ["induction"],
        eligible: function (ctx) { return ctx.demo && (ctx.demo.cat === "neonatal" || ctx.demo.cat === "pediatric"); },
        trigger: function () { return CcDrugActive("Succinylcholine", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["rhythm"]);
            inst.hint = "CRISIS: Severe hyperkalemia and peaked T-waves/VT after Succinylcholine! Give Calcium, Insulin+D50, SodiumBicarb, hyperventilate!";
            inst.kAdded = 2.3;
            SimState.abg.deltaPot += inst.kAdded;
            SimState.case.currentState.rhythm = "St3";
        },
        onTick: function (inst) {
            if (CcDrugCe("Calcium") >= 0.15) {
                inst.caProtected = true;
                if (SimState.case.currentState.rhythm === "Vtach3" || SimState.case.currentState.rhythm === "St3") {
                    SimState.case.currentState.rhythm = inst.saved.rhythm || "Sinus1";
                }
            }
            if (!inst.caProtected && SimState.abg.potassium >= 6.8 && SimState.case.currentState.rhythm === "St3") {
                SimState.case.currentState.rhythm = "Vtach3";
            }
        },
        isResolved: function () { return SimState.abg.potassium <= 5.5; },
        onResolve: function (inst) {
            SimState.abg.deltaPot -= (inst.kAdded || 0);
            inst.kAdded = 0;
            inst.caProtected = false;
            CcRestoreState(inst);
        },
        explain: "Succinylcholine depolarizes upregulated extrajunctional ACh receptors in occult myopathy, releasing massive K+.",
        fixSummary: "IV Calcium stabilizes the myocardium (does not lower K+); use Insulin + D50, Albuterol, Sodium Bicarb, and hyperventilation to lower serum K+."
    },
    {
        id: "C85_peds_overdose",
        name: "Pediatric Medication Overdose",
        cat: "Pharmacology",
        phases: ["induction", "maintenance"],
        eligible: function (ctx) { return ctx.demo && (ctx.demo.cat === "neonatal" || ctx.demo.cat === "pediatric"); },
        trigger: function () { return (SimState.drugs.doa > 1.7 || CcDrugCe("Propofol") > 3.2) && SimState.hemo.abpM < 44; },
        onStart: function (inst) { inst.hint = "Pediatric hypotension from relative induction overdose! Support BP & give fluid bolus."; },
        onTick: function () {},
        isResolved: function () { return SimState.hemo.abpM >= 50; },
        onResolve: function () {},
        explain: "Weight-unadjusted bolus dosing rapidly depresses pediatric cardiac output and SVR.",
        fixSummary: "Pause anesthetic agent, support BP with Epinephrine/Ephedrine and LR bolus."
    },
    {
        id: "C91_heparin_bleed",
        name: "Unreversed Heparin Surgical Bleeding",
        cat: "Hematology",
        phases: ["maintenance"],
        trigger: function () { return CcDrugCe("Heparin") >= 0.35 && CcDrugCe("Protamine") < 0.05 && SimState.fluids.totalEbl > CcFluidScaled(250); },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl"]);
            inst.hint = "Persistent surgical bleeding from active Heparin anticoagulation! Reverse with Protamine and transfuse if Hct low.";
            SimState.case.currentState.rateEbl = Math.max(SimState.case.currentState.rateEbl || 0, Math.round(260 * (CcPatientWeight() / 70)));
        },
        onTick: function () {},
        isResolved: function () { return CcDrugCe("Protamine") >= 0.12; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Unopposed systemic heparin prevents surgical hemostasis.",
        fixSummary: "Administer slow IV Protamine titration and replace blood volume."
    },
    {
        id: "C98_premature_extub",
        name: "Premature Extubation / Residual NMB",
        cat: "Emergence",
        phases: ["emergence"],
        trigger: function () { return SimState.case.surgeonModeStr !== "done" && SimState.drugs.nmb >= 0.35 && SimState.airway.airwayStr === "none" && ctxHasTubeEarlier(); },
        onStart: function (inst) { inst.hint = "CRISIS: Airway lost while still paralyzed! Mask ventilate, reverse NMB (Sugammadex/Neostigmine), or re-intubate."; },
        onTick: function () {},
        isResolved: function () { return SimState.drugs.nmb < 0.2 || SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma"; },
        onResolve: function () {},
        explain: "Removing ETT with TOF <4/4 causes upper airway obstruction and hypoventilation.",
        fixSummary: "Support airway with mask/oral AW and reverse NMB completely."
    },
    {
        id: "C99_stage2_extub",
        name: "Stage 2 Excitement Laryngospasm on Extubation",
        cat: "Emergence",
        phases: ["emergence"],
        trigger: function () { return SimState.airway.airwayStr === "none" && SimState.drugs.doa >= 0.35 && SimState.drugs.doa <= 0.65 && PrpLaryngospasm > 0.35; },
        onStart: function (inst) { inst.hint = "Laryngospasm during Stage 2 emergence! Apply jaw thrust + CPAP/100% O2 + small Propofol bolus (or Succinylcholine if refractory)."; },
        onTick: function () {},
        isResolved: function () { return PrpLaryngospasm < 0.2 && SimState.gas.spo2 >= 92; },
        onResolve: function () {},
        explain: "Airway stimulation in Plane 1 / Stage 2 light anesthesia triggers protective glottic closure.",
        fixSummary: "Head tilt / jaw thrust, CPAP with 100% O2, deepen briefly with Propofol or give low-dose Succinylcholine."
    },

    // SCHEDULED CASE COMPLICATIONS
    {
        id: "C17_mh_volatile",
        name: "Malignant Hyperthermia (Volatile-Triggered)",
        cat: "Metabolic",
        phases: ["maintenance"],
        clue: "Family history concerning for malignant hyperthermia.",
        eligible: function (ctx) { return Boolean(ctx.mhSusceptible); },
        trigger: function () { return SimState.vent.vaporizerAmount > 0.2 && (SimState.vent.vaporizerStr === "Sevoflurane" || SimState.vent.vaporizerStr === "Desflurane" || SimState.vent.vaporizerStr === "Isoflurane"); },
        onStart: function (inst) {
            CcSaveState(inst, ["hiCo2ProdFlag", "baseHr", "spRate"]);
            inst.hint = "CRISIS: Malignant Hyperthermia! Rising EtCO2, tachycardia, hyperthermia! Turn OFF volatile gas, flush 100% O2, give DANTROLENE, cool patient!";
            inst.kAdded = 0;
            SimState.case.currentState.hiCo2ProdFlag = true;
            CcRaiseHr(inst, 48);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dantrolene") < 0.35) {
                SimState.hemo.deltaTemp = Math.min(4.5, SimState.hemo.deltaTemp + 0.04 * dt);
                var dk = Math.min(0.025 * dt, Math.max(0, 2.2 - (inst.kAdded || 0)));
                SimState.abg.deltaPot += dk;
                inst.kAdded = (inst.kAdded || 0) + dk;
                PrpLactate = Math.min(10, PrpLactate + 0.04 * dt);
            } else {
                inst.dantroleneGiven = true;
                SimState.case.currentState.hiCo2ProdFlag = false;
                SimState.hemo.deltaTemp = Math.max(0, SimState.hemo.deltaTemp - 0.04 * dt);
                var kDecay = Math.min(0.03 * dt, inst.kAdded || 0);
                SimState.abg.deltaPot -= kDecay;
                inst.kAdded = Math.max(0, (inst.kAdded || 0) - kDecay);
            }
        },
        isResolved: function (inst) { return Boolean(inst.dantroleneGiven && SimState.vent.vaporizerAmount === 0 && SimState.hemo.temperature < 38.2); },
        onResolve: function (inst) {
            SimState.abg.deltaPot -= (inst.kAdded || 0);
            inst.kAdded = 0;
            CcRestoreState(inst);
        },
        explain: "RYR1 calcium channel defect causing uncontrolled sarcoplasmic calcium release and hypermetabolic crisis.",
        fixSummary: "Discontinue volatile agents immediately, high-flow 100% O2, administer Dantrolene, active cooling (Iced IV/Ice Pack), treat hyperkalemia."
    },
    {
        id: "C18_mh_succ",
        name: "Malignant Hyperthermia (Succinylcholine-Triggered)",
        cat: "Metabolic",
        phases: ["induction"],
        eligible: function (ctx) { return Boolean(ctx.mhSusceptible); },
        trigger: function () { return CcDrugActive("Succinylcholine", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["hiCo2ProdFlag", "baseHr", "spRate"]);
            inst.hint = "CRISIS: Masseter spasm and Malignant Hyperthermia after Succinylcholine! Stop volatile gas, 100% O2, give DANTROLENE!";
            inst.kAdded = 0;
            SimState.case.currentState.hiCo2ProdFlag = true;
            CcRaiseHr(inst, 45);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dantrolene") < 0.35) {
                SimState.hemo.deltaTemp = Math.min(4.5, SimState.hemo.deltaTemp + 0.045 * dt);
                var dk = Math.min(0.025 * dt, Math.max(0, 2.2 - (inst.kAdded || 0)));
                SimState.abg.deltaPot += dk;
                inst.kAdded = (inst.kAdded || 0) + dk;
                PrpLactate = Math.min(10, PrpLactate + 0.04 * dt);
            } else {
                inst.dantroleneGiven = true;
                SimState.case.currentState.hiCo2ProdFlag = false;
                SimState.hemo.deltaTemp = Math.max(0, SimState.hemo.deltaTemp - 0.04 * dt);
                var kDecay = Math.min(0.03 * dt, inst.kAdded || 0);
                SimState.abg.deltaPot -= kDecay;
                inst.kAdded = Math.max(0, (inst.kAdded || 0) - kDecay);
            }
        },
        isResolved: function (inst) { return Boolean(inst.dantroleneGiven && SimState.vent.vaporizerAmount === 0 && SimState.hemo.temperature < 38.2); },
        onResolve: function (inst) {
            SimState.abg.deltaPot -= (inst.kAdded || 0);
            inst.kAdded = 0;
            CcRestoreState(inst);
        },
        explain: "Succinylcholine triggers fulminant MH hypermetabolism in susceptible individuals.",
        fixSummary: "Administer Dantrolene immediately, 100% O2, turn off volatiles, cool aggressively."
    },
    {
        id: "C21_cicv",
        name: "Cannot Intubate / Cannot Oxygenate (Difficult Airway)",
        cat: "Airway",
        phases: ["induction"],
        clue: "Anticipated difficult airway; backup airway plan advised.",
        eligible: function (ctx) { return Boolean(ctx.difficultAirway); },
        trigger: function () { return SimState.airway.airwayStr !== "tube" && SimState.airway.airwayStr !== "crico"; },
        onStart: function (inst) {
            CcSaveState(inst, ["laryTubeSuccess"]);
            inst.hint = "DIFFICULT AIRWAY: Standard DL unsuccessful! Attempt Fiberoptic intubation, LMA rescue, or emergency Cricothyroidotomy.";
            SimState.case.currentState.laryTubeSuccess = -1;
        },
        onTick: function () {},
        isResolved: function () { return SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico"; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Anatomical difficult airway preventing conventional direct laryngoscopy.",
        fixSummary: "Secure airway via Fiberoptic intubation, LMA rescue, or surgical Crico."
    },
    {
        id: "C25_laryngospasm",
        name: "Severe Laryngospasm",
        cat: "Airway",
        phases: ["induction", "emergence"],
        eligible: function () { return true; },
        trigger: function () { return SimState.airway.airwayStr !== "tube" && SimState.airway.airwayStr !== "crico"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Complete Laryngospasm! High PIP, stridor/silent chest, falling SpO2. Jaw thrust, 100% O2 + CPAP, Propofol or Succinylcholine!";
            PrpLaryngospasm = 0.95;
        },
        onTick: function () {},
        isResolved: function () { return PrpLaryngospasm < 0.2 && SimState.gas.spo2 >= 92; },
        onResolve: function () {},
        explain: "Sustained reflexive adduction of vocal cords occluding the glottic aperture.",
        fixSummary: "Head tilt/jaw thrust, 100% O2 positive pressure, deepen with Propofol or relax with Succinylcholine/Rocuronium."
    },
    {
        id: "C27_aspiration",
        name: "Gastric Aspiration Pneumonitis",
        cat: "Airway",
        phases: ["induction"],
        clue: "Full stomach / delayed gastric emptying.",
        eligible: function (ctx) { return Boolean(ctx.fullStomach); },
        trigger: function () { return !SimState.airway.doingCricoidFlag && SimState.airway.airwayStr !== "tube"; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "sputumAmount", "breathSoundsMsg"]);
            inst.hint = "CRISIS: Regurgitation and aspiration! Suction airway immediately, secure cuffed ETT, increase FiO2/PEEP, consider bronchodilator.";
            PrpAspirated = true;
            SimState.case.currentState.sputumAmount = 2;
            SimState.case.currentState.contPip = CcScaledPip(36);
            SimState.case.currentState.sat20 = 80; SimState.case.currentState.sat40 = 88;
            SimState.case.currentState.breathSoundsMsg = "Coarse rhonchi and wheezing from aspirated secretions.";
        },
        onTick: function () {},
        isResolved: function () { return SimState.airway.suctionedFlag && (SimState.case.currentState.sputumAmount || 0) === 0 && SimState.airway.airwayStr === "tube" && SimState.gas.spo2 >= 92; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Gastric contents aspirated into tracheobronchial tree causing chemical pneumonitis and V/Q mismatch.",
        fixSummary: "Suction airway, intubate with cuffed ETT, optimize FiO2 & PEEP."
    },
    {
        id: "C28_bronchospasm",
        name: "Severe Intraoperative Bronchospasm",
        cat: "Respiratory",
        phases: ["maintenance"],
        clue: "History of reactive airway disease / asthma.",
        eligible: function () { return true; },
        trigger: function () { return SimState.monitor.connectedFlag; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "airwayStr", "sat20", "sat40", "sat100", "breathSoundsMsg"]);
            inst.hint = "CRISIS: Acute Bronchospasm! Rising PIP, shark-fin EtCO2, falling SpO2. Give Albuterol, deepen Sevoflurane, consider Epinephrine/Hydrocortisone.";
            SimState.case.currentState.contPip = CcScaledPip(40);
            SimState.case.currentState.airwayStr = "restricted";
            SimState.case.currentState.sat20 = 80; SimState.case.currentState.sat40 = 88; SimState.case.currentState.sat100 = 92;
            SimState.case.currentState.breathSoundsMsg = "Tight expiratory wheezes throughout all lung fields.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Albuterol") >= 0.08 || CcDrugCe("Epinephrine") >= 0.06 || SimState.gas.alvSev >= 2.2) {
                SimState.case.currentState.contPip = Math.max(inst.saved.contPip || 22, SimState.case.currentState.contPip - 1.2 * dt);
                SimState.case.currentState.sat20 = Math.min(inst.saved.sat20 || 93, SimState.case.currentState.sat20 + 1.4 * dt);
                SimState.case.currentState.sat40 = Math.min(inst.saved.sat40 || 98, SimState.case.currentState.sat40 + 1.2 * dt);
                SimState.case.currentState.sat100 = Math.min(inst.saved.sat100 || 100, SimState.case.currentState.sat100 + 0.9 * dt);
            }
        },
        isResolved: function (inst) {
            return (CcDrugCe("Albuterol") >= 0.05 || CcDrugCe("Epinephrine") >= 0.05 || SimState.gas.alvSev >= 2.0) &&
                   SimState.case.currentState.contPip <= 28 && SimState.gas.spo2 >= 92;
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Bronchiolar smooth muscle constriction increasing airway resistance and peak pressures.",
        fixSummary: "Administer Albuterol, deepen volatile anesthesia (Sevoflurane), add Hydrocortisone or low-dose Epinephrine if severe."
    },
    {
        id: "C43_hemorrhage",
        name: "Acute Surgical Hemorrhage",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        clue: "Major vascular dissection planned; ensure adequate IV access.",
        eligible: function () { return true; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl", "baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "CRISIS: Major surgical hemorrhage! Rapid hypotension and falling Hct. Give IVF + PRBC boluses, TranexamicAcid, Vasopressors, ask Surgeon to control bleeding!";
            SimState.case.currentState.rateEbl = Math.round(450 * (CcPatientWeight() / 70));
            CcDropBp(inst, 0.36, 0.32);
            CcRaiseHr(inst, 34);
        },
        onTick: function (inst, dt) {
            SimState.abg.hct = Math.max(18, SimState.abg.hct - 0.14 * dt);
            if (CcDrugCe("TranexamicAcid") >= 0.1 || SimState.fluids.totalFluid >= CcFluidScaled(600) || SimState.fluids.totalPrbc >= CcFluidScaled(250)) {
                SimState.case.currentState.rateEbl = Math.max(Math.round(20 * (CcPatientWeight() / 70)), SimState.case.currentState.rateEbl - 22 * (CcPatientWeight() / 70) * dt);
                CcRecoverBp(inst, dt, 1.8, 1.0);
            }
        },
        isResolved: function () {
            return (SimState.fluids.totalFluid >= CcFluidScaled(400) || SimState.fluids.totalPrbc >= CcFluidScaled(200) || CcDrugCe("TranexamicAcid") >= 0.1) && SimState.hemo.abpM >= CcMinMapForPatient();
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Rapid intravascular blood loss reducing preload, stroke volume, and oxygen-carrying capacity.",
        fixSummary: "Administer balanced crystalloid + PRBCs, Tranexamic Acid, and temporary vasopressor support."
    },
    {
        id: "C44_vasoplegia",
        name: "Refractory Intraoperative Vasoplegia",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        clue: "Patient takes chronic ACE-inhibitor / ARB antihypertensive.",
        eligible: function () { return true; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.treated = false;
            inst.hint = "Vasoplegic hypotension (ACEi/ARB effect)! Administer Vasopressin, Norepinephrine, Phenylephrine, or MethyleneBlue + IVF.";
            CcDropBp(inst, 0.36, 0.36);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Vasopressin") >= 0.04 || CcDrugCe("Norepinephrine") >= 0.05 || CcDrugCe("Phenylephrine") >= 0.2 || CcDrugCe("MethyleneBlue") >= 0.08) {
                inst.treated = true;
                CcRecoverBp(inst, dt, 2.0, 1.2);
            }
        },
        isResolved: function (inst) { return Boolean(inst.treated && SimState.hemo.abpM >= CcMinMapForPatient() + 5); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Loss of systemic vascular tone refractory to light anesthetic adjustments.",
        fixSummary: "Titrate Norepinephrine, Vasopressin, Phenylephrine, or MethyleneBlue alongside crystalloid preload."
    },
    {
        id: "C45_cardiogenic",
        name: "Acute Myocardial Ischemia and Cardiogenic Shock",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        clue: "History of coronary artery disease.",
        eligible: function (ctx) { return !ctx.demo || (ctx.demo.cat !== "neonatal" && ctx.demo.cat !== "pediatric"); },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["stSegII", "stSegV5", "rhythm", "baseAbpS", "baseAbpD", "baseAbpM", "cardiacOutput"]);
            inst.hint = "CRISIS: ST-segment depression and cardiogenic hypotension! Give Dobutamine/Norepinephrine, Nitroglycerin (if BP allows), 100% O2, optimize Hct.";
            SimState.case.currentState.stSegII = -1.8;
            SimState.case.currentState.stSegV5 = -2.4;
            SimState.case.currentState.rhythm = "St2";
            CcDropBp(inst, 0.32, 0.26);
            SimState.case.currentState.cardiacOutput = Math.max(1.2, SimState.case.currentState.cardiacOutput * 0.60);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dobutamine") >= 0.05 || CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Norepinephrine") >= 0.05 || CcDrugCe("Nitroglycerin") >= 0.05) {
                SimState.case.currentState.cardiacOutput = Math.min(inst.saved.cardiacOutput, SimState.case.currentState.cardiacOutput + 0.12 * dt);
                CcRecoverBp(inst, dt, 1.5, 0.9);
            }
        },
        isResolved: function () {
            return SimState.hemo.abpM >= CcMinMapForPatient() + 2 && (CcDrugCe("Dobutamine") >= 0.05 || CcDrugCe("Norepinephrine") >= 0.04 || CcDrugCe("Nitroglycerin") >= 0.05);
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Supply-demand myocardial ischemia impairs ventricular contractility.",
        fixSummary: "Support contractility/coronary perfusion with Dobutamine/Norepinephrine and Nitroglycerin."
    },
    {
        id: "C46_rv_failure",
        name: "Acute Right Ventricular Strain / Embolism",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "cvp", "papS", "papD", "papM"]);
            inst.hint = "CRISIS: Sudden EtCO2 drop, elevated CVP/PAP and hypotension (RV strain/embolus)! Ask Surgeon to Flood Field, Aspirate CVP, 100% O2, support RV (Epi/Milrinone)!";
            CcDropBp(inst, 0.34, 0.30);
            SimState.case.currentState.cvp = (SimState.case.currentState.cvp || 8) + 9;
            SimState.case.currentState.papS = (SimState.case.currentState.papS || 24) + CcScaledPapDelta(20);
            SimState.case.currentState.papM = (SimState.case.currentState.papM || 15) + CcScaledPapDelta(14);
            inst.etco2Drop = 12;
            SimState.gas.transientEtco2 -= inst.etco2Drop;
        },
        onTick: function () {},
        isResolved: function () { return (CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Milrinone") >= 0.04 || SimState.ui.aspiratedCvpFlag || SimState.ui.floodedFieldFlag) && SimState.hemo.abpM >= CcMinMapForPatient(); },
        onResolve: function (inst) {
            var rec = Math.min(inst.etco2Drop || 0, Math.max(0, -SimState.gas.transientEtco2));
            SimState.gas.transientEtco2 += rec;
            inst.etco2Drop = 0;
            CcRestoreState(inst);
        },
        explain: "Venous air/thromboembolism obstructs RV outflow causing acute cor pulmonale and low EtCO2.",
        fixSummary: "100% O2, discontinue N2O, Flood Field/Aspirate CVP, support RV with Epinephrine or Milrinone."
    },
    {
        id: "C87_pph",
        name: "Postpartum Uterine Atony and Hemorrhage",
        cat: "Obstetric",
        phases: ["maintenance"],
        eligible: function (ctx) { return Boolean(ctx.isPregnant); },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl", "baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "OB CRISIS: Postpartum hemorrhage! Resuscitate with PRBCs + LR, TranexamicAcid, and Ephedrine/Phenylephrine.";
            SimState.case.currentState.rateEbl = Math.round(550 * (CcPatientWeight() / 70));
            CcDropBp(inst, 0.34, 0.30);
        },
        onTick: function (inst, dt) {
            if (SimState.fluids.totalPrbc >= CcFluidScaled(250) || SimState.fluids.totalFluid >= CcFluidScaled(600) || CcDrugCe("TranexamicAcid") >= 0.08) {
                SimState.case.currentState.rateEbl = Math.max(20, SimState.case.currentState.rateEbl - 25 * dt);
                CcRecoverBp(inst, dt, 2.0, 1.1);
            }
        },
        isResolved: function () { return (SimState.fluids.totalPrbc >= CcFluidScaled(200) || SimState.fluids.totalFluid >= CcFluidScaled(500)) && SimState.hemo.abpM >= CcMinMapForPatient() + 2; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Refractory postpartum uterine bleeding rapidly depletes maternal blood volume.",
        fixSummary: "Transfuse PRBCs, give crystalloid, Tranexamic Acid, and vasopressors."
    },
    {
        id: "C92_tamponade",
        name: "Acute Pericardial Tamponade",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        eligible: function (ctx) { return !ctx.demo || ctx.demo.cat === "adult"; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "cvp", "baseHr", "spRate"]);
            inst.hint = "CRISIS: Narrow pulse pressure, rising CVP, hypotension - cardiac tamponade physiology! Preload IVF, Epinephrine, reduce PEEP, notify surgeon.";
            CcDropBp(inst, 0.35, 0.22);
            SimState.case.currentState.cvp = (SimState.case.currentState.cvp || 8) + 11;
            CcRaiseHr(inst, 30);
        },
        onTick: function () {},
        isResolved: function () { return (CcDrugCe("Epinephrine") >= 0.04 || SimState.fluids.totalFluid >= CcFluidScaled(500)) && SimState.hemo.abpM >= CcMinMapForPatient(); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Pericardial pressure restricts ventricular diastolic filling, equalizing CVP and reducing stroke volume.",
        fixSummary: "Maintain preload and heart rate, avoid high PEEP, support with Epinephrine."
    },
    {
        id: "C81_peds_spasm",
        name: "Pediatric Post-Extubation / Emergence Laryngospasm",
        cat: "Airway",
        phases: ["emergence"],
        eligible: function (ctx) { return ctx.demo && (ctx.demo.cat === "neonatal" || ctx.demo.cat === "pediatric"); },
        trigger: function () { return true; },
        onStart: function (inst) {
            inst.hint = "PEDIATRIC CRISIS: Laryngospasm! Jaw thrust, 100% O2 + CPAP, Propofol 1-2 mg/kg or Succinylcholine + Atropine!";
            PrpLaryngospasm = 0.90;
        },
        onTick: function () {},
        isResolved: function () { return PrpLaryngospasm < 0.2 && SimState.gas.spo2 >= 92; },
        onResolve: function () {},
        explain: "Children have heightened airway reflexes and desaturate rapidly during glottic spasm.",
        fixSummary: "Jaw thrust, CPAP 100% O2, small Propofol bolus or Succinylcholine."
    },
    {
        id: "C86_ob_difficult_airway",
        name: "Obstetric Airway Edema & Rapid Desaturation",
        cat: "Airway",
        phases: ["induction"],
        eligible: function (ctx) { return Boolean(ctx.isPregnant); },
        trigger: function () { return SimState.airway.airwayStr !== "tube"; },
        onStart: function (inst) {
            CcSaveState(inst, ["lmaSuccessFlag"]);
            inst.hint = "OB AIRWAY: Edematous glottis and reduced FRC! Preoxygenate 100% O2, use Fiberoptic or LMA backup if needed.";
            SimState.case.currentState.lmaSuccessFlag = true;
        },
        onTick: function () {},
        isResolved: function () { return SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma"; },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Pregnancy decreases FRC and causes airway mucosal engorgement.",
        fixSummary: "Maintain 100% O2, secure airway smoothly with smaller ETT / Fiberoptic / LMA."
    },
    {
        id: "C58_vfib",
        name: "Ventricular Fibrillation Arrest",
        cat: "Cardiac Arrest",
        phases: ["maintenance"],
        eligible: function (ctx) { return !ctx.demo || ctx.demo.cat === "adult"; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rhythm"]);
            inst.shockCount = 0;
            inst.hint = "CODE BLUE: Ventricular Fibrillation! Open CRISIS overlay: Call For Help, Start CPR, DEFIBRILLATE (200J), give Epinephrine and Amiodarone!";
            SimState.case.currentState.rhythm = "Vfib2";
        },
        onTick: function (inst) {
            var lbm = CcPatientWeight();
            var minShockJ = (lbm < 40) ? Math.max(4, Math.round(lbm * 2)) : 150;
            var gotShock = Boolean(SimState.hemo.defibedEnergy >= minShockJ && !SimState.hemo.syncedFlag);
            if (gotShock) {
                SimState.hemo.defibedEnergy = 0;
                inst.shockCount = (inst.shockCount || 0) + 1;
            }
            if (inst.shockCount >= 1 && (CcDrugCe("Epinephrine") >= 0.05 || CcDrugCe("Amiodarone") >= 0.05 || inst.shockCount >= 2)) {
                SimState.case.currentState.rhythm = "Sinus1";
            }
        },
        isResolved: function () { return SimState.case.currentState.rhythm === "Sinus1" && SimState.hemo.hr >= 45; },
        onResolve: function (inst) {
            SimState.hemo.defibedEnergy = 0;
            if (inst && inst.saved && inst.saved.rhythm && inst.saved.rhythm !== "Asystole1" && inst.saved.rhythm !== "Vfib2") {
                CcRestoreState(inst);
            }
        },
        explain: "Chaotic ventricular electrical activity producing zero cardiac output.",
        fixSummary: "Unsynchronized defibrillation (200J), high-quality CPR, Epinephrine 1 mg, Amiodarone 300 mg."
    },
    {
        id: "C59_asystole",
        name: "Profound Vagal Asystole Arrest",
        cat: "Cardiac Arrest",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rhythm"]);
            inst.hint = "CODE BLUE: Asystole! Stop surgery ('Stop Now!'), Start CPR, give Epinephrine 1 mg + Atropine!";
            SimState.case.currentState.rhythm = "Asystole1";
        },
        onTick: function () {
            var vagalRemoved = (SimState.case.surgeonModeStr === "stopped" || CcDrugCe("Atropine") >= 0.06 || CcDrugCe("Glycopyrrolate") >= 0.08);
            var resusActive = (SimState.hemo.doingCprFlag && (CcDrugCe("Epinephrine") >= 0.06 || CcDrugCe("Atropine") >= 0.06));
            if (vagalRemoved && resusActive) {
                SimState.case.currentState.rhythm = "Sinus1";
            }
        },
        isResolved: function () {
            var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
            var okHr = (cat === "neonatal") ? 85 : ((cat === "pediatric") ? 65 : 45);
            return SimState.case.currentState.rhythm === "Sinus1" && SimState.hemo.hr >= okHr;
        },
        onResolve: function (inst) {
            if (inst && inst.saved && inst.saved.rhythm && inst.saved.rhythm !== "Asystole1" && inst.saved.rhythm !== "Vfib2") {
                CcRestoreState(inst);
            }
        },
        explain: "Unopposed surgical vagal reflex or severe conduction arrest halting cardiac activity.",
        fixSummary: "Stop surgical traction, Start CPR immediately, give IV Epinephrine 1 mg / Atropine."
    },
    {
        id: "C31_circuit_disconnect",
        name: "Breathing Circuit Disconnect Under Drapes",
        cat: "Equipment",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return SimState.monitor.connectedFlag && SimState.vent.breathModeStr === "ventilator"; },
        onStart: function (inst) {
            inst.hint = "ALARM: Zero EtCO2 and low airway pressure - breathing circuit disconnected! Click 'Check Circuit' in Airway and Vent tab!";
            if (typeof AddCircuitFault === "function") AddCircuitFault("disconnect");
            else if (SimState && SimState.vent) SimState.vent.circuitFault = "disconnect";
        },
        onTick: function () {},
        isResolved: function () {
            if (typeof HasCircuitFault === "function") return !HasCircuitFault("disconnect");
            return !SimState || !SimState.vent || SimState.vent.circuitFault !== "disconnect";
        },
        onResolve: function () {},
        explain: "Loose circuit elbow halts alveolar ventilation and capnography.",
        fixSummary: "Inspect circuit via 'Check Circuit' button in Airway and Vent tab."
    },
    {
        id: "C32_exhausted_absorbent",
        name: "Exhausted CO2 Absorbent (Rebreathing)",
        cat: "Equipment",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return SimState.monitor.connectedFlag; },
        onStart: function (inst) {
            inst.hint = "ALERT: Rising baseline inspired and end-tidal CO2! Increase FGF or click 'Check Circuit' to replace CO2 absorbent canister!";
            if (typeof AddCircuitFault === "function") AddCircuitFault("exhaustedAbsorbent");
            else if (SimState && SimState.vent) SimState.vent.circuitFault = "exhaustedAbsorbent";
        },
        onTick: function () {},
        isResolved: function () {
            if (typeof HasCircuitFault === "function") return !HasCircuitFault("exhaustedAbsorbent");
            return !SimState || !SimState.vent || SimState.vent.circuitFault !== "exhaustedAbsorbent";
        },
        onResolve: function () {},
        explain: "Desiccated/exhausted soda lime fails to scrub exhaled CO2, causing hypercapnia.",
        fixSummary: "Click 'Check Circuit' to replace absorbent canister and temporarily raise fresh gas flow."
    },
    {
        id: "C48_pneumothorax",
        name: "Intraoperative Tension Pneumothorax",
        cat: "Respiratory",
        phases: ["maintenance"],
        clue: "Central line or upper abdominal/thoracic dissection.",
        eligible: function () { return true; },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Tension Pneumothorax! Hypotension, falling SpO2, very high PIP! Go to 100% O2, switch N2O off, and click 'Insert Chest Tube' (OR & Setup tab)!";
            PrpPneumothorax = true;
        },
        onTick: function () {},
        isResolved: function () { return !PrpPneumothorax && SimState.airway.insertedChestTubeFlag; },
        onResolve: function () {},
        explain: "Pleural air accumulation collapses ipsilateral lung and compresses mediastinum/vena cava.",
        fixSummary: "Ask surgeon to 'Insert Chest Tube' (OR & Setup tab), deliver 100% O2, avoid N2O."
    },
    {
        id: "C100_high_spinal",
        name: "High or Total Spinal Anesthesia",
        cat: "Anesthesia",
        phases: ["induction", "maintenance"],
        clue: "Planned neuraxial block; watch ascending sensory level.",
        eligible: function (ctx) { return !ctx.demo || (ctx.demo.cat !== "neonatal" && ctx.demo.cat !== "pediatric"); },
        trigger: function () {
            var nx = SimState.neuraxial;
            return Boolean(nx && nx.placed && (nx.type === "spinal" || nx.type === "epidural"));
        },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "baseHr", "spRate"]);
            inst.supported = false;
            inst.hint = "CRISIS: High Spinal! Ascending block with hypotension, bradycardia, and apnea. Secure airway, ventilate with 100% O2, give Epinephrine/Atropine/Phenylephrine + IVF!";
            if (SimState.neuraxial) {
                SimState.neuraxial.highSpinalActive = true;
                SimState.neuraxial.blockLevel = Math.max(SimState.neuraxial.blockLevel || 0, 21);
                SimState.neuraxial.targetBlockLevel = Math.max(SimState.neuraxial.targetBlockLevel || 0, 22);
                SimState.neuraxial.blockDensity = Math.max(SimState.neuraxial.blockDensity || 0, 0.92);
            }
            CcDropBp(inst, 0.40, 0.36);
            SimState.case.currentState.baseHr = Math.max(34, Math.round((SimState.case.currentState.baseHr || 72) - 24));
            SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
        },
        onTick: function (inst, dt) {
            var airwayOk = (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico");
            var pressorOk = (CcDrugCe("Epinephrine") >= 0.05 || CcDrugCe("Ephedrine") >= 0.12 || CcDrugCe("Phenylephrine") >= 0.15 || CcDrugCe("Norepinephrine") >= 0.04 || CcDrugCe("Atropine") >= 0.05);
            if (airwayOk && pressorOk) {
                inst.supported = true;
                CcRecoverBp(inst, dt, 2.4, 1.5);
                SimState.case.currentState.baseHr = Math.min(inst.saved.baseHr, SimState.case.currentState.baseHr + 1.2 * dt);
                SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
            }
        },
        isResolved: function (inst) {
            var airwayOk = (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico");
            return Boolean(inst.supported && airwayOk && SimState.gas.spo2 >= 93 && SimState.hemo.abpM >= CcMinMapForPatient() + 2);
        },
        onResolve: function (inst) {
            if (SimState.neuraxial) {
                SimState.neuraxial.highSpinalActive = false;
                SimState.neuraxial.convertedToGa = true;
            }
            CcRestoreState(inst);
        },
        explain: "Cephalad intrathecal spread blocks cardioaccelerator fibers (T1-T4) and phrenic/brainstem respiratory drive.",
        fixSummary: "Immediate airway protection and 100% O2 ventilation, IV vasopressor (Epinephrine/Ephedrine/Phenylephrine), Atropine, and fluid resuscitation."
    },
    {
        id: "C101_last_toxicity",
        name: "Local Anesthetic Systemic Toxicity (LAST)",
        cat: "Pharmacology",
        phases: ["induction", "maintenance"],
        clue: "High-dose local anesthetic or epidural catheter dosing.",
        eligible: function () { return true; },
        trigger: function () {
            var nx = SimState.neuraxial;
            return Boolean(CcDrugCe("Lidocaine") >= 2.2 || (nx && nx.placed && nx.type === "epidural"));
        },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "baseHr", "spRate"]);
            inst.lipidGiven = false;
            inst.hint = "CRISIS: Suspected LAST! Tinnitus, arrhythmias, hypotension! Stop local anesthetic, ventilate with 100% O2, and give LipidEmulsion 1.5 mL/kg IV bolus!";
            if (SimState.neuraxial) SimState.neuraxial.tinnitusActive = true;
            CcDropBp(inst, 0.30, 0.28);
            SimState.case.currentState.baseHr = Math.max(36, Math.round((SimState.case.currentState.baseHr || 75) - 18));
            SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("LipidEmulsion") >= 0.08) {
                inst.lipidGiven = true;
                if (SimState.neuraxial) SimState.neuraxial.tinnitusActive = false;
                CcRecoverBp(inst, dt, 2.5, 1.5);
                SimState.case.currentState.baseHr = Math.min(inst.saved.baseHr, SimState.case.currentState.baseHr + 1.0 * dt);
                SimState.case.currentState.spRate = SimState.case.currentState.baseHr;
            }
        },
        isResolved: function (inst) {
            var cat = (typeof GetPatientAgeCategory === "function") ? GetPatientAgeCategory(CcPatientWeight()) : "adult";
            var minHr = (cat === "neonatal") ? 85 : ((cat === "pediatric") ? 65 : 48);
            return Boolean(inst.lipidGiven && SimState.hemo.abpM >= CcMinMapForPatient() + 2 && SimState.hemo.hr >= minHr);
        },
        onResolve: function (inst) {
            if (SimState.neuraxial) SimState.neuraxial.tinnitusActive = false;
            CcRestoreState(inst);
        },
        explain: "Intravascular absorption or overdose of local anesthetic blocks cardiac Na+ channels causing arrhythmias and cardiovascular collapse.",
        fixSummary: "Stop local anesthetic, secure airway with 100% O2, administer LipidEmulsion 20% 1.5 mL/kg bolus (plus infusion), and support perfusion with reduced-dose Epinephrine."
    },
    {
        id: "C102_failed_neuraxial",
        name: "Failed or Patchy Neuraxial Block",
        cat: "Anesthesia",
        phases: ["maintenance"],
        clue: "Primary neuraxial plan with risk of patchy coverage.",
        eligible: function (ctx) { return Boolean(ctx.technique === "spinal" || ctx.technique === "epidural"); },
        trigger: function () {
            var nx = SimState.neuraxial;
            return Boolean(nx && nx.placed && !nx.convertedToGa);
        },
        onStart: function (inst) {
            CcSaveState(inst, ["baseHr", "spRate", "baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.hint = "ALERT: Patchy neuraxial block with breakthrough surgical pain! Deepen/convert to GA (Propofol + airway) and provide analgesia.";
            if (SimState.neuraxial) {
                SimState.neuraxial.patchy = true;
                SimState.neuraxial.blockDensity = Math.min(SimState.neuraxial.blockDensity || 0, 0.30);
                SimState.neuraxial.gaConversionRequired = true;
                SimState.neuraxial.gaConversionReason = "Patchy block during surgery";
            }
            CcRaiseHr(inst, 18);
            SimState.case.currentState.baseAbpS = Math.min(200, Math.round(SimState.case.currentState.baseAbpS + 16));
            SimState.case.currentState.baseAbpD = Math.min(120, Math.round(SimState.case.currentState.baseAbpD + 10));
            SimState.case.currentState.baseAbpM = Math.round((SimState.case.currentState.baseAbpS + 2 * SimState.case.currentState.baseAbpD) / 3);
        },
        onTick: function () {},
        isResolved: function () {
            var airwayOk = (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico");
            return Boolean(airwayOk && (SimState.drugs.doa >= 0.55 || SimState.gas.mac >= 0.60));
        },
        onResolve: function (inst) {
            if (SimState.neuraxial) SimState.neuraxial.convertedToGa = true;
            CcRestoreState(inst);
        },
        explain: "Incomplete dermatomal spread or unilateral catheter tip leads to intraoperative breakthrough pain requiring general anesthesia conversion.",
        fixSummary: "Communicate with surgeon, induce general anesthesia with airway protection, and treat pain."
    },
    {
        id: "C103_wet_tap",
        name: "Accidental Dural Puncture (Wet Tap)",
        cat: "Anesthesia",
        phases: ["induction"],
        clue: "Difficult lumbar landmark anatomy.",
        eligible: function (ctx) { return Boolean(ctx.technique === "epidural" || ctx.technique === "combined"); },
        trigger: function () {
            var nx = SimState.neuraxial;
            return Boolean(nx && nx.placed && nx.type === "epidural");
        },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM"]);
            inst.acknowledged = false;
            inst.hint = "ALERT: Accidental dural puncture (CSF return)! Beware high block if redosing epidural; monitor hemodynamics closely, give IV crystalloid/vasopressor, and document for PDPH follow-up.";
            CcDropBp(inst, 0.22, 0.20);
        },
        onTick: function (inst, dt) {
            if (SimState.fluids.totalLr + SimState.fluids.totalNs + SimState.fluids.totalPl >= CcFluidScaled(250) || CcDrugCe("Phenylephrine") >= 0.08 || CcDrugCe("Ephedrine") >= 0.08) {
                inst.acknowledged = true;
                CcRecoverBp(inst, dt, 1.8, 1.1);
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.acknowledged && SimState.hemo.abpM >= CcMinMapForPatient() + 2);
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Epidural needle breached the dura, creating risk of post-dural puncture headache and exaggerated intrathecal spread from subsequent epidural boluses.",
        fixSummary: "Treat hemodynamic dip with IVF/vasopressor, avoid standard large epidural top-ups, and plan PDPH counseling/monitoring."
    },
    {
        id: "C104_airway_fire",
        name: "Intraoperative Airway Fire",
        cat: "Airway",
        phases: ["maintenance"],
        clue: "Shared airway procedure with high FiO2 and electrocautery/laser.",
        eligible: function (ctx) { return Boolean(ctx.specialty === "thoracic" || ctx.specialty === "peds"); },
        trigger: function () { return SimState.case.surgeonModeStr === "operating" && SimState.monitor.connectedFlag && SimState.gas.fiO2 > 35; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "breathSoundsMsg"]);
            inst.stoppedFire = false;
            inst.hint = "CODE RED: AIRWAY FIRE! Click 'Stop!' surgery, drop FiO2 to 21% (AIR) or disconnect, click 'Flood Field' (OR + Setup), then re-secure airway and oxygenate!";
            SimState.case.currentState.contPip = CcScaledPip(34);
            SimState.case.currentState.sat20 = 78;
            SimState.case.currentState.sat40 = 86;
            SimState.case.currentState.breathSoundsMsg = "Sooty secretions and thermal edema; coarse stridor/wheezing.";
        },
        onTick: function (inst) {
            var gasSafe = (!SimState.monitor.connectedFlag || SimState.gas.fiO2 <= 30);
            if (gasSafe && SimState.ui.floodedFieldFlag) {
                inst.stoppedFire = true;
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.stoppedFire && SimState.monitor.connectedFlag && SimState.gas.spo2 >= 92);
        },
        onResolve: function (inst) {
            SimState.ui.floodedFieldFlag = false;
            CcRestoreState(inst);
        },
        explain: "Oxidizer-rich airway gas combined with cautery/laser ignites ETT or drapes inside the upper airway.",
        fixSummary: "Stop surgery, cut O2/N2O immediately, flood field with saline, remove burnt tube if needed, then re-establish airway and ventilate."
    },
    {
        id: "C105_vae",
        name: "Venous Air Embolism (VAE)",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        clue: "Head-up/sitting/beach chair venous exposure above heart level.",
        eligible: function (ctx) { return Boolean(ctx.specialty === "neuro" || (ctx.template && ctx.template.position === "beachChair")); },
        trigger: function () { return SimState.case.surgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "cvp", "papS", "papD", "papM", "sat20", "sat40"]);
            inst.etco2Drop = 14;
            inst.resus = false;
            inst.hint = "CRISIS: Venous Air Embolism! Sudden EtCO2 drop, hypotension, falling SpO2! Call 'Flood Field' (OR + Setup), go to 100% O2, turn N2O OFF, level table, and support BP!";
            CcDropBp(inst, 0.34, 0.30);
            SimState.case.currentState.cvp = Math.min(28, (SimState.case.currentState.cvp || 8) + 8);
            SimState.case.currentState.papS = Math.min(68, (SimState.case.currentState.papS || 24) + CcScaledPapDelta(18));
            SimState.case.currentState.papD = Math.min(38, (SimState.case.currentState.papD || 10) + CcScaledPapDelta(10));
            SimState.case.currentState.papM = Math.round((SimState.case.currentState.papS + 2 * SimState.case.currentState.papD) / 3);
            SimState.case.currentState.sat20 = 78;
            SimState.case.currentState.sat40 = 86;
        },
        onTick: function (inst, dt) {
            var flooded = Boolean(SimState.ui.floodedFieldFlag);
            var n2oOff = (SimState.vent.carrierStr !== "N2O");
            var highO2 = (SimState.gas.fiO2 >= 90);
            var pressorOk = (CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Norepinephrine") >= 0.04 || CcDrugCe("Phenylephrine") >= 0.14 || CcDrugCe("Ephedrine") >= 0.12);
            if (flooded && n2oOff && highO2 && pressorOk) {
                inst.resus = true;
                inst.etco2Drop = Math.max(0, (inst.etco2Drop || 0) - 2.0 * dt);
                CcRecoverBp(inst, dt, 2.2, 1.4);
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.resus && (inst.etco2Drop || 0) <= 2 && SimState.hemo.abpM >= CcMinMapForPatient() + 2);
        },
        onResolve: function (inst) {
            inst.etco2Drop = 0;
            CcRestoreState(inst);
        },
        explain: "Air entrained into open non-collapsing veins creates RV air lock, abrupt pulmonary dead space (EtCO2 plunge), and obstructive shock.",
        fixSummary: "Flood surgical field, switch to 100% O2 (N2O off), level/Trendelenburg table, support with vasopressor/inotrope."
    },
    {
        id: "C106_transfusion_rxn",
        name: "Acute Hemolytic Transfusion Reaction",
        cat: "Hematology",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return Number(SimState.fluids.totalPrbc || 0) >= CcFluidScaled(150); },
        onStart: function (inst) {
            CcSaveState(inst, ["baseAbpS", "baseAbpD", "baseAbpM", "baseHr", "spRate", "skinMsg"]);
            inst.treated = false;
            inst.hint = "CRISIS: Suspected acute transfusion reaction! Stop PRBC infusion, give crystalloid IVF, Hydrocortisone/Diphenhydramine, and Epinephrine/vasopressor for shock!";
            CcDropBp(inst, 0.30, 0.28);
            CcRaiseHr(inst, 26);
            SimState.hemo.deltaTemp = Math.min(2.2, (SimState.hemo.deltaTemp || 0) + 1.2);
            SimState.case.currentState.skinMsg = "Flushed skin and urticaria following blood transfusion.";
        },
        onTick: function (inst, dt) {
            var stoppedPrbc = (SimState.fluids.iv !== "Packed red blood cells" && SimState.fluids.iv !== "PRBC");
            var treated = (CcDrugCe("Hydrocortisone") >= 0.05 || CcDrugCe("Diphenhydramine") >= 0.05 || CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Phenylephrine") >= 0.14);
            if (stoppedPrbc && treated) {
                inst.treated = true;
                CcRecoverBp(inst, dt, 2.1, 1.3);
                SimState.hemo.deltaTemp = Math.max(0, (SimState.hemo.deltaTemp || 0) - 0.04 * dt);
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.treated && SimState.hemo.abpM >= CcMinMapForPatient() + 4);
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Immune-mediated intravascular hemolysis triggers fever, flushing, tachycardia, hypotension, and coagulopathy.",
        fixSummary: "Stop PRBC immediately, maintain urine output with crystalloids, give antihistamine/steroid and vasopressor support."
    },
    {
        id: "C107_neck_hematoma",
        name: "Expanding Post-Thyroidectomy Neck Hematoma",
        cat: "Airway",
        phases: ["emergence"],
        clue: "Neck dissection; risk of postoperative airway compression.",
        eligible: function (ctx) { return Boolean(ctx.template && ctx.template.id === "thor_thyroid"); },
        trigger: function () { return SimState.case.surgeonModeStr === "closing" || SimState.case.surgeonModeStr === "done"; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "breathSoundsMsg", "baseHr", "spRate"]);
            inst.reopened = false;
            inst.hint = "CRISIS: Expanding neck hematoma compressing airway! High PIP/stridor and desaturation. Call surgeon ('Stop!' / open wound), deliver 100% O2, and re-secure ETT if extubated!";
            SimState.case.currentState.contPip = CcScaledPip(37);
            SimState.case.currentState.sat20 = 76;
            SimState.case.currentState.sat40 = 85;
            SimState.case.currentState.breathSoundsMsg = "Upper airway stridor with tracheal compression.";
            CcRaiseHr(inst, 22);
        },
        onTick: function (inst) {
            var airwaySafe = (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "crico");
            if (airwaySafe && SimState.gas.fiO2 >= 80) {
                inst.reopened = true;
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.reopened && SimState.gas.spo2 >= 93);
        },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Arterial or venous bleeding inside a closed neck compartment rapidly causes venous congestion, glottic edema, and airway obstruction.",
        fixSummary: "Immediate surgical decompression of sutures, 100% O2, and definitive re-intubation or surgical airway."
    }
];

function ctxHasTubeEarlier() {
    return Boolean(SimState.case.currentCase && SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.hadAdvancedAirway);
}
