"use strict";


// 1. PERSISTENT CAREER LOGBOOK (localStorage)


var CAREER_STORAGE_KEY = "anesthSimCareerStats_v1";

function LoadCareerStats() {
    var empty = {
        played: 0,
        passed: 0,
        failed: 0,
        encountered: {},
        resolved: {}
    };
    try {
        var raw = localStorage.getItem(CAREER_STORAGE_KEY);
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                return {
                    played: Number(parsed.played) || 0,
                    passed: Number(parsed.passed) || 0,
                    failed: Number(parsed.failed) || 0,
                    encountered: (parsed.encountered && typeof parsed.encountered === "object" && !Array.isArray(parsed.encountered)) ? parsed.encountered : {},
                    resolved: (parsed.resolved && typeof parsed.resolved === "object" && !Array.isArray(parsed.resolved)) ? parsed.resolved : {}
                };
            }
        }
    } catch (e) {}
    return empty;
}

function SaveCareerStats(stats) {
    try {
        localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(stats));
    } catch (e) {}
}

function RecordCareerOutcome(passed, incidents) {
    var stats = LoadCareerStats();
    stats.played += 1;
    if (passed) stats.passed += 1;
    else stats.failed += 1;

    for (var i = 0; i < incidents.length; i++) {
        var inc = incidents[i];
        if (!inc || !inc.def || !inc.def.id) continue;
        stats.encountered[inc.def.id] = (stats.encountered[inc.def.id] || 0) + 1;
        if (inc.status === "resolved") {
            stats.resolved[inc.def.id] = (stats.resolved[inc.def.id] || 0) + 1;
        }
    }
    SaveCareerStats(stats);
    return stats;
}


// 2. PATIENT DEMOGRAPHICS


function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function randPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randChance(p) { return Math.random() < p; }

var CAREER_DEMOGRAPHICS = {
    8: {
        label: "Infant Male", sex: "M", cat: "neonatal",
        age: function () { return randInt(4, 11) + " months"; },
        lbm: [6, 10], hr: [128, 152], sbp: [72, 86], dbp: [42, 52], rr: [26, 32], tv: [42, 74],
        cords: 8, carina: 12, initDepth: 10, dsp: 18, macFactor: 1.15, vo2Factor: 1.00, react: 1.25,
        surgeries: ["Laparoscopic Pyloromyotomy", "Inguinal Hernia Repair", "Orchiopexy"]
    },
    1: {
        label: "Small Child Male", sex: "M", cat: "pediatric",
        age: function () { return randInt(3, 6) + " years"; },
        lbm: [14, 19], hr: [96, 118], sbp: [86, 102], dbp: [52, 62], rr: [20, 24], tv: [95, 138],
        cords: 11, carina: 16, initDepth: 14, dsp: 30, macFactor: 1.15, vo2Factor: 1.00, react: 1.20,
        surgeries: ["Tonsillectomy & Adenoidectomy", "Laparoscopic Appendectomy", "Umbilical Hernia Repair"]
    },
    2: {
        label: "Teenager Male", sex: "M", cat: "adult",
        age: function () { return randInt(14, 17) + " years"; },
        lbm: [52, 66], hr: [68, 86], sbp: [108, 124], dbp: [64, 76], rr: [14, 18], tv: [420, 520],
        cords: 17, carina: 24, initDepth: 21, dsp: 75, macFactor: 1.10, vo2Factor: 1.05, react: 1.05,
        surgeries: ["ACL Reconstruction", "Laparoscopic Appendectomy", "Clavicle ORIF"]
    },
    3: {
        label: "Adult Woman", sex: "F", cat: "adult",
        age: function () { return randInt(23, 44) + " years"; },
        lbm: [48, 63], hr: [68, 86], sbp: [106, 126], dbp: [64, 78], rr: [12, 16], tv: [400, 500],
        cords: 16, carina: 23, initDepth: 20, dsp: 70, macFactor: 1.00, vo2Factor: 1.00, react: 1.00,
        surgeries: ["Laparoscopic Cholecystectomy", "Thyroidectomy", "Emergency Cesarean Section", "Laparoscopic Ovarian Cystectomy"]
    },
    4: {
        label: "Adult Male", sex: "M", cat: "adult",
        age: function () { return randInt(25, 49) + " years"; },
        lbm: [66, 84], hr: [64, 84], sbp: [112, 134], dbp: [68, 84], rr: [12, 16], tv: [500, 620],
        cords: 18, carina: 25, initDepth: 22, dsp: 85, macFactor: 1.00, vo2Factor: 1.00, react: 1.00,
        surgeries: ["Exploratory Laparotomy", "Lumbar Microdiscectomy", "Laparoscopic Inguinal Hernia", "Tibial Intramedullary Nail"]
    },
    5: {
        label: "Older Adult Female", sex: "F", cat: "adult",
        age: function () { return randInt(52, 65) + " years"; },
        lbm: [50, 65], hr: [66, 86], sbp: [122, 148], dbp: [72, 88], rr: [12, 16], tv: [420, 520],
        cords: 16, carina: 23, initDepth: 20, dsp: 75, macFactor: 0.88, vo2Factor: 0.95, react: 1.00,
        surgeries: ["Total Abdominal Hysterectomy", "Laparoscopic Colectomy", "Parathyroidectomy", "Mastectomy"]
    },
    6: {
        label: "Senior Woman", sex: "F", cat: "adult",
        age: function () { return randInt(70, 86) + " years"; },
        lbm: [44, 58], hr: [62, 82], sbp: [128, 158], dbp: [68, 86], rr: [12, 15], tv: [350, 420],
        cords: 16, carina: 23, initDepth: 20, dsp: 75, macFactor: 0.75, vo2Factor: 0.90, react: 0.95,
        surgeries: ["Hip Hemiarthroplasty", "Open Colectomy", "Carotid Endarterectomy", "Total Knee Arthroplasty"]
    },
    7: {
        label: "Senior Male", sex: "M", cat: "adult",
        age: function () { return randInt(70, 86) + " years"; },
        lbm: [60, 76], hr: [60, 82], sbp: [128, 160], dbp: [70, 88], rr: [12, 16], tv: [460, 550],
        cords: 18, carina: 25, initDepth: 22, dsp: 85, macFactor: 0.75, vo2Factor: 0.90, react: 0.95,
        surgeries: ["TURP (Transurethral Prostate Resection)", "Open Abdominal Aortic Repair", "Total Hip Arthroplasty", "Thoracotomy / Wedge Resection"]
    }
};


