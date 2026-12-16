"use strict";

// ============================================================================
// COMPLICATION CATALOG FOR CAREER MODE & DYNAMIC CRISIS DIRECTOR
// ============================================================================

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
        if (inst.saved[k] === undefined && CurrentState) {
            inst.saved[k] = CurrentState[k];
        }
    }
}

function CcRestoreState(inst) {
    if (!inst.saved || !CurrentState) return;
    for (var k in inst.saved) {
        if (Object.prototype.hasOwnProperty.call(inst.saved, k)) {
            CurrentState[k] = inst.saved[k];
        }
    }
}

var ComplicationCatalog = [
    // ==================== REACTIVE / IATROGENIC COMPLICATIONS ====================
    {
        id: "C11_cefazolin_anaph",
        name: "Cefazolin Anaphylaxis",
        cat: "Allergy",
        phases: ["induction", "maintenance"],
        trigger: function () { return CcDrugActive("Cefazolin", 0.05); },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "sat100", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Anaphylaxis after Cefazolin! Give Epinephrine, 100% O2, IVF bolus, Hydrocortisone/Diphenhydramine, Albuterol.";
            PddBaseAbpS = Math.max(55, PddBaseAbpS - 55);
            PddBaseAbpD = Math.max(32, PddBaseAbpD - 30);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            PddBaseHr = Math.min(155, PddBaseHr + 38);
            CurrentState.contPip = 38;
            CurrentState.sat20 = 78; CurrentState.sat40 = 86; CurrentState.sat100 = 92;
            CurrentState.breathSoundsMsg = "Diffuse expiratory wheezing; high peak pressures.";
            CurrentState.skinMsg = "Flushed urticarial rash across chest and neck.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 2.2 * dt);
                PddBaseAbpD = Math.min(CurrentCase.patient.baseAbpD, PddBaseAbpD + 1.2 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
                CurrentState.contPip = Math.max(inst.saved.contPip || 22, CurrentState.contPip - 0.8 * dt);
            }
        },
        isResolved: function (inst) {
            return Boolean(inst.epiGiven && PddAbpM >= 60 && PrpSpO2 >= 92);
        },
        onResolve: function (inst) {
            CcRestoreState(inst);
            PddBaseHr = CurrentCase.patient.baseHr;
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
            CcSaveState(inst, ["contPip", "sat20", "sat40", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Severe anaphylactic shock following Rocuronium! Give Epinephrine + IVF bolus + 100% O2.";
            PddBaseAbpS = Math.max(52, PddBaseAbpS - 58);
            PddBaseAbpD = Math.max(30, PddBaseAbpD - 32);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            PddBaseHr = Math.min(160, PddBaseHr + 42);
            CurrentState.contPip = 39;
            CurrentState.sat20 = 76; CurrentState.sat40 = 85;
            CurrentState.breathSoundsMsg = "Tight bilateral wheezing, elevated PIP.";
            CurrentState.skinMsg = "Generalized erythema and periorbital edema.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 2.4 * dt);
                PddBaseAbpD = Math.min(CurrentCase.patient.baseAbpD, PddBaseAbpD + 1.3 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function (inst) { return Boolean(inst.epiGiven && PddAbpM >= 60 && PrpSpO2 >= 92); },
        onResolve: function (inst) { CcRestoreState(inst); PddBaseHr = CurrentCase.patient.baseHr; },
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
            CcSaveState(inst, ["contPip", "breathSoundsMsg", "skinMsg"]);
            inst.hint = "CRISIS: Anaphylaxis after Succinylcholine! Administer Epinephrine, IVF, 100% O2.";
            PddBaseAbpS = Math.max(54, PddBaseAbpS - 54);
            PddBaseAbpD = Math.max(32, PddBaseAbpD - 28);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            PddBaseHr = Math.min(158, PddBaseHr + 40);
            CurrentState.contPip = 37;
            CurrentState.breathSoundsMsg = "Marked bronchospasm after induction.";
            CurrentState.skinMsg = "Flushed skin and urticaria.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Epinephrine") >= 0.08) inst.epiGiven = true;
            if (inst.epiGiven) {
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 2.2 * dt);
                PddBaseAbpD = Math.min(CurrentCase.patient.baseAbpD, PddBaseAbpD + 1.2 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function (inst) { return Boolean(inst.epiGiven && PddAbpM >= 60); },
        onResolve: function (inst) { CcRestoreState(inst); PddBaseHr = CurrentCase.patient.baseHr; },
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
            inst.hint = "ALERT: Protamine reaction — hypotension & elevated PA pressure. Support BP & ventilate with 100% O2.";
            PddBaseAbpS = Math.max(66, PddBaseAbpS - 36);
            PddBaseAbpM = Math.max(45, PddBaseAbpM - 24);
            PddBasePapS += 18;
            PddBasePapM += 12;
        },
        onTick: function () {},
        isResolved: function (inst) { return (CaseTimeInSec - inst.startTimeSec >= 35) && PddAbpM >= 62; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
            PddBasePapS = StateDefault.papS;
            PddBasePapM = StateDefault.papM;
        },
        explain: "Rapid protamine administration can release thromboxane A2 causing acute RV afterload surge and systemic hypotension.",
        fixSummary: "Stop protamine, support SVR/RV with Epinephrine/vasopressors, 100% O2."
    },
    {
        id: "C15_albumin_rxn",
        name: "Albumin Infusion Reaction",
        cat: "Allergy",
        phases: ["maintenance"],
        trigger: function () { return PddTalb >= 250 && PddAbpM < 65; },
        onStart: function (inst) {
            inst.hint = "Hypotension & flushing following Albumin administration. Support BP with vasopressors and Diphenhydramine.";
            PddBaseAbpS = Math.max(68, PddBaseAbpS - 28);
            PddBaseAbpM = Math.max(46, PddBaseAbpM - 18);
        },
        onTick: function () {},
        isResolved: function (inst) { return (CaseTimeInSec - inst.startTimeSec >= 30) && PddAbpM >= 65; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
        },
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
            inst.hint = "Morphine histamine release: mild hypotension & flushing. Support BP with Phenylephrine/Ephedrine or IVF.";
            PddBaseAbpS = Math.max(72, PddBaseAbpS - 24);
            PddBaseAbpM = Math.max(48, PddBaseAbpM - 16);
        },
        onTick: function () {},
        isResolved: function (inst) { return (CaseTimeInSec - inst.startTimeSec >= 25) && PddAbpM >= 62; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
        },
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
            CurrentState.contPip = 44;
            CurrentState.breathSoundsMsg = "Silent chest, extreme resistance to bag ventilation (thoracic rigidity).";
        },
        onTick: function () {},
        isResolved: function () { return PddNmb >= 0.5 || CcDrugCe("Naloxone") >= 0.2 || (PddDoa < 0.3 && CcDrugCe("Fentanyl") < 0.3); },
        onResolve: function (inst) { CcRestoreState(inst); },
        explain: "Central mu-receptor mediated thoracoabdominal skeletal muscle rigidity impairing ventilation.",
        fixSummary: "Administer fast-acting neuromuscular blocker (Succinylcholine or Rocuronium) or Naloxone."
    },
    {
        id: "C22_esoph_ett",
        name: "Esophageal Intubation",
        cat: "Airway",
        phases: ["induction"],
        trigger: function () { return UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeInEsophagus"; },
        onStart: function (inst) { inst.hint = "CRITICAL: Absent EtCO2 & falling SpO2 — esophageal intubation! Verify by laryngoscopy/FO and re-intubate trachea."; },
        onTick: function () {},
        isResolved: function () { return UserAirwayStr !== "tube" || PrpTubeStatusStr === "tubeInTrachea"; },
        onResolve: function () {},
        explain: "ETT positioned posteriorly in esophagus delivers zero alveolar ventilation.",
        fixSummary: "Remove esophageal tube immediately, mask ventilate with 100% O2, and re-intubate."
    },
    {
        id: "C24_ett_above",
        name: "Supraglottic / Shallow ETT Migration",
        cat: "Airway",
        phases: ["maintenance"],
        trigger: function () { return UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeAboveCords"; },
        onStart: function (inst) { inst.hint = "ETT tip migrated above vocal cords! Advance tube depth on Airway tab."; },
        onTick: function () {},
        isResolved: function () { return UserAirwayStr !== "tube" || PrpTubeStatusStr === "tubeInTrachea"; },
        onResolve: function () {},
        explain: "Shallow ETT depth withdraws cuff above the glottis causing massive circuit leak.",
        fixSummary: "Advance ETT back to appropriate centimeter mark."
    },
    {
        id: "C30_lma_leak",
        name: "LMA Positive-Pressure Leak",
        cat: "Airway",
        phases: ["maintenance"],
        trigger: function () { return UserAirwayStr === "lma" && PrpMonPip > 24; },
        onStart: function (inst) { inst.hint = "Airway pressure >24 cmH2O causing LMA leak. Lower TV/Pinsp or convert to ETT."; },
        onTick: function () {},
        isResolved: function () { return UserAirwayStr !== "lma" || PrpMonPip <= 22; },
        onResolve: function () {},
        explain: "Supraglottic seal fails above ~24 cmH2O risking gastric insufflation.",
        fixSummary: "Reduce inspiratory pressure/tidal volume or place an ETT."
    },
    {
        id: "C40_psv_apnea",
        name: "PSV Apnea",
        cat: "Ventilation",
        phases: ["maintenance"],
        trigger: function () { return UserBreathModeStr === "ventilator" && UserVentSubMode === "PSV" && PrpSpontEffort < 0.15; },
        onStart: function (inst) { inst.hint = "Patient apneic on PSV! Switch to VC-CMV/PC-CMV, enable Apnea Backup, or lighten anesthetic/opioid."; },
        onTick: function () {},
        isResolved: function () { return UserBreathModeStr !== "ventilator" || UserVentSubMode !== "PSV" || PrpSpontEffort >= 0.25; },
        onResolve: function () {},
        explain: "Deep anesthesia or opioid suppresses respiratory drive below PSV trigger threshold.",
        fixSummary: "Switch ventilator to controlled ventilation (VC-CMV or PC-CMV)."
    },
    {
        id: "C53_neo_brady",
        name: "Neostigmine-Induced Muscarinic Bradycardia",
        cat: "Pharmacology",
        phases: ["emergence"],
        trigger: function () { return CcDrugCe("Neostigmine") >= 0.25 && CcDrugCe("Glycopyrrolate") < 0.08 && CcDrugCe("Atropine") < 0.08 && PddHr < 52; },
        onStart: function (inst) {
            inst.hint = "Severe bradycardia after unopposed Neostigmine! Administer Glycopyrrolate or Atropine.";
            PddBaseHr = Math.max(34, PddBaseHr - 28);
        },
        onTick: function () {},
        isResolved: function () { return CcDrugCe("Glycopyrrolate") >= 0.08 || CcDrugCe("Atropine") >= 0.08 || PddHr >= 58; },
        onResolve: function () { PddBaseHr = CurrentCase.patient.baseHr; },
        explain: "Cholinergic muscarinic stimulation of SA/AV nodes without co-administered anticholinergic.",
        fixSummary: "Administer Glycopyrrolate 0.4 mg or Atropine 0.5 mg."
    },
    {
        id: "C64_ns_acidosis",
        name: "Hyperchloremic Acidosis (Excessive Normal Saline)",
        cat: "Metabolic",
        phases: ["maintenance"],
        trigger: function () { return PddTns >= 2500; },
        onStart: function (inst) {
            inst.hint = "Large Normal Saline volume (>2.5L) causing non-anion gap metabolic acidosis. Switch to LR or Plasma-Lyte.";
            PddAddedBicarb -= 4.0;
        },
        onTick: function () {},
        isResolved: function () { return PddTlr + PddTpl >= 500 || PrpArtPh >= 7.32; },
        onResolve: function () { PddAddedBicarb += 2.0; },
        explain: "0.9% NaCl supraphysiologic chloride load reduces strong ion difference.",
        fixSummary: "Transition IV maintenance/resuscitation to balanced crystalloid (LR or Plasma-Lyte)."
    },
    {
        id: "C66_insulin_hypoglycemia",
        name: "Iatrogenic Hypoglycemia",
        cat: "Metabolic",
        phases: ["maintenance", "emergence"],
        trigger: function () { return PrpGlucose < 60; },
        onStart: function (inst) { inst.hint = "CRITICAL HYPOGLYCEMIA (Glucose < 60 mg/dL)! Administer Dextrose 50% (D50) immediately."; },
        onTick: function () {},
        isResolved: function () { return PrpGlucose >= 75; },
        onResolve: function () {},
        explain: "Excessive insulin administration depletes circulating glucose.",
        fixSummary: "Administer Dextrose50 IV bolus and recheck blood glucose."
    },
    {
        id: "C70_hypocalcemia",
        name: "Citrate-Induced Hypocalcemia (Massive PRBC)",
        cat: "Metabolic",
        phases: ["maintenance"],
        trigger: function () { return PddTprbc >= 900 && (SimState.abg.calciumLoad || 0) < 1; },
        onStart: function (inst) {
            inst.hint = "Massive transfusion citrate toxicity — hypotension from hypocalcemia! Give IV Calcium.";
            PddBaseAbpS = Math.max(70, PddBaseAbpS - 25);
            PddBaseAbpM = Math.max(48, PddBaseAbpM - 16);
        },
        onTick: function () {},
        isResolved: function () { return CcDrugCe("Calcium") >= 0.1 || (SimState.abg.calciumLoad || 0) >= 0.5; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
        },
        explain: "Banked PRBC citrate chelates ionized calcium, depressing myocardial contractility and SVR.",
        fixSummary: "Administer Calcium Chloride / Gluconate bolus."
    },
    {
        id: "C71_hypoxic_mix",
        name: "Hypoxic Fresh Gas Mixture",
        cat: "Equipment",
        phases: ["induction", "maintenance", "emergence"],
        trigger: function () { return UserCaseRunning && PrpTotalFlow > 0 && UserSetO2Pct < 21; },
        onStart: function (inst) { inst.hint = "ALARM: Hypoxic inspired O2 mixture! Increase FiO2 / hit O2+ flush."; },
        onTick: function () {},
        isResolved: function () { return PrpFiO2 >= 25; },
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
        onStart: function (inst) { inst.hint = "CRISIS: High APL pressure caused tension pneumothorax! Lower APL, go to 100% O2, and place Chest Tube (OR & Setup tab)."; },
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
        trigger: function () { return UserSurgeonModeStr === "operating" && PddDoa < 0.42 && PddNmb >= 0.6; },
        onStart: function (inst) {
            inst.hint = "WARNING: Patient paralyzed with inadequate hypnotic depth (DOA low, HR/BP rising)! Increase volatile agent or give Propofol.";
            PddBaseHr = Math.min(138, PddBaseHr + 24);
            PddBaseAbpS = Math.min(185, PddBaseAbpS + 32);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
        },
        onTick: function () {},
        isResolved: function () { return PddDoa >= 0.65 || UserSurgeonModeStr !== "operating"; },
        onResolve: function () {
            PddBaseHr = CurrentCase.patient.baseHr;
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
        },
        explain: "Neuromuscular blockade masks movement while insufficient hypnotic/MAC allows awareness and sympathetic surge.",
        fixSummary: "Deepen volatile anesthetic or give IV hypnotic (Propofol/Midazolam) + analgesia."
    },
    {
        id: "C76_overdose",
        name: "Volatile / Hypnotic Overdose",
        cat: "Anesthesia",
        phases: ["maintenance"],
        trigger: function () { return (PrpMac > 2.4 || PddDoa > 1.8) && PddAbpM < 55; },
        onStart: function (inst) { inst.hint = "Severe hypotension from excessive anesthetic depth! Dial down vaporizer & support BP."; },
        onTick: function () {},
        isResolved: function () { return PrpMac <= 1.6 && PddAbpM >= 60; },
        onResolve: function () {},
        explain: "Excessive MAC causes profound myocardial depression and systemic vasodilation.",
        fixSummary: "Decrease vaporizer concentration, increase FGF, and give Ephedrine/Phenylephrine."
    },
    {
        id: "C77_diffusion_hypoxia",
        name: "Nitrous Oxide Diffusion Hypoxia",
        cat: "Gas",
        phases: ["emergence"],
        trigger: function () { return PrpAlvN2O > 25 && UserCarrierStr === "AIR" && UserSetO2Pct < 30 && PrpSpO2 < 91; },
        onStart: function (inst) { inst.hint = "Diffusion hypoxia on emergence after N2O! Deliver 100% O2 for 3-5 minutes."; },
        onTick: function () {},
        isResolved: function () { return PrpAlvN2O < 8 || PrpSpO2 >= 94; },
        onResolve: function () {},
        explain: "Rapid outpouring of N2O into alveoli dilutes alveolar O2 and CO2 when discontinuing N2O onto room air.",
        fixSummary: "Switch to 100% O2 at high fresh gas flow."
    },
    {
        id: "C78_n2o_expansion",
        name: "N2O Expansion of Closed Air Space",
        cat: "Gas",
        phases: ["maintenance"],
        trigger: function () { return Boolean(PrpPneumothorax) && PrpAlvN2O > 20; },
        onStart: function (inst) { inst.hint = "N2O is expanding pneumothorax gas space! Switch carrier gas immediately from N2O to AIR / 100% O2."; },
        onTick: function () {},
        isResolved: function () { return UserCarrierStr === "AIR"; },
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
        trigger: function () { return UserVaporizerAmount > 0.4 && UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "ALERT: Delivered agent falling despite dial set! Use 'Check Circuit' on Airway & Vent tab to refill/reseat vaporizer.";
            if (SimState && SimState.vent) SimState.vent.circuitFault = "vaporizerEmpty";
        },
        onTick: function () {},
        isResolved: function () { return !SimState || !SimState.vent || SimState.vent.circuitFault !== "vaporizerEmpty"; },
        onResolve: function () {
            if (typeof RenderDarkVaporizerCanister === "function") {
                RenderDarkVaporizerCanister(UserVaporizerStr, UserVaporizerAmount);
            }
        },
        explain: "Depleted or unseated vaporizer drops inspired anesthetic concentration causing light anesthesia.",
        fixSummary: "Click 'Check Circuit' in Airway & Vent tab to refill and reseat the vaporizer."
    },
    {
        id: "C80_peep_collapse",
        name: "Excessive PEEP Hypotension",
        cat: "Ventilation",
        phases: ["maintenance"],
        trigger: function () { return UserPeep >= 12.5 && PddAbpM < 58 && PddCvp >= 12; },
        onStart: function (inst) { inst.hint = "High PEEP reducing venous return & cardiac output! Lower PEEP and give IV fluid bolus."; },
        onTick: function () {},
        isResolved: function () { return UserPeep <= 7.5 && PddAbpM >= 60; },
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
            inst.hint = "CRISIS: Severe hyperkalemia & peaked T-waves/VT after Succinylcholine! Give Calcium, Insulin+D50, SodiumBicarb, hyperventilate!";
            PddDeltaPot += 2.3;
            CurrentState.rhythm = "St3";
        },
        onTick: function (inst) {
            if (PrpPotassium >= 6.8 && CurrentState.rhythm === "St3") CurrentState.rhythm = "Vtach3";
        },
        isResolved: function () { return PrpPotassium <= 5.5 || CcDrugCe("Calcium") >= 0.15; },
        onResolve: function (inst) {
            PddDeltaPot = Math.min(PddDeltaPot, 0.4);
            CurrentState.rhythm = "Sinus1";
        },
        explain: "Succinylcholine depolarizes upregulated extrajunctional ACh receptors in occult myopathy, releasing massive K+.",
        fixSummary: "IV Calcium to stabilize myocardium, Insulin + D50, SodiumBicarb, and hyperventilate."
    },
    {
        id: "C85_peds_overdose",
        name: "Pediatric Medication Overdose",
        cat: "Pharmacology",
        phases: ["induction", "maintenance"],
        eligible: function (ctx) { return ctx.demo && (ctx.demo.cat === "neonatal" || ctx.demo.cat === "pediatric"); },
        trigger: function () { return (PddDoa > 1.7 || CcDrugCe("Propofol") > 3.2) && PddAbpM < 44; },
        onStart: function (inst) { inst.hint = "Pediatric hypotension from relative induction overdose! Support BP & give fluid bolus."; },
        onTick: function () {},
        isResolved: function () { return PddAbpM >= 50; },
        onResolve: function () {},
        explain: "Weight-unadjusted bolus dosing rapidly depresses pediatric cardiac output and SVR.",
        fixSummary: "Pause anesthetic agent, support BP with Epinephrine/Ephedrine and LR bolus."
    },
    {
        id: "C91_heparin_bleed",
        name: "Unreversed Heparin Surgical Bleeding",
        cat: "Hematology",
        phases: ["maintenance"],
        trigger: function () { return CcDrugCe("Heparin") >= 0.35 && CcDrugCe("Protamine") < 0.05 && PddTebl > 250; },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl"]);
            inst.hint = "Persistent surgical bleeding from active Heparin anticoagulation! Reverse with Protamine and transfuse if Hct low.";
            CurrentState.rateEbl = Math.max(CurrentState.rateEbl || 0, 260);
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
        trigger: function () { return UserSurgeonModeStr !== "done" && PddNmb >= 0.35 && UserAirwayStr === "none" && ctxHasTubeEarlier(); },
        onStart: function (inst) { inst.hint = "CRISIS: Airway lost while still paralyzed! Mask ventilate, reverse NMB (Sugammadex/Neostigmine), or re-intubate."; },
        onTick: function () {},
        isResolved: function () { return PddNmb < 0.2 || UserAirwayStr === "tube" || UserAirwayStr === "lma"; },
        onResolve: function () {},
        explain: "Removing ETT with TOF <4/4 causes upper airway obstruction and hypoventilation.",
        fixSummary: "Support airway with mask/oral AW and reverse NMB completely."
    },
    {
        id: "C99_stage2_extub",
        name: "Stage 2 Excitement Laryngospasm on Extubation",
        cat: "Emergence",
        phases: ["emergence"],
        trigger: function () { return UserAirwayStr === "none" && PddDoa >= 0.35 && PddDoa <= 0.65 && PrpLaryngospasm > 0.35; },
        onStart: function (inst) { inst.hint = "Laryngospasm during Stage 2 emergence! Apply jaw thrust + CPAP/100% O2 + small Propofol bolus (or Succinylcholine if refractory)."; },
        onTick: function () {},
        isResolved: function () { return PrpLaryngospasm < 0.2 && PrpSpO2 >= 92; },
        onResolve: function () {},
        explain: "Airway stimulation in Plane 1 / Stage 2 light anesthesia triggers protective glottic closure.",
        fixSummary: "Head tilt / jaw thrust, CPAP with 100% O2, deepen briefly with Propofol or give low-dose Succinylcholine."
    },

    // ==================== SCHEDULED CASE COMPLICATIONS ====================
    {
        id: "C17_mh_volatile",
        name: "Malignant Hyperthermia (Volatile-Triggered)",
        cat: "Metabolic",
        phases: ["maintenance"],
        clue: "Family history concerning for malignant hyperthermia.",
        eligible: function (ctx) { return Boolean(ctx.mhSusceptible); },
        trigger: function () { return UserVaporizerAmount > 0.2 && (UserVaporizerStr === "Sevoflurane" || UserVaporizerStr === "Desflurane" || UserVaporizerStr === "Isoflurane"); },
        onStart: function (inst) {
            CcSaveState(inst, ["hiCo2ProdFlag"]);
            inst.hint = "CRISIS: Malignant Hyperthermia! Rising EtCO2, tachycardia, hyperthermia! Turn OFF volatile gas, flush 100% O2, give DANTROLENE, cool patient!";
            CurrentState.hiCo2ProdFlag = true;
            PddBaseHr = Math.min(165, PddBaseHr + 48);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dantrolene") < 0.35) {
                PddDeltaTemp = Math.min(4.5, PddDeltaTemp + 0.04 * dt);
                PddDeltaPot = Math.min(2.2, PddDeltaPot + 0.025 * dt);
                PrpLactate = Math.min(10, PrpLactate + 0.04 * dt);
            } else {
                inst.dantroleneGiven = true;
                CurrentState.hiCo2ProdFlag = false;
                PddDeltaTemp = Math.max(0, PddDeltaTemp - 0.04 * dt);
            }
        },
        isResolved: function (inst) { return Boolean(inst.dantroleneGiven && UserVaporizerAmount === 0 && PrpTemperature < 38.2); },
        onResolve: function (inst) { CcRestoreState(inst); PddBaseHr = CurrentCase.patient.baseHr; },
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
            CcSaveState(inst, ["hiCo2ProdFlag"]);
            inst.hint = "CRISIS: Masseter spasm & Malignant Hyperthermia after Succinylcholine! Stop volatile gas, 100% O2, give DANTROLENE!";
            CurrentState.hiCo2ProdFlag = true;
            PddBaseHr = Math.min(165, PddBaseHr + 45);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dantrolene") < 0.35) {
                PddDeltaTemp = Math.min(4.5, PddDeltaTemp + 0.045 * dt);
                PddDeltaPot = Math.min(2.2, PddDeltaPot + 0.025 * dt);
            } else {
                inst.dantroleneGiven = true;
                CurrentState.hiCo2ProdFlag = false;
            }
        },
        isResolved: function (inst) { return Boolean(inst.dantroleneGiven && UserVaporizerAmount === 0); },
        onResolve: function (inst) { CcRestoreState(inst); PddBaseHr = CurrentCase.patient.baseHr; },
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
        trigger: function () { return UserAirwayStr !== "tube" && UserAirwayStr !== "crico"; },
        onStart: function (inst) {
            inst.hint = "DIFFICULT AIRWAY: Standard DL unsuccessful! Attempt Fiberoptic intubation, LMA rescue, or emergency Cricothyroidotomy.";
            CurrentState.laryTubeSuccess = -1;
        },
        onTick: function () {},
        isResolved: function () { return UserAirwayStr === "tube" || UserAirwayStr === "lma" || UserAirwayStr === "crico"; },
        onResolve: function () {},
        explain: "Anatomical difficult airway preventing conventional direct laryngoscopy.",
        fixSummary: "Secure airway via Fiberoptic intubation, LMA rescue, or surgical Crico."
    },
    {
        id: "C25_laryngospasm",
        name: "Severe Laryngospasm",
        cat: "Airway",
        phases: ["induction", "emergence"],
        eligible: function () { return true; },
        trigger: function () { return UserAirwayStr !== "tube" && UserAirwayStr !== "crico"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Complete Laryngospasm! High PIP, stridor/silent chest, falling SpO2. Jaw thrust, 100% O2 + CPAP, Propofol or Succinylcholine!";
            PrpLaryngospasm = 0.95;
        },
        onTick: function () {},
        isResolved: function () { return PrpLaryngospasm < 0.2 && PrpSpO2 >= 92; },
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
        trigger: function () { return !UserDoingCricoidFlag && UserAirwayStr !== "tube"; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "breathSoundsMsg"]);
            inst.hint = "CRISIS: Regurgitation & aspiration! Suction airway immediately, secure cuffed ETT, increase FiO2/PEEP, consider bronchodilator.";
            PrpAspirated = true;
            CurrentState.sputumAmount = 2;
            CurrentState.contPip = 36;
            CurrentState.sat20 = 80; CurrentState.sat40 = 88;
            CurrentState.breathSoundsMsg = "Coarse rhonchi and wheezing from aspirated secretions.";
        },
        onTick: function () {},
        isResolved: function () { return UserSuctionedFlag && (CurrentState.sputumAmount || 0) === 0 && UserAirwayStr === "tube" && PrpSpO2 >= 92; },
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
        trigger: function () { return UserConnectedFlag; },
        onStart: function (inst) {
            CcSaveState(inst, ["contPip", "sat20", "sat40", "breathSoundsMsg"]);
            inst.hint = "CRISIS: Acute Bronchospasm! Rising PIP, shark-fin EtCO2, falling SpO2. Give Albuterol, deepen Sevoflurane, consider Epinephrine/Hydrocortisone.";
            CurrentState.contPip = 40;
            CurrentState.sat20 = 82; CurrentState.sat40 = 90;
            CurrentState.breathSoundsMsg = "Tight expiratory wheezes throughout all lung fields.";
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Albuterol") >= 0.08 || CcDrugCe("Epinephrine") >= 0.06 || PrpAlvSev >= 2.2) {
                CurrentState.contPip = Math.max(inst.saved.contPip || 22, CurrentState.contPip - 1.2 * dt);
            }
        },
        isResolved: function (inst) {
            return (CcDrugCe("Albuterol") >= 0.05 || CcDrugCe("Epinephrine") >= 0.05 || PrpAlvSev >= 2.0) &&
                   CurrentState.contPip <= 28 && PrpSpO2 >= 92;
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
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl"]);
            inst.hint = "CRISIS: Major surgical hemorrhage! Rapid hypotension & falling Hct. Give IVF + PRBC boluses, TranexamicAcid, Vasopressors, ask Surgeon to control bleeding!";
            CurrentState.rateEbl = Math.round(450 * (CurrentCase.leanBodyMass / 70));
            PddBaseAbpS = Math.max(64, PddBaseAbpS - 44);
            PddBaseAbpD = Math.max(38, PddBaseAbpD - 24);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            PddBaseHr = Math.min(148, PddBaseHr + 34);
        },
        onTick: function (inst, dt) {
            PrpHct = Math.max(18, PrpHct - 0.14 * dt);
            if (CcDrugCe("TranexamicAcid") >= 0.1 || PddTfluid >= 600 || PddTprbc >= 250) {
                CurrentState.rateEbl = Math.max(20, CurrentState.rateEbl - 22 * dt);
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 1.8 * dt);
                PddBaseAbpD = Math.min(CurrentCase.patient.baseAbpD, PddBaseAbpD + 1.0 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function (inst) { return (PddTfluid >= 400 || PddTprbc >= 200 || CcDrugCe("TranexamicAcid") >= 0.1) && PddAbpM >= 60; },
        onResolve: function (inst) { CcRestoreState(inst); PddBaseHr = CurrentCase.patient.baseHr; },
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
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "Vasoplegic hypotension (ACEi/ARB effect)! Administer Vasopressin, Norepinephrine, or Phenylephrine + IVF.";
            PddBaseAbpS = Math.max(62, PddBaseAbpS - 42);
            PddBaseAbpD = Math.max(34, PddBaseAbpD - 26);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Vasopressin") >= 0.04 || CcDrugCe("Norepinephrine") >= 0.05 || CcDrugCe("Phenylephrine") >= 0.2) {
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 2.0 * dt);
                PddBaseAbpD = Math.min(CurrentCase.patient.baseAbpD, PddBaseAbpD + 1.2 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function () { return PddAbpM >= 65 && (CaseTimeInSec > 0); },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpD = CurrentCase.patient.baseAbpD;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
        },
        explain: "Loss of systemic vascular tone refractory to light anesthetic adjustments.",
        fixSummary: "Titrate Norepinephrine, Vasopressin, or Phenylephrine alongside crystalloid preload."
    },
    {
        id: "C45_cardiogenic",
        name: "Acute Myocardial Ischemia & Cardiogenic Shock",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        clue: "History of coronary artery disease.",
        eligible: function (ctx) { return !ctx.demo || (ctx.demo.cat !== "neonatal" && ctx.demo.cat !== "pediatric"); },
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["stSegII", "stSegV5", "rhythm"]);
            inst.hint = "CRISIS: ST-segment depression & cardiogenic hypotension! Give Dobutamine/Norepinephrine, Nitroglycerin (if BP allows), 100% O2, optimize Hct.";
            CurrentState.stSegII = -1.8;
            CurrentState.stSegV5 = -2.4;
            CurrentState.rhythm = "St2";
            PddBaseAbpS = Math.max(68, PddBaseAbpS - 38);
            PddBaseAbpM = Math.max(46, PddBaseAbpM - 24);
            PddBaseCo = Math.max(2.2, PddBaseCo - 2.0);
        },
        onTick: function (inst, dt) {
            if (CcDrugCe("Dobutamine") >= 0.05 || CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Norepinephrine") >= 0.05 || CcDrugCe("Nitroglycerin") >= 0.05) {
                PddBaseCo = Math.min(CurrentCase.patient.cardiacOutput, PddBaseCo + 0.12 * dt);
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 1.5 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function () { return PddAbpM >= 62 && (CcDrugCe("Dobutamine") >= 0.05 || CcDrugCe("Norepinephrine") >= 0.04 || CcDrugCe("Nitroglycerin") >= 0.05); },
        onResolve: function (inst) {
            CcRestoreState(inst);
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
            PddBaseCo = CurrentCase.patient.cardiacOutput;
        },
        explain: "Supply-demand myocardial ischemia impairs ventricular contractility.",
        fixSummary: "Support contractility/coronary perfusion with Dobutamine/Norepinephrine and Nitroglycerin."
    },
    {
        id: "C46_rv_failure",
        name: "Acute Right Ventricular Strain / Embolism",
        cat: "Hemodynamic",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Sudden EtCO2 drop, elevated CVP/PAP & hypotension (RV strain/embolus)! Ask Surgeon to Flood Field, Aspirate CVP, 100% O2, support RV (Epi/Milrinone)!";
            PddBaseAbpS = Math.max(66, PddBaseAbpS - 40);
            PddBaseAbpM = Math.max(46, PddBaseAbpM - 25);
            PddBaseCvp += 9;
            PddBasePapS += 20;
            PddBasePapM += 14;
            PddTransientEtco2 -= 12;
        },
        onTick: function () {},
        isResolved: function () { return (CcDrugCe("Epinephrine") >= 0.04 || CcDrugCe("Milrinone") >= 0.04 || UserAspiratedCvpFlag || UserFloodedFieldFlag) && PddAbpM >= 60; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
            PddBaseCvp = CurrentCase.patient.cvp;
            PddBasePapS = StateDefault.papS;
            PddBasePapM = StateDefault.papM;
        },
        explain: "Venous air/thromboembolism obstructs RV outflow causing acute cor pulmonale and low EtCO2.",
        fixSummary: "100% O2, discontinue N2O, Flood Field/Aspirate CVP, support RV with Epinephrine or Milrinone."
    },
    {
        id: "C87_pph",
        name: "Postpartum Uterine Atony & Hemorrhage",
        cat: "Obstetric",
        phases: ["maintenance"],
        eligible: function (ctx) { return Boolean(ctx.isPregnant); },
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rateEbl"]);
            inst.hint = "OB CRISIS: Postpartum hemorrhage! Resuscitate with PRBCs + LR, TranexamicAcid, and Ephedrine/Phenylephrine.";
            CurrentState.rateEbl = 550;
            PddBaseAbpS = Math.max(66, PddBaseAbpS - 40);
            PddBaseAbpM = Math.max(46, PddBaseAbpM - 24);
        },
        onTick: function (inst, dt) {
            if (PddTprbc >= 250 || PddTfluid >= 600 || CcDrugCe("TranexamicAcid") >= 0.08) {
                CurrentState.rateEbl = Math.max(20, CurrentState.rateEbl - 25 * dt);
                PddBaseAbpS = Math.min(CurrentCase.patient.baseAbpS, PddBaseAbpS + 2.0 * dt);
                PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            }
        },
        isResolved: function () { return (PddTprbc >= 200 || PddTfluid >= 500) && PddAbpM >= 62; },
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
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Narrow pulse pressure, rising CVP, hypotension — cardiac tamponade physiology! Preload IVF, Epinephrine, reduce PEEP, notify surgeon.";
            PddBaseAbpS = Math.max(68, PddBaseAbpS - 42);
            PddBaseAbpD = Math.max(48, PddBaseAbpD - 16);
            PddBaseAbpM = Math.round((PddBaseAbpS + 2 * PddBaseAbpD) / 3);
            PddBaseCvp += 11;
            PddBaseHr = Math.min(142, PddBaseHr + 30);
        },
        onTick: function () {},
        isResolved: function () { return (CcDrugCe("Epinephrine") >= 0.04 || PddTfluid >= 500) && PddAbpM >= 60; },
        onResolve: function () {
            PddBaseAbpS = CurrentCase.patient.baseAbpS;
            PddBaseAbpD = CurrentCase.patient.baseAbpD;
            PddBaseAbpM = CurrentCase.patient.baseAbpM;
            PddBaseCvp = CurrentCase.patient.cvp;
            PddBaseHr = CurrentCase.patient.baseHr;
        },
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
        isResolved: function () { return PrpLaryngospasm < 0.2 && PrpSpO2 >= 92; },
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
        trigger: function () { return UserAirwayStr !== "tube"; },
        onStart: function (inst) {
            inst.hint = "OB AIRWAY: Edematous glottis & reduced FRC! Preoxygenate 100% O2, use Fiberoptic or LMA backup if needed.";
            CurrentState.lmaSuccessFlag = true;
        },
        onTick: function () {},
        isResolved: function () { return UserAirwayStr === "tube" || UserAirwayStr === "lma"; },
        onResolve: function () {},
        explain: "Pregnancy decreases FRC and causes airway mucosal engorgement.",
        fixSummary: "Maintain 100% O2, secure airway smoothly with smaller ETT / Fiberoptic / LMA."
    },
    {
        id: "C58_vfib",
        name: "Ventricular Fibrillation Arrest",
        cat: "Cardiac Arrest",
        phases: ["maintenance"],
        eligible: function (ctx) { return !ctx.demo || ctx.demo.cat === "adult"; },
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rhythm"]);
            inst.hint = "CODE BLUE: Ventricular Fibrillation! Open CRISIS overlay: Call For Help, Start CPR, DEFIBRILLATE (200J), give Epinephrine & Amiodarone!";
            CurrentState.rhythm = "Vfib2";
        },
        onTick: function (inst) {
            if (UserDefibedEnergy >= 150 && !UserSyncedFlag && UserDoingCprFlag === false) {
                inst.shocked = true;
            }
            if (inst.shocked && (CcDrugCe("Epinephrine") >= 0.05 || CcDrugCe("Amiodarone") >= 0.05 || UserDefibedEnergy >= 150)) {
                CurrentState.rhythm = "Sinus1";
            }
        },
        isResolved: function () { return CurrentState.rhythm === "Sinus1" && PddHr >= 45; },
        onResolve: function () {},
        explain: "Chaotic ventricular electrical activity producing zero cardiac output.",
        fixSummary: "Unsynchronized defibrillation (200J), high-quality CPR, Epinephrine 1 mg, Amiodarone 300 mg."
    },
    {
        id: "C59_asystole",
        name: "Profound Vagal Asystole Arrest",
        cat: "Cardiac Arrest",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            CcSaveState(inst, ["rhythm"]);
            inst.hint = "CODE BLUE: Asystole! Stop surgery ('Stop Now!'), Start CPR, give Epinephrine 1 mg + Atropine!";
            CurrentState.rhythm = "Asystole1";
        },
        onTick: function () {
            if ((UserSurgeonModeStr === "stopped" || CcDrugCe("Epinephrine") >= 0.06) && (UserDoingCprFlag || CcDrugCe("Epinephrine") >= 0.06)) {
                CurrentState.rhythm = "Sinus1";
            }
        },
        isResolved: function () { return CurrentState.rhythm === "Sinus1" && PddHr >= 45; },
        onResolve: function () {},
        explain: "Unopposed surgical vagal reflex or severe conduction arrest halting cardiac activity.",
        fixSummary: "Stop surgical traction, Start CPR immediately, give IV Epinephrine 1 mg / Atropine."
    },
    {
        id: "C31_circuit_disconnect",
        name: "Breathing Circuit Disconnect Under Drapes",
        cat: "Equipment",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return UserConnectedFlag && UserBreathModeStr === "ventilator"; },
        onStart: function (inst) {
            inst.hint = "ALARM: Zero EtCO2 & low airway pressure — breathing circuit disconnected! Click 'Check Circuit' in Airway & Vent tab!";
            if (SimState && SimState.vent) SimState.vent.circuitFault = "disconnect";
        },
        onTick: function () {},
        isResolved: function () { return !SimState || !SimState.vent || SimState.vent.circuitFault !== "disconnect"; },
        onResolve: function () {},
        explain: "Loose circuit elbow halts alveolar ventilation and capnography.",
        fixSummary: "Inspect circuit via 'Check Circuit' button in Airway & Vent tab."
    },
    {
        id: "C32_exhausted_absorbent",
        name: "Exhausted CO2 Absorbent (Rebreathing)",
        cat: "Equipment",
        phases: ["maintenance"],
        eligible: function () { return true; },
        trigger: function () { return UserConnectedFlag; },
        onStart: function (inst) {
            inst.hint = "ALERT: Rising baseline inspired & end-tidal CO2! Increase FGF or click 'Check Circuit' to replace CO2 absorbent canister!";
            if (SimState && SimState.vent) SimState.vent.circuitFault = "exhaustedAbsorbent";
        },
        onTick: function () {},
        isResolved: function () { return !SimState || !SimState.vent || SimState.vent.circuitFault !== "exhaustedAbsorbent"; },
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
        trigger: function () { return UserSurgeonModeStr === "operating"; },
        onStart: function (inst) {
            inst.hint = "CRISIS: Tension Pneumothorax! Hypotension, falling SpO2, very high PIP! Go to 100% O2, switch N2O off, and click 'Insert Chest Tube' (OR & Setup tab)!";
            PrpPneumothorax = true;
        },
        onTick: function () {},
        isResolved: function () { return !PrpPneumothorax && UserInsertedChestTubeFlag; },
        onResolve: function () {},
        explain: "Pleural air accumulation collapses ipsilateral lung and compresses mediastinum/vena cava.",
        fixSummary: "Ask surgeon to 'Insert Chest Tube' (OR & Setup tab), deliver 100% O2, avoid N2O."
    }
];

function ctxHasTubeEarlier() {
    return Boolean(CurrentCase && CurrentCase.ctx && CurrentCase.ctx.hadAdvancedAirway);
}