// 3. CAREER CASE GENERATOR + RUNTIME DIRECTOR


function BuildCareerDebrief(ctx, isPreview) {
    var lines = [];
    var passed = (CurrentState.finalState === 1);
    var failed = (CurrentState.finalState === -1);

    if (!ctx.outcomeRecorded && (passed || failed)) {
        ctx.outcomeRecorded = true;
        ctx.savedStats = RecordCareerOutcome(passed, ctx.incidents);
    }

    var deathReasonFallback = (typeof SimState !== "undefined" && SimState && SimState.hemo && SimState.hemo.deathReason) ? SimState.hemo.deathReason : "UNRESOLVED CRISIS";
    var outcomeLine = passed
        ? "OUTCOME: PATIENT SURVIVED & RECOVERED (PASS)"
        : (failed
            ? ("OUTCOME: CRITICAL FAILURE / PATIENT EXPIRED (" + (ctx.failReason || deathReasonFallback) + ")")
            : (isPreview ? "OUTCOME: IN PROGRESS (ACTIVE CASE)" : "OUTCOME: CASE ENDED EARLY / INCOMPLETE"));

    lines.push("====================================================");
    lines.push(outcomeLine);
    lines.push("====================================================");
    lines.push("Patient: " + ctx.ageStr + " " + ctx.demo.label + " (" + ctx.lbm + " kg) | " + ctx.surgery);
    lines.push("Traits: " + (ctx.traitsSummary.length ? ctx.traitsSummary.join(", ") : "Standard perioperative risk"));
    lines.push("");

    lines.push("--- COMPLICATIONS & INCIDENT DIAGNOSIS ---");
    if (ctx.incidents.length === 0) {
        lines.push("No major crises occurred and you avoided iatrogenic errors.");
    } else {
        for (var i = 0; i < ctx.incidents.length; i++) {
            var inc = ctx.incidents[i];
            var tag = inc.status === "resolved"
                ? "[RESOLVED]"
                : (inc.status === "active" ? "[UNRESOLVED]" : "[TRIGGERED]");
            var src = inc.iatrogenic ? " (Iatrogenic / Reactive)" : " (Case Event)";
            lines.push((i + 1) + ". " + inc.def.name + " [" + inc.def.cat + "] " + tag + src);
            lines.push("   Onset: " + inc.startTimeStr + (inc.resolvedTimeStr ? (" -> Resolved: " + inc.resolvedTimeStr) : ""));
            lines.push("   Pathophysiology: " + (inc.def.explain || ""));
            lines.push("   Correct Management: " + (inc.def.fixSummary || ""));
            if (inc.badAction) {
                lines.push("   MISTAKE FLAGGED: " + inc.badAction);
            }
            lines.push("");
        }
    }

    var stats = ctx.savedStats || LoadCareerStats();
    var totalKnown = (typeof ComplicationCatalog !== "undefined") ? ComplicationCatalog.length : 100;
    var encCount = Object.keys(stats.encountered || {}).length;
    var resCount = Object.keys(stats.resolved || {}).length;
    lines.push("--- CAREER LOGBOOK ---");
    lines.push("Cases Played: " + stats.played + " | Survived: " + stats.passed + " | Failed: " + stats.failed);
    lines.push("Complication Compendium: " + encCount + " / " + totalKnown + " encountered (" + resCount + " mastered)");

    return lines.join("\n");
}

function AreComplicationsCompatible(existing, candidate) {
    var lethalArrest = { C58_vfib: 1, C59_asystole: 1 };
    var shockGroup = { C43_hemorrhage: 1, C44_vasoplegia: 1, C45_cardiogenic: 1, C46_rv_failure: 1, C92_tamponade: 1, C87_pph: 1 };
    var airwayGroup = { C21_cicv: 1, C25_laryngospasm: 1, C27_aspiration: 1, C28_bronchospasm: 1, C81_peds_spasm: 1, C86_ob_difficult_airway: 1 };
    var mhGroup = { C17_mh_volatile: 1, C18_mh_succ: 1 };

    for (var i = 0; i < existing.length; i++) {
        var id = existing[i].def.id;
        if (id === candidate.id) return false;
        if (lethalArrest[id] && lethalArrest[candidate.id]) return false;
        if (shockGroup[id] && shockGroup[candidate.id]) return false;
        if (airwayGroup[id] && airwayGroup[candidate.id]) return false;
        if (mhGroup[id] && mhGroup[candidate.id]) return false;
    }
    return true;
}

function PickEligibleComplications(ctx) {
    var catalog = (typeof ComplicationCatalog !== "undefined") ? ComplicationCatalog : [];
    var reactiveIds = {
        C11_cefazolin_anaph: 1, C12_rocuronium_anaph: 1, C13_succ_anaph: 1,
        C14_protamine_rxn: 1, C15_albumin_rxn: 1, C16_morphine_histamine: 1,
        C20_wooden_chest: 1, C22_esoph_ett: 1, C24_ett_above: 1,
        C30_lma_leak: 1, C40_psv_apnea: 1, C53_neo_brady: 1,
        C64_ns_acidosis: 1, C66_insulin_hypoglycemia: 1, C70_hypocalcemia: 1,
        C71_hypoxic_mix: 1, C73_apl_barotrauma: 1, C75_awareness: 1,
        C76_overdose: 1, C77_diffusion_hypoxia: 1, C78_n2o_expansion: 1,
        C79_vap_empty: 1, C80_peep_collapse: 1, C84_peds_succ_hyperk: 1,
        C85_peds_overdose: 1, C91_heparin_bleed: 1, C98_premature_extub: 1,
        C99_stage2_extub: 1
    };

    var byPhase = { induction: [], maintenance: [], emergence: [] };
    for (var i = 0; i < catalog.length; i++) {
        var c = catalog[i];
        if (reactiveIds[c.id]) continue;
        // Skip MH random crises unless the patient was rolled with mhSusceptible
        if ((c.id === "C17_mh_volatile" || c.id === "C18_mh_succ") && !ctx.mhSusceptible) continue;
        if (c.eligible && !c.eligible(ctx)) continue;
        if (!c.phases || !c.phases.length) continue;
        for (var p = 0; p < c.phases.length; p++) {
            var ph = c.phases[p];
            if (byPhase[ph]) byPhase[ph].push(c);
        }
    }

    var scheduled = [];
    function pickFrom(list, phase, delaySec) {
        var pool = list.filter(function (c) { return AreComplicationsCompatible(scheduled, c); });
        if (!pool.length) return null;
        var chosen = randPick(pool);
        return { def: chosen, phase: phase, delaySec: delaySec, fired: false, skipped: false, resolved: false };
    }

    var surgDur = ctx.surgDuration || 200;
    var latestMaint = Math.max(30, surgDur - 55); // Guarantees >= 55s of operating + 60s closing

    var roll = Math.random();
    if (roll < 0.20) {
        return scheduled;
    }

    if (roll < 0.75) {
        var phaseRoll = Math.random();
        var targetPhase = phaseRoll < 0.25 ? "induction" : (phaseRoll < 0.78 ? "maintenance" : "emergence");
        var delay = targetPhase === "induction"
            ? randInt(0, 10)
            : (targetPhase === "maintenance" ? randInt(15, latestMaint) : randInt(12, 42));
        var single = pickFrom(byPhase[targetPhase], targetPhase, delay) ||
                     pickFrom(byPhase.maintenance, "maintenance", randInt(15, latestMaint));
        if (single) scheduled.push(single);
    } else {
        var hasInd = false;
        if (randChance(0.45)) {
            var ind = pickFrom(byPhase.induction, "induction", randInt(0, 10));
            if (ind) {
                scheduled.push(ind);
                hasInd = true;
            }
        }

        var firstMaintDelay = hasInd
            ? randInt(25, Math.max(40, Math.floor(surgDur * 0.55)))
            : randInt(12, Math.max(25, Math.floor(surgDur * 0.35)));
        var maint1 = pickFrom(byPhase.maintenance, "maintenance", firstMaintDelay);
        if (maint1) scheduled.push(maint1);

        if (scheduled.length < 2) {
            if (randChance(0.45) && maint1 && (firstMaintDelay + 45) <= latestMaint) {
                var secondMaintDelay = randInt(firstMaintDelay + 45, latestMaint);
                var maint2 = pickFrom(byPhase.maintenance, "maintenance", secondMaintDelay);
                if (maint2) scheduled.push(maint2);
            }
            if (scheduled.length < 2) {
                var emg = pickFrom(byPhase.emergence, "emergence", randInt(12, 42));
                if (emg) scheduled.push(emg);
            }
        }
    }

    return scheduled;
}

/**
 * Builds a procedural patient scenario with demographics, baseline vitals, and scheduled events.
 * @return {object} Career case definition compatible with RegisterCase.
 */
function GenerateCareerCase() {
    var imgKeys = [1, 2, 3, 4, 5, 6, 7, 8];
    var imageSet = randPick(imgKeys);
    var demo = CAREER_DEMOGRAPHICS[imageSet];
    var ageStr = demo.age();
    var lbm = randInt(demo.lbm[0], demo.lbm[1]);
    var surgery = randPick(demo.surgeries);
    var surgDuration = randInt(180, 240);
    var isPregnant = (surgery.indexOf("Cesarean") !== -1);

    var baseHr = randInt(demo.hr[0], demo.hr[1]);
    var baseAbpS = randInt(demo.sbp[0], demo.sbp[1]);
    var baseAbpD = randInt(demo.dbp[0], demo.dbp[1]);
    var baseAbpM = Math.round((baseAbpS + 2 * baseAbpD) / 3);
    var spontRr = randInt(demo.rr[0], demo.rr[1]);
    var spontTv = (demo.cat === "neonatal" || demo.cat === "pediatric")
        ? Math.round(lbm * (6.8 + Math.random() * 0.8))
        : randInt(demo.tv[0], demo.tv[1]);
    var baseSat = (imageSet === 6 || imageSet === 7) ? randInt(96, 98) : 98;
    var baseHct = randInt(36, 44);
    var basePot = +(4.0 + Math.random() * 0.6).toFixed(1);
    var baseGlucose = randInt(88, 122);

    // 25% chance of an allergy; 65% documented in PreOp, 35% occult
    var allergens = randChance(0.25) ? [randPick(["Cefazolin", "Rocuronium", "Succinylcholine"])] : [];
    var allergyDocumented = allergens.length > 0 && randChance(0.65);

    var mhSusceptible = randChance(0.06);
    var fullStomach = isPregnant || surgery.indexOf("Exploratory") !== -1 || surgery.indexOf("Appendectomy") !== -1 || randChance(0.12);
    var difficultAirway = randChance(0.12);
    var vapEmptyArmed = randChance(0.08);
    var succHyperkSusceptible = (demo.cat === "neonatal" || demo.cat === "pediatric") && randChance(0.10);

    var ctx = {
        imageSet: imageSet,
        demo: demo,
        ageStr: ageStr,
        lbm: lbm,
        surgery: surgery,
        surgDuration: surgDuration,
        isPregnant: isPregnant,
        allergies: allergens,
        mhSusceptible: mhSusceptible,
        fullStomach: fullStomach,
        difficultAirway: difficultAirway,
        traitsSummary: [],
        scheduled: [],
        incidents: [],
        activeById: {},
        checkedBolusKeys: {},
        inductionDone: false,
        hadAdvancedAirway: false,
        arrestSec: 0,
        hypoxiaSec: 0,
        shockSec: 0,
        stableRecoverySec: 0,
        failReason: "",
        outcomeRecorded: false,
        savedStats: null
    };

    if (allergens.length) {
        ctx.traitsSummary.push((allergyDocumented ? "Charted Allergy (" : "Occult Allergy (") + allergens[0] + ")");
    }
    if (mhSusceptible) ctx.traitsSummary.push("MH Susceptible");
    if (fullStomach) ctx.traitsSummary.push("Full Stomach / Aspiration Risk");
    if (difficultAirway) ctx.traitsSummary.push("Difficult Airway");

    ctx.scheduled = PickEligibleComplications(ctx);

    var clues = [];
    if (fullStomach) clues.push("NPO status uncertain / full stomach RSI precautions indicated.");
    if (difficultAirway) clues.push("Airway Exam: Mallampati III-IV, thyromental distance < 3 fingerbreadths.");
    else clues.push("Airway Exam: Mallampati I-II, normal neck mobility.");
    if (mhSusceptible) clues.push("Family History: Cousin experienced severe unexplained hyperthermia under anesthesia.");
    for (var ci = 0; ci < ctx.scheduled.length; ci++) {
        if (ctx.scheduled[ci].def.clue) clues.push("Note: " + ctx.scheduled[ci].def.clue);
    }

    var allergyLine = allergyDocumented
        ? ("Reported Allergies: " + allergens.join(", ") + " (SEVERE REACTION)\n")
        : "Reported Allergies: NKDA (no known drug allergies documented)\n";

    var preopText =
        "CAREER MODE - RANDOMIZED CASE\n" +
        "Patient: " + ageStr + " " + demo.label + " (" + demo.sex + "), Lean Body Mass: " + lbm + " kg\n" +
        "Procedure: " + surgery + "\n" +
        allergyLine +
        "Baseline Vitals: HR " + baseHr + " bpm, BP " + baseAbpS + "/" + baseAbpD + " mmHg, SpO2 " + baseSat + "%, Temp 36.8°C\n" +
        "Labs: Hct " + baseHct + "%, K+ " + basePot.toFixed(1) + ", Glucose " + baseGlucose + " mg/dL\n\n" +
        "Clinical Notes:\n- " + clues.join("\n- ");

    var indStartedAt = -1;
    var maintStartedAt = -1;
    var closingStartedAt = -1;
    var surgDoneAt = -1;

    function activateComplication(def, iatrogenic) {
        if (ctx.activeById[def.id]) return;
        var inst = {
            ctx: ctx,
            def: def,
            iatrogenic: Boolean(iatrogenic),
            status: "active",
            startTimeSec: CaseTimeInSec,
            startTimeStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s"),
            resolvedTimeStr: "",
            hint: "",
            deltas: {},
            saved: {},
            badAction: ""
        };
        ctx.activeById[def.id] = inst;
        ctx.incidents.push(inst);
        if (typeof RecordComplication === "function") RecordComplication(def.name);
        if (def.onStart) def.onStart(inst);
        if (inst.hint) {
            CurrentState.whatNextMsg = inst.hint;
            if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
        }
        CaseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  [EVENT] Clinical change detected.\n";
    }

    function resolveComplication(inst) {
        if (inst.status === "resolved") return;
        inst.status = "resolved";
        inst.resolvedTimeStr = (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s");
        if (inst.def && inst.def.onResolve) inst.def.onResolve(inst);
        if (inst.onResolve && (!inst.def || inst.onResolve !== inst.def.onResolve)) {
            inst.onResolve(inst);
        }
        Score += 150;
        CaseLogStr2 += inst.resolvedTimeStr + "  Stabilized / resolved: " + inst.def.name + " (+150 points)\n";

        if (inst.hint && CurrentState.whatNextMsg === inst.hint) {
            var nextHint = "";
            for (var i = 0; i < ctx.incidents.length; i++) {
                if (ctx.incidents[i].status === "active" && ctx.incidents[i].hint) {
                    nextHint = ctx.incidents[i].hint;
                    break;
                }
            }
            if (nextHint) {
                CurrentState.whatNextMsg = nextHint;
            } else if (UserSurgeonModeStr === "done") {
                CurrentState.whatNextMsg = "Surgery is complete. Ensure patient is warm, reversed (TOF 4/4), breathing spontaneously, awake, and extubate when safe.";
            } else {
                CurrentState.whatNextMsg = "Stabilized: " + inst.def.name + ". Continue monitoring and anesthetic management.";
            }
        }
        if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
    }

    function checkIatrogenicComplications() {
        var catalog = (typeof ComplicationCatalog !== "undefined") ? ComplicationCatalog : [];
        var watchIds = [
            "C11_cefazolin_anaph", "C12_rocuronium_anaph", "C13_succ_anaph",
            "C14_protamine_rxn", "C15_albumin_rxn", "C16_morphine_histamine",
            "C20_wooden_chest", "C22_esoph_ett", "C24_ett_above",
            "C30_lma_leak", "C40_psv_apnea", "C53_neo_brady",
            "C64_ns_acidosis", "C66_insulin_hypoglycemia", "C70_hypocalcemia",
            "C71_hypoxic_mix", "C73_apl_barotrauma", "C75_awareness",
            "C76_overdose", "C77_diffusion_hypoxia", "C78_n2o_expansion",
            "C79_vap_empty", "C80_peep_collapse", "C84_peds_succ_hyperk",
            "C85_peds_overdose", "C91_heparin_bleed", "C98_premature_extub",
            "C99_stage2_extub"
        ];
        for (var i = 0; i < catalog.length; i++) {
            var def = catalog[i];
            if (watchIds.indexOf(def.id) === -1) continue;
            if (ctx.activeById[def.id]) continue;

            if ((def.id === "C11_cefazolin_anaph" && ctx.allergies.indexOf("Cefazolin") === -1) ||
                (def.id === "C12_rocuronium_anaph" && ctx.allergies.indexOf("Rocuronium") === -1) ||
                (def.id === "C13_succ_anaph" && ctx.allergies.indexOf("Succinylcholine") === -1)) {
                continue;
            }
            if (def.eligible && !def.eligible(ctx)) continue;
            if (def.id === "C79_vap_empty") {
                if (!vapEmptyArmed || maintStartedAt === -1 || (CaseTimeInSec - maintStartedAt) < 40) continue;
            }
            if (def.id === "C84_peds_succ_hyperk" && !succHyperkSusceptible) {
                continue;
            }

            if (def.trigger && def.trigger(ctx)) {
                if (def.id === "C20_wooden_chest") {
                    var bolusKey = "wc_" + Math.floor(CaseTimeInSec / 5);
                    if (ctx.checkedBolusKeys[bolusKey]) continue;
                    ctx.checkedBolusKeys[bolusKey] = true;
                    if (!randChance(0.04)) continue;
                }
                activateComplication(def, true);
            }
        }
    }

    return {
        title: "Career Case: " + ageStr + " " + demo.label + " - " + surgery,
        format: "modern",
        autoDebrief: true,
        ctx: ctx,
        imageSet: imageSet,
        patientCategory: demo.cat,
        leanBodyMass: lbm,
        depthCords: demo.cords,
        depthCarina: demo.carina,
        depthTubeInitial: demo.initDepth,
        volAnDsp: demo.dsp,
        coMin: Math.max(0.6, +(0.025 * lbm).toFixed(2)),
        durationPrep: 25,
        durationSurgery: surgDuration,
        durationClosing: 60,
        initialSat: baseSat,
        possiblePoints: 1000,
        allergies: allergens,
        autoAnaphylaxis: false,
        mhSusceptible: mhSusceptible,
        fullStomach: fullStomach,
        vo2Factor: demo.vo2Factor,
        macFactor: demo.macFactor,
        airwayReactivity: demo.react,
        preopMsg: preopText,
        learningObj: "Career Mode: Assess the patient preoperatively, manage induction, maintain homeostasis during unexpected intraoperative complications, and safely emerge and extubate.",
        initialWhatNext: "Review Preop, monitor the patient, preoxygenate, induce anesthesia, secure an appropriate airway, and tell the Surgeon to Prep.",
        initialRecordMsg: "Career patient in OR awaiting induction.",
        patient: {
            baseHr: baseHr,
            spRate: baseHr,
            baseAbpS: baseAbpS,
            baseAbpD: baseAbpD,
            baseAbpM: baseAbpM,
            spontRr: spontRr,
            spontTv: spontTv,
            cardiacOutput: Math.max(1.2, +(0.075 * lbm).toFixed(1)),
            cvp: randInt(6, 10),
            hct: baseHct,
            basePot: basePot,
            glucose: baseGlucose,
            temperature: 36.8,
            laryTubeSuccess: difficultAirway ? -1 : 1,
            lmaSuccessFlag: !difficultAirway || randChance(0.6),
            contPip: 22,
            sat20: baseSat, sat40: 99, sat100: 100
        },
        events: [],
        onTick: function (dt) {
            if (ctx.outcomeRecorded || CurrentState.finalState === 1 || CurrentState.finalState === -1) return;
            dt = (typeof dt === "number" && !isNaN(dt)) ? dt : 1;

            if (!ctx.inductionDone && PddDoa >= 0.7 && UserConnectedFlag) {
                ctx.inductionDone = true;
                Score += 100;
            }
            if (indStartedAt === -1 && (PddDoa >= 0.50 || UserTriedLaryTubeFlag || UserTriedLmaFlag || UserAirwayStr === "tube" || UserAirwayStr === "lma")) {
                indStartedAt = CaseTimeInSec;
            }
            if (UserSurgeonModeStr === "operating" && maintStartedAt === -1) {
                maintStartedAt = CaseTimeInSec;
            }
            if (UserSurgeonModeStr === "closing" && closingStartedAt === -1) {
                closingStartedAt = CaseTimeInSec;
            }
            if (UserSurgeonModeStr === "done" && surgDoneAt === -1) {
                surgDoneAt = CaseTimeInSec;
                var hasActiveInc = ctx.incidents.some(function (inc) { return inc.status === "active"; });
                if (!hasActiveInc) {
                    CurrentState.whatNextMsg = "Surgery is complete. Ensure patient is warm, reversed (TOF 4/4), breathing spontaneously, awake, and extubate when safe.";
                    if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
                }
            }

            if (UserAirwayStr === "tube" || UserAirwayStr === "lma" || UserAirwayStr === "crico") {
                ctx.hadAdvancedAirway = true;
            }

            var hasActiveCrisis = ctx.incidents.some(function (inc) { return inc.status === "active"; });

            // 1. Trigger scheduled complications by surgical phase (randomized, convenient windows)
            for (var s = 0; s < ctx.scheduled.length; s++) {
                var item = ctx.scheduled[s];
                if (item.fired || item.skipped) continue;

                var ready = false;
                if (item.phase === "induction") {
                    if (UserSurgeonModeStr === "operating" || UserSurgeonModeStr === "closing" || UserSurgeonModeStr === "done") {
                        item.skipped = true;
                        continue;
                    }
                    if (indStartedAt !== -1 && (CaseTimeInSec - indStartedAt) >= (item.delaySec || 0)) {
                        ready = (!item.def.trigger || item.def.trigger(ctx));
                    }
                } else if (item.phase === "maintenance") {
                    if (UserSurgeonModeStr === "closing" || UserSurgeonModeStr === "done") {
                        item.skipped = true;
                        continue;
                    }
                    if (maintStartedAt !== -1 && !hasActiveCrisis) {
                        var maintElapsed = CaseTimeInSec - maintStartedAt;
                        if (maintElapsed > (ctx.surgDuration - 40)) {
                            item.skipped = true; // Avoid starting a new crisis <40s before closing
                            continue;
                        }
                        if (maintElapsed >= (item.delaySec || 20)) {
                            ready = (!item.def.trigger || item.def.trigger(ctx));
                        }
                    }
                } else if (item.phase === "emergence") {
                    if (!hasActiveCrisis) {
                        var closingElapsed = (closingStartedAt !== -1) ? (CaseTimeInSec - closingStartedAt) : 0;
                        if ((UserSurgeonModeStr === "closing" && closingElapsed >= (item.delaySec || 15)) || UserSurgeonModeStr === "done") {
                            ready = (!item.def.trigger || item.def.trigger(ctx));
                        }
                    }
                }

                if (ready) {
                    item.fired = true;
                    activateComplication(item.def, false);
                    hasActiveCrisis = true;
                }
            }

            checkIatrogenicComplications();

            var activeCount = 0;
            for (var i = 0; i < ctx.incidents.length; i++) {
                var inc = ctx.incidents[i];
                if (inc.status !== "active") continue;
                activeCount++;
                if (inc.def.onTick) inc.def.onTick(inc, dt);
                if (inc.def.isResolved && inc.def.isResolved(inc)) {
                    resolveComplication(inc);
                    activeCount--;
                }
            }

            var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
            var isArrest = Boolean((hemo && (hemo.peaActive || hemo.pulselessVtach || hemo.dead)) || CurrentState.rhythm === "Asystole1" || CurrentState.rhythm === "Vfib2" || PddHr < 11);
            ctx.arrestSec = isArrest ? (ctx.arrestSec + dt) : 0;
            ctx.hypoxiaSec = (PrpSpO2 < 65) ? (ctx.hypoxiaSec + dt) : Math.max(0, ctx.hypoxiaSec - dt);
            ctx.shockSec = (!isArrest && PddAbpM < 35) ? (ctx.shockSec + dt) : Math.max(0, ctx.shockSec - dt);

            if (hemo && hemo.dead && CurrentState.finalState === 0) {
                ctx.failReason = hemo.deathReason || "Irreversible hypoxic-ischemic cardiac arrest";
                CurrentState.finalState = -1;
                GradeStr = "Fail";
                ctx.outcomeRecorded = true;
                ctx.savedStats = RecordCareerOutcome(false, ctx.incidents);
                return;
            }

            var allResolved = (activeCount === 0);
            var extubated = (UserAirwayStr === "none" || UserAirwayStr === "mask");
            var minHr = (demo.cat === "neonatal") ? 85 : ((demo.cat === "pediatric") ? 65 : 45);
            var minMap = (demo.cat === "neonatal") ? 40 : ((demo.cat === "pediatric") ? 48 : 55);
            var stableAwake = (UserSurgeonModeStr === "done") && allResolved && extubated &&
                PddDoa < 0.25 && PddNmb < 0.15 && PrpSpO2 >= 92 && PddAbpM >= minMap && PddHr >= minHr && PrpAlvRr >= 6;

            ctx.stableRecoverySec = stableAwake ? (ctx.stableRecoverySec + dt) : 0;
            if (ctx.stableRecoverySec >= 10) {
                Score = Math.min(1000, Score + 400);
                var reqPoints = (CurrentCase && CurrentCase.possiblePoints) ? (CurrentCase.possiblePoints * 0.7) : 700;
                var careerPassed = (Score >= reqPoints);
                CurrentState.finalState = 1;
                GradeStr = careerPassed ? "Pass" : "Fail";
                ctx.outcomeRecorded = true;
                ctx.savedStats = RecordCareerOutcome(careerPassed, ctx.incidents);
            }
        },
        debrief: function (isPreview) {
            return BuildCareerDebrief(ctx, isPreview);
        }
    };
}

function CareerDebug() {
    if (!CurrentCase || !CurrentCase.ctx) {
        console.warn("No active Career Mode case loaded.");
        return;
    }
    var ctx = CurrentCase.ctx;
    console.log("=== CAREER CASE STATE ===", {
        timeSec: typeof CaseTimeInSec !== "undefined" ? CaseTimeInSec : null,
        finalState: CurrentState.finalState,
        surgeon: typeof UserSurgeonModeStr !== "undefined" ? UserSurgeonModeStr : null,
        airway: typeof UserAirwayStr !== "undefined" ? UserAirwayStr : null,
        doa: typeof PddDoa !== "undefined" ? +PddDoa.toFixed(2) : null,
        nmb: typeof PddNmb !== "undefined" ? +PddNmb.toFixed(2) : null,
        allergies: ctx.allergies,
        mhSusceptible: ctx.mhSusceptible,
        fullStomach: ctx.fullStomach,
        difficultAirway: ctx.difficultAirway,
        whatNextMsg: CurrentState.whatNextMsg
    });

    console.log("=== SCHEDULED COMPLICATIONS (" + ctx.scheduled.length + ") ===");
    console.table(ctx.scheduled.map(function (s) {
        var trigReady = true;
        try { trigReady = s.def.trigger ? Boolean(s.def.trigger(ctx)) : true; } catch (e) { trigReady = "err"; }
        return {
            id: s.def.id,
            name: s.def.name,
            phase: s.phase,
            delaySec: s.delaySec,
            status: s.fired ? "fired" : (s.skipped ? "skipped (window passed)" : "waiting"),
            triggerReady: trigReady
        };
    }));

    console.log("=== ACTIVE / RESOLVED INCIDENTS (" + ctx.incidents.length + ") ===");
    if (ctx.incidents.length) {
        console.table(ctx.incidents.map(function (inc) {
            return {
                id: inc.def.id,
                name: inc.def.name,
                status: inc.status,
                iatrogenic: inc.iatrogenic,
                started: inc.startTimeStr,
                resolved: inc.resolvedTimeStr || "-",
                fix: inc.def.fixSummary
            };
        }));
    }
    console.log(BuildCareerDebrief(ctx, true));
}

RegisterCase({
    title: "Career Mode (Random Patient & Case)",
    generate: GenerateCareerCase
});