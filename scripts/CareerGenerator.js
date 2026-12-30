"use strict";


// 1. PERSISTENT CAREER LOGBOOK + LAUNCHER PREFERENCES (localStorage)


var CAREER_LEGACY_STORAGE_KEY = "anesthSimCareerStats_v1";
var CAREER_STORAGE_KEY = "anesthSimCareerStats_v2";
var CAREER_PREFS_KEY = "anesthSimCareerPrefs_v1";

/**
 * Returns the deterministic daily seed string based on local calendar date.
 * @return {string} Uppercase seed code (e.g. D261230).
 */
function GetDailyCareerSeed() {
    var d = new Date();
    var yy = String(d.getFullYear()).slice(-2);
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return "D" + yy + mm + dd;
}

/**
 * Normalizes a parsed career stats object into the v2 schema.
 * @param {object} parsed Raw parsed stats object.
 * @return {object} Normalized v2 career stats.
 */
function NormalizeCareerStats(parsed) {
    var src = (parsed && typeof parsed === "object") ? parsed : {};
    return {
        version: 2,
        played: Number(src.played) || 0,
        passed: Number(src.passed) || 0,
        failed: Number(src.failed) || 0,
        encountered: (src.encountered && typeof src.encountered === "object" && !Array.isArray(src.encountered)) ? src.encountered : {},
        resolved: (src.resolved && typeof src.resolved === "object" && !Array.isArray(src.resolved)) ? src.resolved : {},
        bySpecialty: (src.bySpecialty && typeof src.bySpecialty === "object" && !Array.isArray(src.bySpecialty)) ? src.bySpecialty : {},
        dailyCompleted: (src.dailyCompleted && typeof src.dailyCompleted === "object" && !Array.isArray(src.dailyCompleted)) ? src.dailyCompleted : {}
    };
}

/**
 * Loads persistent career stats from localStorage, migrating v1 records when present.
 * @return {object} Career stats summary object.
 */
function LoadCareerStats() {
    try {
        var rawV2 = localStorage.getItem(CAREER_STORAGE_KEY);
        if (rawV2) {
            return NormalizeCareerStats(JSON.parse(rawV2));
        }
        var rawV1 = localStorage.getItem(CAREER_LEGACY_STORAGE_KEY);
        if (rawV1) {
            var migrated = NormalizeCareerStats(JSON.parse(rawV1));
            SaveCareerStats(migrated);
            return migrated;
        }
    } catch (e) {}
    return NormalizeCareerStats(null);
}

/**
 * Saves persistent career stats to localStorage under the v2 key.
 * @param {object} stats Career stats object.
 */
function SaveCareerStats(stats) {
    try {
        localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(NormalizeCareerStats(stats)));
    } catch (e) {}
}

/**
 * Loads saved career launcher preferences (difficulty, specialty filter).
 * @return {object} Launcher preferences object.
 */
function LoadCareerPrefs() {
    var defaults = { difficulty: "attending", specialty: "any" };
    try {
        var raw = localStorage.getItem(CAREER_PREFS_KEY);
        if (raw) {
            var p = JSON.parse(raw);
            if (p && typeof p === "object") {
                if (p.difficulty === "trainee" || p.difficulty === "attending" || p.difficulty === "boards") {
                    defaults.difficulty = p.difficulty;
                }
                if (typeof p.specialty === "string" && p.specialty.length > 0) {
                    defaults.specialty = p.specialty;
                }
            }
        }
    } catch (e) {}
    return defaults;
}

/**
 * Persists career launcher preferences under a versioned localStorage key.
 * @param {object} prefs Launcher preferences object.
 */
function SaveCareerPrefs(prefs) {
    try {
        localStorage.setItem(CAREER_PREFS_KEY, JSON.stringify({
            difficulty: prefs.difficulty || "attending",
            specialty: prefs.specialty || "any"
        }));
    } catch (e) {}
}

/**
 * Records a completed career case outcome, specialty tally, daily seed, and complications.
 * @param {boolean} passed True when the case ended in a pass.
 * @param {Array<object>} incidents List of incident records.
 * @param {string} [specialty] Optional surgical specialty key.
 * @param {string} [seed] Optional replay or daily seed code.
 * @return {object} Updated career stats.
 */
function RecordCareerOutcome(passed, incidents, specialty, seed) {
    var stats = LoadCareerStats();
    stats.played += 1;
    if (passed) stats.passed += 1;
    else stats.failed += 1;

    var specKey = (typeof specialty === "string" && specialty.length > 0) ? specialty : "general";
    if (!stats.bySpecialty[specKey]) {
        stats.bySpecialty[specKey] = { played: 0, passed: 0, failed: 0 };
    }
    stats.bySpecialty[specKey].played += 1;
    if (passed) stats.bySpecialty[specKey].passed += 1;
    else stats.bySpecialty[specKey].failed += 1;

    if (typeof seed === "string" && seed === GetDailyCareerSeed() && passed) {
        stats.dailyCompleted[seed] = true;
    }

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


// 2. DETERMINISTIC SEEDED PRNG + DIFFICULTY PRESETS


var ActiveCareerRng = Math.random;

/**
 * Converts a seed string into a 32-bit unsigned integer hash.
 * @param {string} seedStr Seed string.
 * @return {number} Unsigned 32-bit hash.
 */
function HashSeedString(seedStr) {
    var s = String(seedStr || "0").toUpperCase();
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

/**
 * Builds a deterministic mulberry32 PRNG function from a string seed.
 * @param {string} seedStr Seed code.
 * @return {function(): number} PRNG returning values in [0, 1).
 */
function CreateSeededRng(seedStr) {
    var a = HashSeedString(seedStr);
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Generates a short 6-character alphanumeric seed code.
 * @return {string} Uppercase seed string.
 */
function GenerateSeedCode() {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var out = "";
    for (var i = 0; i < 6; i++) {
        out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
}

function randFloat() { return ActiveCareerRng(); }
function randInt(lo, hi) { return lo + Math.floor(randFloat() * (hi - lo + 1)); }
function randPick(arr) { return arr[Math.floor(randFloat() * arr.length)]; }
function randChance(p) { return randFloat() < p; }

var CAREER_DIFFICULTIES = {
    trainee: {
        label: "Trainee",
        zeroCrisisProb: 0.30,
        singleCrisisProb: 0.60,
        hiddenAllergyProb: 0.15,
        clueHideProb: 0.0,
        reqCooldownMult: 1.35,
        scorePenalty: 10
    },
    attending: {
        label: "Attending",
        zeroCrisisProb: 0.18,
        singleCrisisProb: 0.56,
        hiddenAllergyProb: 0.35,
        clueHideProb: 0.25,
        reqCooldownMult: 1.0,
        scorePenalty: 25
    },
    boards: {
        label: "Boards",
        zeroCrisisProb: 0.05,
        singleCrisisProb: 0.45,
        hiddenAllergyProb: 0.55,
        clueHideProb: 0.55,
        reqCooldownMult: 0.78,
        scorePenalty: 40
    }
};


// 3. PATIENT DEMOGRAPHICS + STRUCTURED SURGICAL TEMPLATES


var CAREER_DEMOGRAPHICS = {
    8: {
        label: "Infant Male", sex: "M", cat: "neonatal",
        age: function () { return randInt(4, 11) + " months"; },
        lbm: [6, 10], hr: [128, 152], sbp: [72, 86], dbp: [42, 52], rr: [26, 32], tv: [42, 74],
        cords: 8, carina: 12, initDepth: 10, dsp: 18, macFactor: 1.15, vo2Factor: 1.00, react: 1.25
    },
    1: {
        label: "Small Child Male", sex: "M", cat: "pediatric",
        age: function () { return randInt(3, 6) + " years"; },
        lbm: [14, 19], hr: [96, 118], sbp: [86, 102], dbp: [52, 62], rr: [20, 24], tv: [95, 138],
        cords: 11, carina: 16, initDepth: 14, dsp: 30, macFactor: 1.15, vo2Factor: 1.00, react: 1.20
    },
    2: {
        label: "Teenager Male", sex: "M", cat: "adult",
        age: function () { return randInt(14, 17) + " years"; },
        lbm: [52, 66], hr: [68, 86], sbp: [108, 124], dbp: [64, 76], rr: [14, 18], tv: [420, 520],
        cords: 17, carina: 24, initDepth: 21, dsp: 75, macFactor: 1.10, vo2Factor: 1.05, react: 1.05
    },
    3: {
        label: "Adult Woman", sex: "F", cat: "adult",
        age: function () { return randInt(23, 44) + " years"; },
        lbm: [48, 63], hr: [68, 86], sbp: [106, 126], dbp: [64, 78], rr: [12, 16], tv: [400, 500],
        cords: 16, carina: 23, initDepth: 20, dsp: 70, macFactor: 1.00, vo2Factor: 1.00, react: 1.00
    },
    4: {
        label: "Adult Male", sex: "M", cat: "adult",
        age: function () { return randInt(25, 49) + " years"; },
        lbm: [66, 84], hr: [64, 84], sbp: [112, 134], dbp: [68, 84], rr: [12, 16], tv: [500, 620],
        cords: 18, carina: 25, initDepth: 22, dsp: 85, macFactor: 1.00, vo2Factor: 1.00, react: 1.00
    },
    5: {
        label: "Older Adult Female", sex: "F", cat: "adult",
        age: function () { return randInt(52, 65) + " years"; },
        lbm: [50, 65], hr: [66, 86], sbp: [122, 148], dbp: [72, 88], rr: [12, 16], tv: [420, 520],
        cords: 16, carina: 23, initDepth: 20, dsp: 75, macFactor: 0.88, vo2Factor: 0.95, react: 1.00
    },
    6: {
        label: "Senior Woman", sex: "F", cat: "adult",
        age: function () { return randInt(70, 86) + " years"; },
        lbm: [44, 58], hr: [62, 82], sbp: [128, 158], dbp: [68, 86], rr: [12, 15], tv: [350, 420],
        cords: 16, carina: 23, initDepth: 20, dsp: 75, macFactor: 0.75, vo2Factor: 0.90, react: 0.95
    },
    7: {
        label: "Senior Male", sex: "M", cat: "adult",
        age: function () { return randInt(70, 86) + " years"; },
        lbm: [60, 76], hr: [60, 82], sbp: [128, 160], dbp: [70, 88], rr: [12, 16], tv: [460, 550],
        cords: 18, carina: 25, initDepth: 22, dsp: 85, macFactor: 0.75, vo2Factor: 0.90, react: 0.95
    }
};

var CAREER_SPECIALTY_LABELS = {
    any: "Any Specialty",
    general: "General / Lap",
    ortho: "Ortho / Trauma",
    thoracic: "Thoracic / Airway",
    neuro: "Neuro / Spine",
    cardiac: "Cardiac / Vascular",
    obstetric: "Obstetric / Gyn",
    peds: "Pediatric / ENT"
};

var CAREER_SURGICAL_TEMPLATES = [
    {
        id: "gen_lap_chole", specialty: "general", name: "Laparoscopic Cholecystectomy",
        demos: [3, 4, 5], position: "reverseTrend", prepRange: [35, 45], durRange: [470, 600], closingRange: [90, 115], eblRate: 1.5, pipBase: 26, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false,
        monitors: ["Standard ASA", "CO2 insufflation raises PIP"], compWeights: { C28_bronchospasm: 1.4, C46_rv_failure: 1.3 },
        note: "Laparoscopic CO2 insufflation: expect moderate PIP rise and reverse Trendelenburg request."
    },
    {
        id: "gen_exp_lap", specialty: "general", name: "Exploratory Laparotomy",
        demos: [4, 5, 6, 7], position: "supine", prepRange: [45, 55], durRange: [640, 760], closingRange: [120, 145], eblRate: 8.0, pipBase: 22, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true, neuraxialOptions: ["combined"],
        monitors: ["Consider Art-Line", "Type and cross ready"], compWeights: { C43_hemorrhage: 2.5, C44_vasoplegia: 1.8 },
        note: "Full stomach RSI indicated. Anticipate substantial fluid shifts and surgical bleeding."
    },
    {
        id: "gen_lap_appy", specialty: "general", name: "Laparoscopic Appendectomy",
        demos: [1, 2, 3, 4], position: "trend", prepRange: [35, 45], durRange: [440, 560], closingRange: [80, 110], eblRate: 1.2, pipBase: 25, reactMult: 1.05,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true,
        monitors: ["Standard ASA"], compWeights: { C25_laryngospasm: 1.4, C27_aspiration: 1.5 },
        note: "Acute abdomen: RSI precautions recommended. Expect Trendelenburg tilt."
    },
    {
        id: "gen_lap_colectomy", specialty: "general", name: "Laparoscopic Colectomy",
        demos: [5, 6, 7], position: "trend", prepRange: [45, 55], durRange: [650, 770], closingRange: [120, 145], eblRate: 4.0, pipBase: 27, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false, neuraxialOptions: ["combined"],
        monitors: ["Consider Art-Line", "Foley catheter"], compWeights: { C43_hemorrhage: 1.6, C46_rv_failure: 1.3 },
        note: "Steep Trendelenburg and pneumoperitoneum elevate CVP and peak airway pressure."
    },
    {
        id: "ortho_acl", specialty: "ortho", name: "ACL Reconstruction",
        demos: [2, 3, 4], position: "supine", prepRange: [25, 35], durRange: [320, 430], closingRange: [65, 90], eblRate: 1.0, pipBase: 21, reactMult: 1.0,
        needsRelaxation: false, needsHeparin: false, needsAbx: true, bpTarget: "tight", fullStomach: false, neuraxialOptions: ["spinal", "epidural"], minBlockLevel: 10,
        monitors: ["Standard ASA"], compWeights: { C28_bronchospasm: 1.1 },
        note: "Sports orthopedic procedure with tourniquet; maintain stable hemodynamics."
    },
    {
        id: "ortho_shoulder_bc", specialty: "ortho", name: "Shoulder Arthroscopy (Beach Chair)",
        demos: [3, 4, 5], position: "beachChair", prepRange: [25, 35], durRange: [320, 430], closingRange: [65, 90], eblRate: 1.5, pipBase: 21, reactMult: 1.0,
        needsRelaxation: false, needsHeparin: false, needsAbx: true, bpTarget: "high", fullStomach: false,
        monitors: ["Consider Art-Line at tragus"], compWeights: { C44_vasoplegia: 1.6 },
        note: "Beach chair positioning reduces venous return; protect cerebral perfusion pressure."
    },
    {
        id: "ortho_tibia_trauma", specialty: "ortho", name: "Tibial Intramedullary Nail",
        demos: [2, 4, 7], position: "supine", prepRange: [35, 45], durRange: [500, 620], closingRange: [90, 120], eblRate: 5.0, pipBase: 22, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true, neuraxialOptions: ["spinal"], minBlockLevel: 10,
        monitors: ["Large-bore IV access"], compWeights: { C43_hemorrhage: 1.8, C46_rv_failure: 1.9 },
        note: "Long-bone fracture: monitor for fat/marrow embolism and blood loss."
    },
    {
        id: "ortho_hip_hemi", specialty: "ortho", name: "Hip Hemiarthroplasty",
        demos: [6, 7], position: "lateral", prepRange: [35, 45], durRange: [500, 620], closingRange: [95, 120], eblRate: 6.5, pipBase: 23, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "high", fullStomach: false, neuraxialOptions: ["spinal", "epidural"], minBlockLevel: 10,
        monitors: ["Consider Art-Line", "Active warming"], compWeights: { C43_hemorrhage: 1.9, C46_rv_failure: 2.0 },
        note: "Cemented prosthesis risk: watch for sudden hypotension, hypoxemia, and RV strain."
    },
    {
        id: "thor_wedge", specialty: "thoracic", name: "Thoracotomy / Wedge Resection",
        demos: [5, 6, 7], position: "lateral", prepRange: [45, 55], durRange: [650, 770], closingRange: [120, 150], eblRate: 5.5, pipBase: 26, reactMult: 1.25,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false, neuraxialOptions: ["combined"],
        monitors: ["Art-Line strongly advised", "Watch PIP and SpO2"], compWeights: { C28_bronchospasm: 2.0, C45_cardiogenic: 1.5 },
        note: "Lateral decubitus thoracic surgery: elevated airway reactivity and shunt risk."
    },
    {
        id: "thor_thyroid", specialty: "thoracic", name: "Thyroidectomy",
        demos: [3, 4, 5], position: "reverseTrend", prepRange: [30, 35], durRange: [340, 440], closingRange: [70, 90], eblRate: 2.0, pipBase: 22, reactMult: 1.2,
        needsRelaxation: false, needsHeparin: false, needsAbx: false, bpTarget: "tight", fullStomach: false,
        monitors: ["Smooth emergence critical"], compWeights: { C25_laryngospasm: 1.8, C21_cicv: 1.4 },
        note: "Airway-adjacent neck dissection: avoid coughing on emergence to reduce hematoma risk."
    },
    {
        id: "neuro_lumbar", specialty: "neuro", name: "Lumbar Microdiscectomy",
        demos: [3, 4, 5], position: "prone", prepRange: [35, 45], durRange: [500, 620], closingRange: [95, 120], eblRate: 4.0, pipBase: 26, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false,
        monitors: ["Verify ETT depth after prone turn"], compWeights: { C46_rv_failure: 1.6 },
        note: "Prone positioning raises abdominal/CVP pressure and peak airway pressures."
    },
    {
        id: "neuro_crani", specialty: "neuro", name: "Craniotomy for Tumor Resection",
        demos: [3, 4, 5, 6], position: "reverseTrend", prepRange: [45, 55], durRange: [670, 780], closingRange: [125, 150], eblRate: 5.5, pipBase: 21, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "tight", fullStomach: false,
        monitors: ["Art-Line strongly advised", "Tight PaCO2 control"], compWeights: { C46_rv_failure: 2.2, C43_hemorrhage: 1.5 },
        note: "Head-up neurosurgery: monitor for venous air embolism (sudden EtCO2 drop) and avoid hypertension."
    },
    {
        id: "card_cea", specialty: "cardiac", name: "Carotid Endarterectomy",
        demos: [6, 7], position: "supine", prepRange: [35, 45], durRange: [490, 620], closingRange: [90, 120], eblRate: 3.5, pipBase: 22, reactMult: 1.0,
        needsRelaxation: false, needsHeparin: true, needsAbx: true, bpTarget: "high", fullStomach: false,
        monitors: ["Art-Line strongly advised", "ACT for Heparin/Protamine"], compWeights: { C45_cardiogenic: 2.0, C59_asystole: 1.4 },
        note: "Carotid cross-clamp requires systemic Heparin, elevated perfusion pressure, and Protamine planning."
    },
    {
        id: "card_aaa", specialty: "cardiac", name: "Open Abdominal Aortic Repair",
        demos: [6, 7], position: "supine", prepRange: [45, 55], durRange: [680, 790], closingRange: [125, 150], eblRate: 12.0, pipBase: 23, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: true, needsAbx: true, bpTarget: "tight", fullStomach: false,
        monitors: ["Art-Line + CVP/PA Cath", "ACT + frequent Hct/ABG"], compWeights: { C43_hemorrhage: 2.8, C45_cardiogenic: 2.0, C58_vfib: 1.5 },
        note: "Major vascular surgery: anticipate Heparin dosing, high blood loss, acidosis, and clamp shifts."
    },
    {
        id: "ob_csec", specialty: "obstetric", name: "Emergency Cesarean Section",
        demos: [3], position: "leftUterine", prepRange: [30, 40], durRange: [460, 580], closingRange: [90, 115], eblRate: 9.0, pipBase: 24, reactMult: 1.1,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true, isPregnant: true, neuraxialOptions: ["spinal", "epidural"], minBlockLevel: 15,
        monitors: ["Left uterine displacement", "Large-bore IV access"], compWeights: { C87_pph: 3.2, C86_ob_difficult_airway: 2.0, C27_aspiration: 1.8 },
        note: "Obstetric emergency: full stomach RSI, left uterine displacement, and hemorrhage readiness."
    },
    {
        id: "ob_tah", specialty: "obstetric", name: "Total Abdominal Hysterectomy",
        demos: [3, 5], position: "trend", prepRange: [35, 45], durRange: [510, 630], closingRange: [95, 120], eblRate: 5.5, pipBase: 25, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false, neuraxialOptions: ["spinal", "combined"], minBlockLevel: 12,
        monitors: ["Standard ASA", "Foley catheter"], compWeights: { C43_hemorrhage: 1.7 },
        note: "Pelvic surgery in Trendelenburg positioning; watch EBL and ventilatory compliance."
    },
    {
        id: "peds_ta", specialty: "peds", name: "Tonsillectomy and Adenoidectomy",
        demos: [1], position: "supine", prepRange: [25, 35], durRange: [290, 390], closingRange: [55, 75], eblRate: 1.8, pipBase: 20, reactMult: 1.35,
        needsRelaxation: false, needsHeparin: false, needsAbx: false, bpTarget: "normo", fullStomach: false,
        monitors: ["Weight-based dosing card"], compWeights: { C81_peds_spasm: 2.8, C25_laryngospasm: 2.2 },
        note: "Shared airway ENT case: elevated laryngospasm risk during induction and emergence."
    },
    {
        id: "peds_pyloro", specialty: "peds", name: "Laparoscopic Pyloromyotomy",
        demos: [8], position: "reverseTrend", prepRange: [25, 35], durRange: [300, 400], closingRange: [60, 80], eblRate: 0.5, pipBase: 21, reactMult: 1.3,
        needsRelaxation: true, needsHeparin: false, needsAbx: false, bpTarget: "normo", fullStomach: true,
        monitors: ["Neonatal dosing card", "Active warming"], compWeights: { C81_peds_spasm: 2.4, C43_hemorrhage: 0.5 },
        note: "Infant full stomach: gentle weight-scaled dosing, temperature protection, and careful oxygenation."
    },
    {
        id: "peds_hernia", specialty: "peds", name: "Pediatric Inguinal Hernia Repair",
        demos: [1, 8], position: "supine", prepRange: [25, 35], durRange: [280, 380], closingRange: [60, 80], eblRate: 0.6, pipBase: 20, reactMult: 1.25,
        needsRelaxation: false, needsHeparin: false, needsAbx: false, bpTarget: "normo", fullStomach: false,
        monitors: ["Weight-based dosing card"], compWeights: { C81_peds_spasm: 2.0 },
        note: "Short pediatric/infant repair: preserve temperature and watch airway reactivity."
    },
    {
        id: "peds_cdh", specialty: "peds", name: "Neonatal Diaphragmatic Hernia Repair",
        demos: [8], position: "supine", prepRange: [30, 40], durRange: [360, 480], closingRange: [70, 95], eblRate: 1.1, pipBase: 26, reactMult: 1.35,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true,
        monitors: ["Neonatal dosing card", "Art-Line strongly advised", "Gentle peak pressures"], compWeights: { C81_peds_spasm: 2.2, C48_pneumothorax: 2.0, C46_rv_failure: 1.8 },
        note: "Neonatal pulmonary hypoplasia: avoid high airway pressures, avoid N2O, and protect normothermia."
    },
    {
        id: "peds_tef", specialty: "peds", name: "Tracheoesophageal Fistula Repair",
        demos: [8], position: "lateral", prepRange: [30, 40], durRange: [380, 500], closingRange: [75, 100], eblRate: 1.0, pipBase: 25, reactMult: 1.4,
        needsRelaxation: false, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true,
        monitors: ["Neonatal dosing card", "Watch SpO2 and gastric distension"], compWeights: { C81_peds_spasm: 2.6, C27_aspiration: 1.8, C104_airway_fire: 1.3 },
        note: "Neonatal shared airway: preserve oxygenation with gentle ventilation and meticulous secretion control."
    },
    {
        id: "gen_gi_bleed", specialty: "general", name: "Emergent Upper GI Bleed Laparotomy",
        demos: [4, 5, 6, 7], position: "supine", prepRange: [30, 40], durRange: [480, 620], closingRange: [95, 120], eblRate: 11.5, pipBase: 22, reactMult: 1.05,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: true,
        monitors: ["Art-Line strongly advised", "Type and cross ready", "Large-bore IV access"], compWeights: { C43_hemorrhage: 3.0, C27_aspiration: 2.0, C106_transfusion_rxn: 1.8 },
        note: "Active bleeding with full stomach: RSI, aggressive blood/volume preparedness, and watch for transfusion reactions."
    },
    {
        id: "gen_robot_prostate", specialty: "general", name: "Robotic Prostatectomy (Steep Trendelenburg)",
        demos: [5, 7], position: "trend", prepRange: [40, 50], durRange: [560, 700], closingRange: [100, 130], eblRate: 3.0, pipBase: 30, reactMult: 1.05,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false,
        monitors: ["Standard ASA", "Watch PIP and facial edema"], compWeights: { C46_rv_failure: 1.5, C28_bronchospasm: 1.4, C80_peep_collapse: 1.4 },
        note: "Steep head-down pneumoperitoneum elevates PIP, ICP, and venous congestion; limit excess crystalloid."
    },
    {
        id: "ob_gyn_lap", specialty: "obstetric", name: "Laparoscopic Ovarian Cystectomy",
        demos: [3], position: "trend", prepRange: [30, 40], durRange: [360, 480], closingRange: [70, 90], eblRate: 2.0, pipBase: 26, reactMult: 1.0,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "normo", fullStomach: false, neuraxialOptions: ["spinal", "epidural"], minBlockLevel: 12,
        monitors: ["Standard ASA"], compWeights: { C100_high_spinal: 1.4, C102_failed_neuraxial: 1.4, C103_wet_tap: 1.3 },
        note: "Pelvic laparoscopy in Trendelenburg; consider airway pressure and neuraxial block height."
    },
    {
        id: "neuro_sitting_pf", specialty: "neuro", name: "Posterior Fossa Craniotomy (Sitting)",
        demos: [3, 4, 5, 6], position: "beachChair", prepRange: [45, 55], durRange: [620, 760], closingRange: [115, 140], eblRate: 4.5, pipBase: 22, reactMult: 1.05,
        needsRelaxation: true, needsHeparin: false, needsAbx: true, bpTarget: "tight", fullStomach: false,
        monitors: ["Art-Line at tragus", "CVP/VAE vigilance", "Avoid N2O"], compWeights: { C105_vae: 3.0, C46_rv_failure: 1.7, C44_vasoplegia: 1.4 },
        note: "Sitting craniotomy: high venous air embolism risk; avoid N2O and keep cerebral perfusion stable."
    }
];


// 4. CAREER DEBRIEF + COMPLICATION COMPATIBILITY


/**
 * Builds the board-style debrief including seed, vitals excursions, handoff state, and incidents.
 * @param {object} ctx Career runtime context.
 * @param {boolean} isPreview True when viewing debrief before case end.
 * @return {string} Formatted debrief text.
 */
function BuildCareerDebrief(ctx, isPreview) {
    var lines = [];
    var passed = (SimState.case.currentState.finalState === 1);
    var failed = (SimState.case.currentState.finalState === -1);

    if (!ctx.outcomeRecorded && (passed || failed)) {
        ctx.outcomeRecorded = true;
        ctx.savedStats = RecordCareerOutcome(passed, ctx.incidents, ctx.specialty, ctx.seed);
    }

    var deathReasonFallback = (typeof SimState !== "undefined" && SimState && SimState.hemo && SimState.hemo.deathReason) ? SimState.hemo.deathReason : "UNRESOLVED CRISIS";
    var outcomeLine = passed
        ? "OUTCOME: PATIENT SURVIVED AND RECOVERED (PASS)"
        : (failed
            ? ("OUTCOME: CRITICAL FAILURE / PATIENT EXPIRED (" + (ctx.failReason || deathReasonFallback) + ")")
            : (isPreview ? "OUTCOME: IN PROGRESS (ACTIVE CASE)" : "OUTCOME: CASE ENDED EARLY / INCOMPLETE"));

    lines.push("====================================================");
    lines.push(outcomeLine);
    lines.push("====================================================");
    lines.push("Patient: " + ctx.ageStr + " " + ctx.demo.label + " (" + ctx.lbm + " kg) | " + ctx.surgery);
    lines.push("Seed: " + (ctx.seed || "N/A") + (ctx.seed === GetDailyCareerSeed() ? " [DAILY]" : "") + " | Difficulty: " + (ctx.difficultyLabel || "Attending"));
    lines.push("Specialty: " + (CAREER_SPECIALTY_LABELS[ctx.specialty] || ctx.specialty || "General"));
    lines.push("Traits: " + (ctx.traitsSummary.length ? ctx.traitsSummary.join(", ") : "Standard perioperative risk"));
    lines.push("");

    var minMapFloor = (ctx.demo && ctx.demo.cat === "neonatal") ? 38 : ((ctx.demo && ctx.demo.cat === "pediatric") ? 46 : 60);
    var minMapSeen = Number.isFinite(ctx.minMapSeen) ? Math.round(ctx.minMapSeen) : Math.round(SimState.hemo.abpM || 0);
    var minSpo2Seen = Number.isFinite(ctx.minSpo2Seen) ? Math.round(ctx.minSpo2Seen) : Math.round(SimState.gas.spo2 || 0);
    var minTempSeen = Number.isFinite(ctx.minTempSeen) ? ctx.minTempSeen.toFixed(1) : (Number(SimState.hemo.temperature) || 36.8).toFixed(1);
    var maxPipSeen = Number.isFinite(ctx.maxPipSeen) ? Math.round(ctx.maxPipSeen) : Math.round(SimState.resp.monPip || 0);
    var totalIn = Math.round((SimState.fluids.totalLr || 0) + (SimState.fluids.totalNs || 0) + (SimState.fluids.totalPl || 0) + (SimState.fluids.totalAlb || 0) + (SimState.fluids.totalPrbc || 0));
    var totalEbl = Math.round(SimState.fluids.totalEbl || 0);
    var totalUo = Math.round(SimState.fluids.totalUo || 0);

    lines.push("--- PERIOPERATIVE VITALS + HANDOFF REVIEW ---");
    lines.push("MAP Excursion: nadir " + minMapSeen + " mmHg | time < " + minMapFloor + " mmHg: " + Math.round(ctx.mapLowSec || 0) + " s");
    lines.push("SpO2 Excursion: nadir " + minSpo2Seen + "% | time < 90%: " + Math.round(ctx.spo2LowSec || 0) + " s");
    lines.push("Temperature: nadir " + minTempSeen + " C | time < 35.8 C: " + Math.round(ctx.tempLowSec || 0) + " s | Peak PIP: " + maxPipSeen + " cmH2O");
    lines.push("Fluids / Balance: In " + totalIn + " mL | EBL " + totalEbl + " mL | UO " + totalUo + " mL | Net " + (totalIn - totalEbl - totalUo) + " mL");
    lines.push("End-Case State: Airway " + (SimState.airway.airwayStr || "none") + " | DoA " + Number(SimState.drugs.doa || 0).toFixed(2) + " | NMB " + Number(SimState.drugs.nmb || 0).toFixed(2) + " | Temp " + (Number(SimState.hemo.temperature) || 36.8).toFixed(1) + " C");
    if (ctx.handoffNotes && ctx.handoffNotes.length > 0) {
        lines.push("Handoff Critique: " + ctx.handoffNotes.join(" | "));
    }
    lines.push("");

    lines.push("--- COMPLICATIONS AND INCIDENT DIAGNOSIS ---");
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
            if (inc.def.clue) {
                var wasHidden = Boolean(ctx.hiddenClueIds && ctx.hiddenClueIds[inc.def.id]);
                lines.push("   Preop Link: " + (wasHidden ? "Hidden by difficulty setting" : "Charted in Preop") + " - " + inc.def.clue);
            }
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
    var spStat = stats.bySpecialty && stats.bySpecialty[ctx.specialty];
    if (spStat) {
        lines.push((CAREER_SPECIALTY_LABELS[ctx.specialty] || ctx.specialty) + ": " + spStat.passed + " / " + spStat.played + " survived");
    }
    lines.push("Complication Compendium: " + encCount + " / " + totalKnown + " encountered (" + resCount + " mastered)");

    return lines.join("\n");
}

function AreComplicationsCompatible(existing, candidate) {
    var lethalArrest = { C58_vfib: 1, C59_asystole: 1 };
    var shockGroup = { C43_hemorrhage: 1, C44_vasoplegia: 1, C45_cardiogenic: 1, C46_rv_failure: 1, C92_tamponade: 1, C87_pph: 1, C105_vae: 1 };
    var airwayGroup = { C21_cicv: 1, C25_laryngospasm: 1, C27_aspiration: 1, C28_bronchospasm: 1, C81_peds_spasm: 1, C86_ob_difficult_airway: 1, C104_airway_fire: 1, C107_neck_hematoma: 1 };
    var mhGroup = { C17_mh_volatile: 1, C18_mh_succ: 1 };
    var nxGroup = { C100_high_spinal: 1, C101_last_toxicity: 1, C102_failed_neuraxial: 1, C103_wet_tap: 1 };

    for (var i = 0; i < existing.length; i++) {
        var id = existing[i].def.id;
        if (id === candidate.id) return false;
        if (lethalArrest[id] && lethalArrest[candidate.id]) return false;
        if (shockGroup[id] && shockGroup[candidate.id]) return false;
        if (airwayGroup[id] && airwayGroup[candidate.id]) return false;
        if (mhGroup[id] && mhGroup[candidate.id]) return false;
        if (nxGroup[id] && nxGroup[candidate.id]) return false;
    }
    return true;
}

/**
 * Selects a complication from pool respecting template weight multipliers.
 * @param {Array<object>} pool Compatible complication entries.
 * @param {object} weights Map of complication id to weight multiplier.
 * @return {object|null} Selected complication definition.
 */
function PickWeightedComplication(pool, weights) {
    if (!pool || pool.length === 0) return null;
    var wMap = weights || {};
    var total = 0;
    for (var i = 0; i < pool.length; i++) {
        var w = Number(wMap[pool[i].id]);
        total += (isFinite(w) && w > 0) ? w : 1.0;
    }
    if (total <= 0) return randPick(pool);
    var r = randFloat() * total;
    for (var j = 0; j < pool.length; j++) {
        var wj = Number(wMap[pool[j].id]);
        r -= (isFinite(wj) && wj > 0) ? wj : 1.0;
        if (r <= 0) return pool[j];
    }
    return pool[pool.length - 1];
}

function PickEligibleComplications(ctx) {
    var catalog = (typeof ComplicationCatalog !== "undefined") ? ComplicationCatalog : [];
    var diff = CAREER_DIFFICULTIES[ctx.difficulty] || CAREER_DIFFICULTIES.attending;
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
        C99_stage2_extub: 1, C101_last_toxicity: 1, C106_transfusion_rxn: 1
    };

    var byPhase = { induction: [], maintenance: [], emergence: [] };
    for (var i = 0; i < catalog.length; i++) {
        var c = catalog[i];
        if (reactiveIds[c.id]) continue;
        if ((c.id === "C17_mh_volatile" || c.id === "C18_mh_succ") && !ctx.mhSusceptible) continue;
        if (c.eligible && !c.eligible(ctx)) continue;
        if (!c.phases || !c.phases.length) continue;
        for (var p = 0; p < c.phases.length; p++) {
            var ph = c.phases[p];
            if (byPhase[ph]) byPhase[ph].push(c);
        }
    }

    var scheduled = [];
    var weights = (ctx.template && ctx.template.compWeights) ? ctx.template.compWeights : {};
    function pickFrom(list, phase, delaySec) {
        var pool = list.filter(function (c) { return AreComplicationsCompatible(scheduled, c); });
        if (!pool.length) return null;
        var chosen = PickWeightedComplication(pool, weights);
        return { def: chosen, phase: phase, delaySec: delaySec, fired: false, skipped: false, resolved: false };
    }

    var surgDur = ctx.surgDuration || 540;
    var closingDur = ctx.closingDuration || 105;
    var latestMaint = Math.max(90, Math.round(surgDur * 0.80));
    var minMaint = Math.max(30, Math.round(surgDur * 0.08));
    var secondGap = Math.max(70, Math.round(surgDur * 0.22));
    var emLo = Math.max(12, Math.round(closingDur * 0.20));
    var emHi = Math.max(emLo + 15, Math.round(closingDur * 0.65));

    var roll = randFloat();
    if (roll < diff.zeroCrisisProb) {
        return scheduled;
    }

    if (roll < diff.zeroCrisisProb + diff.singleCrisisProb) {
        var phaseRoll = randFloat();
        var targetPhase = phaseRoll < 0.25 ? "induction" : (phaseRoll < 0.78 ? "maintenance" : "emergence");
        var delay = targetPhase === "induction"
            ? randInt(0, 20)
            : (targetPhase === "maintenance" ? randInt(minMaint, latestMaint) : randInt(emLo, emHi));
        var single = pickFrom(byPhase[targetPhase], targetPhase, delay) ||
                     pickFrom(byPhase.maintenance, "maintenance", randInt(minMaint, latestMaint));
        if (single) scheduled.push(single);
    } else {
        var hasInd = false;
        if (randChance(0.45)) {
            var ind = pickFrom(byPhase.induction, "induction", randInt(0, 20));
            if (ind) {
                scheduled.push(ind);
                hasInd = true;
            }
        }

        var firstMaintLo = hasInd ? Math.max(45, Math.round(surgDur * 0.12)) : minMaint;
        var firstMaintHi = hasInd ? Math.max(firstMaintLo + 20, Math.floor(surgDur * 0.55)) : Math.max(firstMaintLo + 20, Math.floor(surgDur * 0.35));
        var firstMaintDelay = randInt(firstMaintLo, Math.min(latestMaint, firstMaintHi));
        var maint1 = pickFrom(byPhase.maintenance, "maintenance", firstMaintDelay);
        if (maint1) scheduled.push(maint1);

        if (scheduled.length < 2) {
            if (randChance(0.45) && maint1 && (firstMaintDelay + secondGap) <= latestMaint) {
                var secondMaintDelay = randInt(firstMaintDelay + secondGap, latestMaint);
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


// 5. LIVE SURGEON REQUEST DIRECTOR (VARIABLE TEMPERAMENT)


function CareerDrugCe(name) {
    return (typeof CcDrugCe === "function") ? CcDrugCe(name) : 0;
}

function CareerPositionLabel(pos) {
    var map = {
        supine: "Supine",
        trend: "Trendelenburg",
        reverseTrend: "Reverse Trendelenburg",
        sitting: "Sitting",
        leftUterine: "Left Uterine Displacement",
        lithotomy: "Lithotomy",
        prone: "Prone",
        lateral: "Lateral",
        beachChair: "Beach Chair"
    };
    return map[pos] || pos;
}

function NotifyOrTabBadge(urgent) {
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        var req = (SimState.case && SimState.case.surgeonReq) ? SimState.case.surgeonReq : null;
        var isUrg = Boolean(urgent || (req && req.status === "active" && req.attempt >= 3));
        if (SimState.ui.activeTab !== "or" || SimState.ui.activeOverlay) {
            SimState.ui.orNotification = true;
            var badge = $("orTabBadge");
            if (badge) {
                badge.style.display = "inline-block";
                if (badge.classList && badge.classList.toggle) {
                    badge.classList.toggle("is-urgent", isUrg);
                }
            }
        } else if (typeof UpdateSurgeonReqUi === "function") {
            UpdateSurgeonReqUi();
        }
    }
}

/**
 * Clears the OR tab notification flag, hides the badge, and strips urgent styling.
 */
function ClearOrTabBadge() {
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        SimState.ui.orNotification = false;
    }
    var badge = $("orTabBadge");
    if (badge) {
        badge.style.display = "none";
        if (badge.classList && badge.classList.remove) {
            badge.classList.remove("is-urgent");
        }
    }
}

/**
 * Evaluates live intraoperative state and manages calm, standard, or demanding surgeon requests.
 * @param {object} ctx Active career runtime context.
 * @param {number} dt Simulated elapsed seconds.
 * @param {boolean} isArrest True during cardiac arrest (suppresses routine requests).
 */
function StepSurgeonRequests(ctx, dt, isArrest) {
    if (!SimState || !SimState.case || !ctx.template) return;
    var step = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1;
    var isActiveSurg = (SimState.case.surgeonModeStr === "makingIncision" || SimState.case.surgeonModeStr === "operating");
    var isOperating = (SimState.case.surgeonModeStr === "operating");
    var isClosing = (SimState.case.surgeonModeStr === "closing");

    if (isActiveSurg) ctx.incisionSec = (ctx.incisionSec || 0) + step;
    if (isOperating) ctx.activeSurgSec = (ctx.activeSurgSec || 0) + step;
    if (isClosing) ctx.closingSec = (ctx.closingSec || 0) + step;

    if (isArrest || SimState.case.surgeonModeStr === "done" || SimState.case.surgeonModeStr === "waitingForPrep") {
        if (SimState.case.surgeonReq && SimState.case.surgeonReq.status === "active") {
            SimState.case.surgeonReq = null;
            ClearOrTabBadge();
            if (typeof UpdateSurgeonReqUi === "function") UpdateSurgeonReqUi();
        }
        return;
    }

    var tpl = ctx.template;
    var diff = CAREER_DIFFICULTIES[ctx.difficulty] || CAREER_DIFFICULTIES.attending;
    var surgDur = Number.isFinite(ctx.surgDuration) && ctx.surgDuration > 0 ? ctx.surgDuration : 540;
    var closingDur = Number.isFinite(ctx.closingDuration) && ctx.closingDuration > 0 ? ctx.closingDuration : 105;
    var paceScale = Math.max(0.70, Math.min(1.15, surgDur / 540));
    var tempBaseSec = Math.round(((ctx.surgeonTemperament === "demanding") ? 45 : ((ctx.surgeonTemperament === "calm") ? 95 : 70)) * paceScale);
    var req = SimState.case.surgeonReq;

    var opiCe = (typeof GetUnifiedOpioidLoad === "function")
        ? GetUnifiedOpioidLoad().eff
        : (CareerDrugCe("Sufentanil") + CareerDrugCe("Fentanyl") + 1.2 * CareerDrugCe("Remifentanil")
            + 0.45 * CareerDrugCe("Morphine") + 0.60 * CareerDrugCe("Hydromorphone"));
    var nx = (SimState && SimState.neuraxial) ? SimState.neuraxial : {};
    var isPrimaryNeuraxial = (ctx.technique === "spinal" || ctx.technique === "epidural");
    var hasAirwaySecured = (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico");
    var minReqBlock = tpl.minBlockLevel || 10;
    var blockAdequate = Boolean(nx.placed && !nx.patchy && (nx.blockLevel || 0) >= (minReqBlock - 1) && (nx.blockDensity || 0) >= 0.50);
    var neuraxialSoloActive = Boolean(isPrimaryNeuraxial && !nx.convertedToGa);
    if (neuraxialSoloActive && hasAirwaySecured && (SimState.drugs.doa >= 0.60 || SimState.gas.mac >= 0.60)) {
        nx.convertedToGa = true;
    }
    var hasArtLine = Boolean(typeof SimState.monitor.insertedArtLineFlag !== "undefined" && SimState.monitor.insertedArtLineFlag);
    var nbpMap = (typeof SimState.monitor.nbpM !== "undefined" && Number.isFinite(SimState.monitor.nbpM) && SimState.monitor.nbpM > 0) ? Math.round(SimState.monitor.nbpM) : 0;
    var trueMap = Number.isFinite(SimState.hemo.abpM) ? Math.round(SimState.hemo.abpM) : 80;
    var hasMeasuredBp = hasArtLine || nbpMap > 0;
    var measuredMap = hasArtLine ? trueMap : nbpMap;
    var hrNow = Number.isFinite(SimState.hemo.hr) ? SimState.hemo.hr : 75;
    var baseHr = Number.isFinite(ctx.baseHr) ? ctx.baseHr : 75;
    var baseMap = Number.isFinite(ctx.baseMap) ? ctx.baseMap : 85;
    var minMapFloor = (ctx.demo.cat === "neonatal") ? 42 : ((ctx.demo.cat === "pediatric") ? 50 : (tpl.bpTarget === "high" ? Math.round(baseMap * 0.90) : 60));
    var maxMapCap = Math.round(baseMap * 1.18);
    var bpCtxNote = (tpl.specialty === "neuro")
        ? "for cerebral perfusion"
        : ((tpl.needsHeparin && ctx.askedHeparin) ? "for clamp perfusion" : "for organ perfusion");
    var abxAllergy = Boolean(ctx.allergies && ctx.allergies.indexOf("Cefazolin") !== -1);
    var isConnected = (typeof SimState.monitor.connectedFlag === "undefined") ? true : Boolean(SimState.monitor.connectedFlag);
    var drugActive = function (name, minCe) {
        return (typeof CcDrugActive === "function") ? CcDrugActive(name, minCe) : (CareerDrugCe(name) >= (minCe || 0.05));
    };

    var tempNow = (typeof SimState.hemo.temperature !== "undefined" && Number.isFinite(SimState.hemo.temperature)) ? SimState.hemo.temperature : 36.8;
    if (SimState.case.timeInSec < (ctx.lastReqEndSec || 0)) {
        ctx.lastReqEndSec = 0;
    }

    function isStaleForPhase(r) {
        if (r.type === "needAntibiotic" && (isActiveSurg || isClosing)) return true;
        if (r.type === "needPosition" && (isActiveSurg || isClosing)) return true;
        if ((r.type === "needHeparin" || r.type === "needHypnotic" || r.type === "needNmb" || r.type === "needOpioid" || r.type === "needPipRelief" || r.type === "needSedation" || r.type === "needConvertGa") && isClosing) return true;
        if (r.type === "needOpioid" && (blockAdequate || (hasMeasuredBp && measuredMap < minMapFloor) || CareerDrugCe("Epinephrine") >= 0.15 || tempNow >= 38.5)) return true;
        if (r.type === "needPipRelief" && !isConnected) return true;
        if (r.type === "needCheckBp" && !isOperating) return true;
        if (r.type === "readyToWake" && !isClosing) return true;
        if (r.type === "needSedation" && (!neuraxialSoloActive || nx.convertedToGa)) return true;
        if (r.type === "needConvertGa" && nx.convertedToGa) return true;
        return false;
    }

    function checkSolved(r) {
        switch (r.type) {
            case "needAntibiotic":
                return drugActive("Cefazolin", 0.02) || abxAllergy;
            case "needPosition":
                return SimState.ui.positionStr === tpl.position;
            case "needOpioid":
                return blockAdequate || opiCe >= 0.45 || (hrNow <= baseHr + 10 && (!hasMeasuredBp || measuredMap <= baseMap + 12));
            case "needHypnotic":
                return SimState.drugs.doa >= 0.68 || SimState.gas.mac >= 0.70;
            case "needSedation":
                return SimState.drugs.doa >= 0.18 || hrNow <= baseHr + 10 || opiCe >= 0.30;
            case "needConvertGa":
                if (hasAirwaySecured && (SimState.drugs.doa >= 0.60 || SimState.gas.mac >= 0.60)) {
                    nx.convertedToGa = true;
                    return true;
                }
                return false;
            case "needNmb":
                return SimState.drugs.nmb >= 0.36;
            case "needHeparin":
                return drugActive("Heparin", 0.10);
            case "needProtamine":
                return drugActive("Protamine", 0.04) || CareerDrugCe("Heparin") < 0.15;
            case "needCheckBp":
                return hasMeasuredBp;
            case "needFluidOrBlood":
                return hasMeasuredBp && measuredMap >= minMapFloor;
            case "needBpControl":
                return (r.dir === "high")
                    ? (hasMeasuredBp && measuredMap >= minMapFloor)
                    : (hasMeasuredBp && measuredMap <= maxMapCap);
            case "needPipRelief":
                return SimState.resp.monPip < 31 || SimState.vent.breathModeStr === "spontaneous" || !isConnected;
            case "needAbxRedose":
                return Boolean(SimState.case.timeInSec >= (r.startedAtSec || 0) && drugActive("Cefazolin", 0.01)) || abxAllergy;
            case "needVolumeCheck":
                return Number(SimState.fluids.totalPrbc || 0) > 0 || Number(SimState.fluids.totalAlb || 0) > 0 || (hasMeasuredBp && measuredMap >= minMapFloor + 5);
            case "readyToWake":
                return SimState.drugs.doa < 0.50 && SimState.drugs.nmb < 0.30;
            default:
                return true;
        }
    }

    if (req && req.status === "active") {
        if (isStaleForPhase(req)) {
            SimState.case.surgeonReq = null;
            ctx.lastReqEndSec = SimState.case.timeInSec;
            ClearOrTabBadge();
            if (typeof UpdateSurgeonReqUi === "function") UpdateSurgeonReqUi();
            return;
        }
        if (checkSolved(req)) {
            req.status = "resolved";
            if (req.haltedSurgery && SimState.case.surgeonModeStr === "stopped") {
                req.message = "Good. Click Resume when ready.";
            } else {
                req.message = (ctx.surgeonTemperament === "demanding")
                    ? "Good, continuing."
                    : "Thanks, much better.";
            }
            req.resolvedAtSec = SimState.case.timeInSec;
            ctx.lastReqEndSec = SimState.case.timeInSec;
            ClearOrTabBadge();
            SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  Surgeon acknowledged: " + req.label + ".\n";
            if (typeof PushTimelineEvent === "function") {
                PushTimelineEvent("surgeon", "Surgeon resolved: " + req.label, "Attempt " + req.attempt + "/3", false);
            }
            if (!Array.isArray(SimState.case.surgeonHistory)) SimState.case.surgeonHistory = [];
            SimState.case.surgeonHistory.push({ type: req.type, label: req.label, attempts: req.attempt, timeSec: SimState.case.timeInSec });
            if (typeof UpdateSurgeonReqUi === "function") UpdateSurgeonReqUi();
            return;
        }

        if (SimState.case.surgeonModeStr === "stopped") return;

        var isCuffBpReq = (!hasArtLine && (req.type === "needCheckBp" || req.type === "needFluidOrBlood" || req.type === "needBpControl"));
        var escalateSec = Math.max(30, Math.round(tempBaseSec * diff.reqCooldownMult)) + (isCuffBpReq ? 20 : 0);
        req.elapsedSec += step;
        if (req.elapsedSec >= escalateSec && req.attempt < 3) {
            req.elapsedSec = 0;
            req.attempt += 1;
            var escMsg = (req.attempt === 2) ? req.msg2 : req.msg3;
            if (req.type === "needBpControl" && req.dir === "high") {
                escMsg = (req.attempt === 2)
                    ? ("MAP still " + measuredMap + "; target >= " + minMapFloor + ".")
                    : ("MAP too low (" + measuredMap + "); raise >= " + minMapFloor + ".");
            } else if (req.type === "needBpControl" && req.dir === "low") {
                escMsg = (req.attempt === 2)
                    ? ("Field oozing at MAP " + measuredMap + "; lower gently.")
                    : ("MAP too high (" + measuredMap + "); target <= " + maxMapCap + ".");
            } else if (req.type === "needFluidOrBlood") {
                escMsg = (req.attempt === 2)
                    ? ("Still low (MAP " + measuredMap + "); volume or pressor.")
                    : ("Sustained hypotension (MAP " + measuredMap + ").");
            } else if (req.type === "needPipRelief") {
                var livePip = Math.round(SimState.resp.monPip);
                escMsg = (req.attempt === 2)
                    ? ("PIP still high (" + livePip + " cmH2O).")
                    : ("High peak pressure (" + livePip + " cmH2O); correct now.");
            }
            req.message = escMsg;
            SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  Surgeon (" + req.attempt + "/3): " + req.message + "\n";
            var penaltyNote = (req.attempt === 3) ? (" (-" + diff.scorePenalty + " pts)") : "";
            if (typeof PushTimelineEvent === "function") {
                PushTimelineEvent("surgeon", "Surgeon (" + req.attempt + "/3): " + req.label, req.message + penaltyNote, false);
            }
            var stoppedNow = false;
            if (req.attempt === 3) {
                SimState.case.score = Math.max(0, SimState.case.score - diff.scorePenalty);
                if (ctx.surgeonTemperament === "demanding" && isOperating && (req.type === "needHypnotic" || req.type === "needNmb" || req.type === "needOpioid")) {
                    SimState.case.surgeonModeStr = "stopped";
                    SimState.case.surgeonStopTime = SimState.case.timeInSec;
                    SimState.case.surgicalPhase = "stopped";
                    req.haltedSurgery = true;
                    stoppedNow = true;
                    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
                }
            }
            if (stoppedNow && SimState.ui && SimState.ui.activeTab === "or" && !SimState.ui.activeOverlay && typeof ShowOrSetupTab === "function") {
                ShowOrSetupTab();
            } else {
                NotifyOrTabBadge(req.attempt >= 3);
            }
        }
        return;
    }

    if (req && req.status === "resolved") {
        if ((SimState.case.timeInSec - req.resolvedAtSec) >= 5) {
            SimState.case.surgeonReq = null;
            ClearOrTabBadge();
            if (typeof UpdateSurgeonReqUi === "function") UpdateSurgeonReqUi();
        }
        return;
    }

    if (SimState.case.surgeonModeStr === "stopped") return;
    var reqCooldown = Math.max(25, Math.min(55, Math.round(surgDur * 0.07)));
    var incGrace = Math.max(15, Math.min(30, Math.round(surgDur * 0.04)));
    var incLateGrace = incGrace + 10;
    var closeGrace = Math.max(15, Math.min(35, Math.round(closingDur * 0.22)));
    var sinceLast = SimState.case.timeInSec - (ctx.lastReqEndSec || 0);
    if (ctx.lastReqEndSec > 0 && sinceLast < reqCooldown) return;
    if (isActiveSurg && (ctx.incisionSec || 0) < incGrace) return;

    var cand = null;
    var heparinDelay = Math.max(60, Math.round(surgDur * 0.25));

    if (SimState.case.surgeonModeStr === "readyToMakeIncision" && tpl.needsAbx && !abxAllergy && !drugActive("Cefazolin", 0.02) && !ctx.askedAbx) {
        ctx.askedAbx = true;
        cand = {
            type: "needAntibiotic",
            label: "Antibiotic",
            msg1: "Cefazolin before incision, please.",
            msg2: "Still waiting on Cefazolin.",
            msg3: "Confirm Cefazolin before opening."
        };
    } else if ((SimState.case.surgeonModeStr === "prepping" || SimState.case.surgeonModeStr === "readyToMakeIncision") && tpl.position !== "supine" && SimState.ui.positionStr !== tpl.position && !ctx.askedPos) {
        var posLbl = CareerPositionLabel(tpl.position);
        ctx.askedPos = true;
        cand = {
            type: "needPosition",
            label: "Positioning",
            msg1: "Table to " + posLbl + " when ready.",
            msg2: "Still need " + posLbl + " position.",
            msg3: "Need " + posLbl + " for exposure."
        };
    } else if (isOperating && tpl.needsHeparin && (ctx.activeSurgSec || 0) >= heparinDelay && !drugActive("Heparin", 0.10) && !ctx.askedHeparin) {
        ctx.askedHeparin = true;
        cand = {
            type: "needHeparin",
            label: "Heparin",
            msg1: "Ready to expose clamp; give Heparin.",
            msg2: "Please give Heparin before clamp.",
            msg3: "Holding clamp until Heparin given."
        };
    } else if (isClosing && (ctx.closingSec || 0) >= closeGrace && tpl.needsHeparin && CareerDrugCe("Heparin") >= 0.25 && !drugActive("Protamine", 0.04) && !ctx.askedProtamine) {
        ctx.askedProtamine = true;
        cand = {
            type: "needProtamine",
            label: "Protamine",
            msg1: "Field is oozing; consider Protamine.",
            msg2: "Still oozing; titrate Protamine.",
            msg3: "Need Protamine for hemostasis."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incGrace && !nx.convertedToGa && (nx.highSpinalActive || (neuraxialSoloActive && ctx.gaConversionTriggered && !blockAdequate))) {
        cand = {
            type: "needConvertGa",
            label: "Convert to GA",
            msg1: nx.highSpinalActive ? "Apnea/high block; secure airway + GA." : "Block inadequate/wearing off; convert to GA.",
            msg2: "Patient uncomfortable; induce GA + airway.",
            msg3: "Convert to GA with LMA/ETT now."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incGrace && neuraxialSoloActive && blockAdequate && SimState.drugs.doa < 0.14 && hrNow > baseHr + 12 && !ctx.askedSedation) {
        ctx.askedSedation = true;
        cand = {
            type: "needSedation",
            label: "Sedation",
            msg1: "Patient is anxious; a touch of Propofol/Midazolam?",
            msg2: "Patient still tense under drape; light sedation.",
            msg3: "Give light sedation for patient comfort."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incGrace && !neuraxialSoloActive && SimState.drugs.doa < 0.58 && SimState.gas.mac < 0.62) {
        cand = {
            type: "needHypnotic",
            label: "Depth",
            msg1: "Patient seems light; deepen please.",
            msg2: "Still light on stimulation.",
            msg3: "Too light to operate safely."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incLateGrace && !neuraxialSoloActive && tpl.needsRelaxation && SimState.drugs.nmb < 0.28) {
        cand = {
            type: "needNmb",
            label: "Relaxation",
            msg1: "Field is tight; more Rocuronium?",
            msg2: "Still tight; please redose NMB.",
            msg3: "Cannot retract; need relaxation."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incGrace && !blockAdequate && opiCe < 0.35 && CareerDrugCe("Epinephrine") < 0.15 && tempNow < 38.5 && (!hasMeasuredBp || measuredMap >= baseMap - 5) && (hrNow > baseHr + 18 || (hasMeasuredBp && measuredMap > baseMap + 18))) {
        cand = {
            type: "needOpioid",
            label: "Analgesia",
            msg1: "Strong stimulus response; more opioid?",
            msg2: "HR/BP still up; add analgesia.",
            msg3: "Inadequate analgesia; treat now."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incLateGrace && !hasMeasuredBp && trueMap < minMapFloor - 4 && !ctx.askedCheckBp) {
        ctx.askedCheckBp = true;
        cand = {
            type: "needCheckBp",
            label: "Check BP",
            msg1: "How is BP? Keep MAP >= " + minMapFloor + ".",
            msg2: "No cuff reading yet; check BP.",
            msg3: "Cycle cuff or place art line."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incLateGrace && hasMeasuredBp && measuredMap < minMapFloor - 4) {
        cand = tpl.bpTarget === "high"
            ? {
                type: "needBpControl",
                dir: "high",
                label: "BP Target",
                msg1: "MAP " + measuredMap + "; keep >= " + minMapFloor + " " + bpCtxNote + ".",
                msg2: "MAP still " + measuredMap + "; target >= " + minMapFloor + ".",
                msg3: "MAP too low (" + measuredMap + "); raise >= " + minMapFloor + "."
            }
            : {
                type: "needFluidOrBlood",
                label: "Hypotension",
                msg1: "MAP is " + measuredMap + "; keep >= " + minMapFloor + ".",
                msg2: "Still low (MAP " + measuredMap + "); volume or pressor.",
                msg3: "Sustained hypotension (MAP " + measuredMap + ")."
            };
    } else if (isOperating && (ctx.incisionSec || 0) >= incLateGrace && hasMeasuredBp && tpl.bpTarget === "tight" && measuredMap > Math.round(baseMap * 1.24)) {
        cand = {
            type: "needBpControl",
            dir: "low",
            label: "BP Target",
            msg1: "MAP " + measuredMap + "; keep <= " + maxMapCap + " for hemostasis.",
            msg2: "Field oozing at MAP " + measuredMap + "; lower gently.",
            msg3: "MAP too high (" + measuredMap + "); target <= " + maxMapCap + "."
        };
    } else if (isOperating && (ctx.incisionSec || 0) >= incGrace && SimState.resp.monPip >= 34 && SimState.vent.breathModeStr !== "spontaneous") {
        cand = {
            type: "needPipRelief",
            label: "Airway Pressure",
            msg1: "PIP is " + Math.round(SimState.resp.monPip) + " cmH2O; please check.",
            msg2: "PIP still high (" + Math.round(SimState.resp.monPip) + " cmH2O).",
            msg3: "High peak pressure; correct now."
        };
    } else if (isOperating && tpl.needsAbx && !abxAllergy && !ctx.askedAbxRedose && (ctx.activeSurgSec || 0) >= Math.max(240, Math.round(surgDur * 0.65))) {
        ctx.askedAbxRedose = true;
        cand = {
            type: "needAbxRedose",
            label: "Abx Redose",
            msg1: "Case running long; redose Cefazolin?",
            msg2: "Please confirm antibiotic redose.",
            msg3: "Antibiotic redose overdue."
        };
    } else if (isOperating && !ctx.askedVolumeCheck && Number(SimState.fluids.totalEbl || 0) >= Math.round(500 * Math.max(0.15, (ctx.lbm || 70) / 70)) && Number(SimState.fluids.totalPrbc || 0) === 0 && Number(SimState.fluids.totalAlb || 0) === 0) {
        ctx.askedVolumeCheck = true;
        cand = {
            type: "needVolumeCheck",
            label: "Blood / Volume",
            msg1: "Bleeding up to " + Math.round(SimState.fluids.totalEbl || 0) + " mL; blood/colloid ready?",
            msg2: "Consider colloid or PRBC for ongoing loss.",
            msg3: "Significant EBL without blood/colloid resuscitation."
        };
    } else if (isClosing && (ctx.closingSec || 0) >= Math.min(closingDur - 20, closeGrace + 5) && (SimState.drugs.doa > 0.78 || SimState.drugs.nmb > 0.45) && !ctx.askedWake) {
        ctx.askedWake = true;
        cand = {
            type: "readyToWake",
            label: "Emergence",
            msg1: "Closing soon; start lightening up.",
            msg2: "Near skin closure; still deep.",
            msg3: "Dressings soon; plan reversal."
        };
    }

    if (cand) {
        cand.status = "active";
        cand.attempt = 1;
        cand.elapsedSec = 0;
        cand.message = cand.msg1;
        cand.startedAtSec = SimState.case.timeInSec;
        cand.temperament = ctx.surgeonTemperament;
        SimState.case.surgeonReq = cand;
        SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  Surgeon (1/3): " + cand.message + "\n";
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("surgeon", "Surgeon (1/3): " + cand.label, cand.message, false);
        }
        NotifyOrTabBadge(false);
    }
}


// 6. CAREER CASE GENERATOR + RUNTIME DIRECTOR


/**
 * Builds a procedural patient scenario driven by a structured surgical template, seed, and difficulty.
 * @param {object} [opts] Optional launcher overrides { seed, difficulty, specialty }.
 * @return {object} Career case definition compatible with RegisterCase.
 */
function GenerateCareerCase(opts) {
    var prefs = LoadCareerPrefs();
    var launch = opts || {};
    var seed = (typeof launch.seed === "string" && launch.seed.trim().length > 0)
        ? launch.seed.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)
        : GenerateSeedCode();
    if (!seed) seed = GenerateSeedCode();
    var difficulty = (launch.difficulty && CAREER_DIFFICULTIES[launch.difficulty])
        ? launch.difficulty
        : (prefs.difficulty && CAREER_DIFFICULTIES[prefs.difficulty] ? prefs.difficulty : "attending");
    var specialty = (typeof launch.specialty === "string" && CAREER_SPECIALTY_LABELS[launch.specialty])
        ? launch.specialty
        : (prefs.specialty && CAREER_SPECIALTY_LABELS[prefs.specialty] ? prefs.specialty : "any");

    ActiveCareerRng = CreateSeededRng(seed + "|" + difficulty + "|" + specialty);
    var diff = CAREER_DIFFICULTIES[difficulty];

    var templatePool = CAREER_SURGICAL_TEMPLATES.filter(function (t) {
        return specialty === "any" || t.specialty === specialty;
    });
    if (!templatePool.length) templatePool = CAREER_SURGICAL_TEMPLATES;
    var template = randPick(templatePool);

    var imageSet = randPick(template.demos);
    var demo = CAREER_DEMOGRAPHICS[imageSet];
    var ageStr = demo.age();
    var lbm = randInt(demo.lbm[0], demo.lbm[1]);
    var surgery = template.name;
    var prepDuration = template.prepRange ? randInt(template.prepRange[0], template.prepRange[1]) : 35;
    var surgDuration = randInt(template.durRange[0], template.durRange[1]);
    var closingDuration = template.closingRange ? randInt(template.closingRange[0], template.closingRange[1]) : 100;
    var isPregnant = Boolean(template.isPregnant);

    var surgeonTemperament = randPick(["calm", "standard", "standard", "demanding"]);

    var baseHr = randInt(demo.hr[0], demo.hr[1]);
    var baseAbpS = randInt(demo.sbp[0], demo.sbp[1]);
    var baseAbpD = randInt(demo.dbp[0], demo.dbp[1]);
    var baseAbpM = Math.round((baseAbpS + 2 * baseAbpD) / 3);
    var spontRr = randInt(demo.rr[0], demo.rr[1]);
    var spontTv = (demo.cat === "neonatal" || demo.cat === "pediatric")
        ? Math.round(lbm * (6.8 + randFloat() * 0.8))
        : randInt(demo.tv[0], demo.tv[1]);
    var baseSat = (imageSet === 6 || imageSet === 7) ? randInt(96, 98) : 98;
    var baseHct = randInt(36, 44);
    var basePot = +(4.0 + randFloat() * 0.6).toFixed(1);
    var baseGlucose = randInt(88, 122);

    var allergens = randChance(0.25) ? [randPick(["Cefazolin", "Rocuronium", "Succinylcholine"])] : [];
    var allergyDocumented = allergens.length > 0 && !randChance(diff.hiddenAllergyProb);

    var mhSusceptible = randChance(difficulty === "boards" ? 0.10 : 0.06);
    var requireTiva = mhSusceptible || (template.specialty === "neuro" && randChance(0.45));
    var technique = "general";
    if (requireTiva) {
        technique = "tiva";
    } else if (Array.isArray(template.neuraxialOptions) && template.neuraxialOptions.length && demo.cat !== "neonatal" && demo.cat !== "pediatric" && randChance(0.38)) {
        technique = randPick(template.neuraxialOptions);
    }
    var gaConvProb = (difficulty === "boards") ? 0.30 : ((difficulty === "trainee") ? 0.10 : 0.20);
    var gaConversionRequired = (technique === "spinal" || technique === "epidural") && randChance(gaConvProb);
    var fullStomach = Boolean(template.fullStomach) || isPregnant || randChance(0.10);
    var difficultAirway = randChance(difficulty === "boards" ? 0.18 : 0.12);
    var vapEmptyArmed = randChance(0.08);
    var succHyperkSusceptible = (demo.cat === "neonatal" || demo.cat === "pediatric") && randChance(0.10);

    var ctx = {
        seed: seed,
        difficulty: difficulty,
        difficultyLabel: diff.label,
        specialty: template.specialty,
        template: template,
        technique: technique,
        requireTiva: requireTiva,
        gaConversionRequired: gaConversionRequired,
        gaConversionTriggered: false,
        surgeonTemperament: surgeonTemperament,
        imageSet: imageSet,
        demo: demo,
        ageStr: ageStr,
        lbm: lbm,
        surgery: surgery,
        prepDuration: prepDuration,
        surgDuration: surgDuration,
        closingDuration: closingDuration,
        isPregnant: isPregnant,
        baseHr: baseHr,
        baseMap: baseAbpM,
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
        savedStats: null,
        askedAbx: false,
        askedPos: false,
        askedHeparin: false,
        askedProtamine: false,
        askedWake: false,
        askedCheckBp: false,
        askedSedation: false,
        askedAbxRedose: false,
        askedVolumeCheck: false,
        hiddenClueIds: {},
        mapLowSec: 0,
        minMapSeen: baseAbpM,
        spo2LowSec: 0,
        minSpo2Seen: baseSat,
        tempLowSec: 0,
        minTempSeen: 36.8,
        maxPipSeen: template.pipBase || 22,
        handoffNotes: [],
        incisionSec: 0,
        activeSurgSec: 0,
        closingSec: 0,
        lastReqEndSec: 0
    };

    if (allergens.length) {
        ctx.traitsSummary.push((allergyDocumented ? "Charted Allergy (" : "Occult Allergy (") + allergens[0] + ")");
    }
    if (mhSusceptible) ctx.traitsSummary.push("MH Susceptible");
    if (requireTiva) ctx.traitsSummary.push("TIVA Required (No Volatiles)");
    if (technique === "spinal" || technique === "epidural" || technique === "combined") {
        ctx.traitsSummary.push("Recommended: " + technique.charAt(0).toUpperCase() + technique.slice(1));
    }
    if (fullStomach) ctx.traitsSummary.push("Full Stomach / Aspiration Risk");
    if (difficultAirway) ctx.traitsSummary.push("Difficult Airway");

    ctx.scheduled = PickEligibleComplications(ctx);

    var clues = [];
    clues.push("Procedure Notes: " + template.note);
    if (requireTiva) {
        clues.push("Anesthetic Plan: REQUIRED TIVA (avoid volatile agents due to " + (mhSusceptible ? "MH susceptibility" : "neuromonitoring/surgical requirement") + ").");
    } else if (technique === "spinal") {
        clues.push("Anesthetic Plan: Spinal block recommended (OR + Setup -> Regional). TIVA or GA remain doctor's choice if needed.");
    } else if (technique === "epidural") {
        clues.push("Anesthetic Plan: Epidural catheter recommended (OR + Setup -> Regional; run Epidural Test Dose first).");
    } else if (technique === "combined") {
        clues.push("Anesthetic Plan: General + optional Thoracic/Lumbar Epidural for analgesia.");
    } else {
        clues.push("Anesthetic Plan: General anesthesia (volatile or TIVA are both acceptable).");
    }
    if (template.monitors && template.monitors.length) {
        clues.push("Setup / Monitoring: " + template.monitors.join(" | "));
    }
    if (fullStomach) clues.push("NPO status uncertain / full stomach RSI precautions indicated.");
    if (difficultAirway && !randChance(diff.clueHideProb)) {
        clues.push("Airway Exam: Mallampati III-IV, thyromental distance < 3 fingerbreadths.");
    } else {
        clues.push("Airway Exam: Mallampati I-II, normal neck mobility.");
    }
    if (mhSusceptible && !randChance(diff.clueHideProb)) {
        clues.push("Family History: Cousin experienced severe unexplained hyperthermia under anesthesia.");
    }
    for (var ci = 0; ci < ctx.scheduled.length; ci++) {
        var scDef = ctx.scheduled[ci].def;
        if (scDef.clue) {
            if (!randChance(diff.clueHideProb)) {
                clues.push("Note: " + scDef.clue);
            } else {
                ctx.hiddenClueIds[scDef.id] = true;
            }
        }
    }

    var allergyLine = allergyDocumented
        ? ("Reported Allergies: " + allergens.join(", ") + " (SEVERE REACTION)\n")
        : "Reported Allergies: NKDA (no known drug allergies documented)\n";

    var preopText =
        "CAREER MODE - " + diff.label.toUpperCase() + " (Seed: " + seed + ")\n" +
        "Patient: " + ageStr + " " + demo.label + " (" + demo.sex + "), Lean Body Mass: " + lbm + " kg\n" +
        "Procedure: " + surgery + " [" + (CAREER_SPECIALTY_LABELS[template.specialty] || template.specialty) + "]\n" +
        allergyLine +
        "Baseline Vitals: HR " + baseHr + " bpm, BP " + baseAbpS + "/" + baseAbpD + " mmHg, SpO2 " + baseSat + "%, Temp 36.8 C\n" +
        "Baseline Labs: Hct " + baseHct + "%, K+ " + basePot.toFixed(1) + ", Glucose " + baseGlucose + " mg/dL\n" +
        "Estimated Operative Time: ~" + Math.max(5, Math.round((prepDuration + surgDuration + closingDuration) / 60)) + " min\n\n" +
        "Clinical Notes:\n- " + clues.join("\n- ");

    var indStartedAt = -1;
    var maintStartedAt = -1;
    var closingStartedAt = -1;
    var surgDoneAt = -1;

    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        SimState.case.seed = seed;
        SimState.case.difficulty = difficulty;
        SimState.case.templateId = template.id;
        SimState.case.specialty = template.specialty;
        SimState.case.surgeonTemperament = surgeonTemperament;
        SimState.case.surgeonReq = null;
        SimState.case.surgeonHistory = [];
    }

    ActiveCareerRng = Math.random;

    function activateComplication(def, iatrogenic) {
        if (ctx.activeById[def.id]) return;
        var inst = {
            ctx: ctx,
            def: def,
            iatrogenic: Boolean(iatrogenic),
            status: "active",
            startTimeSec: SimState.case.timeInSec,
            startTimeStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (SimState.case.timeInSec + "s"),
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
            SimState.case.currentState.whatNextMsg = inst.hint;
            if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
        }
        SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  [EVENT] Clinical change detected.\n";
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("complication", "Complication onset: " + def.name, "", true);
        }
    }

    function resolveComplication(inst) {
        if (inst.status === "resolved") return;
        inst.status = "resolved";
        inst.resolvedTimeStr = (typeof MakeTimeStr === "function") ? MakeTimeStr() : (SimState.case.timeInSec + "s");
        if (inst.def && inst.def.onResolve) inst.def.onResolve(inst);
        if (inst.onResolve && (!inst.def || inst.onResolve !== inst.def.onResolve)) {
            inst.onResolve(inst);
        }
        SimState.case.score += 150;
        SimState.ui.caseLogStr2 += inst.resolvedTimeStr + "  Clinical event stabilized (+150 points).\n";
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("complication", "Complication resolved: " + (inst.def ? inst.def.name : inst.id), "+150 pts", true);
        }

        if (inst.hint && SimState.case.currentState.whatNextMsg === inst.hint) {
            var nextHint = "";
            for (var i = 0; i < ctx.incidents.length; i++) {
                if (ctx.incidents[i].status === "active" && ctx.incidents[i].hint) {
                    nextHint = ctx.incidents[i].hint;
                    break;
                }
            }
            if (nextHint) {
                SimState.case.currentState.whatNextMsg = nextHint;
            } else if (SimState.case.surgeonModeStr === "done") {
                SimState.case.currentState.whatNextMsg = "Surgery is complete. Ensure patient is warm, reversed (TOF 4/4), breathing spontaneously, awake, and extubate when safe.";
            } else {
                SimState.case.currentState.whatNextMsg = "Stabilized: " + inst.def.name + ". Continue monitoring and anesthetic management.";
            }
        }
        if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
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
            "C99_stage2_extub", "C101_last_toxicity", "C106_transfusion_rxn"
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
                if (!vapEmptyArmed || maintStartedAt === -1 || (SimState.case.timeInSec - maintStartedAt) < 40) continue;
            }
            if (def.id === "C84_peds_succ_hyperk" && !succHyperkSusceptible) {
                continue;
            }

            if (def.trigger && def.trigger(ctx)) {
                if (def.id === "C20_wooden_chest") {
                    var bolusKey = "wc_" + Math.floor(SimState.case.timeInSec / 5);
                    if (ctx.checkedBolusKeys[bolusKey]) continue;
                    ctx.checkedBolusKeys[bolusKey] = true;
                    if (Math.random() >= 0.04) continue;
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
        seed: seed,
        difficulty: difficulty,
        templateId: template.id,
        specialty: template.specialty,
        imageSet: imageSet,
        patientCategory: demo.cat,
        leanBodyMass: lbm,
        depthCords: demo.cords,
        depthCarina: demo.carina,
        depthTubeInitial: demo.initDepth,
        volAnDsp: demo.dsp,
        coMin: Math.max(0.6, +(0.025 * lbm).toFixed(2)),
        durationPrep: prepDuration,
        durationSurgery: surgDuration,
        durationClosing: closingDuration,
        initialSat: baseSat,
        possiblePoints: 1000,
        allergies: allergens,
        autoAnaphylaxis: false,
        mhSusceptible: mhSusceptible,
        technique: technique,
        requireTiva: requireTiva,
        fullStomach: fullStomach,
        vo2Factor: demo.vo2Factor,
        macFactor: demo.macFactor,
        airwayReactivity: +(demo.react * (template.reactMult || 1.0)).toFixed(2),
        preopMsg: preopText,
        learningObj: "Career Mode: Assess the patient preoperatively, choose an appropriate technique (GA, TIVA, or neuraxial), respond to surgeon requests and crises, and safely emerge.",
        initialWhatNext: requireTiva
            ? "TIVA required (avoid volatile agents). Monitor, preoxygenate, induce with IV agents, and tell the Surgeon to Prep."
            : ((technique === "spinal" || technique === "epidural")
                ? "Neuraxial recommended (OR + Setup -> Regional). For epidural, run Epidural Test Dose first. You may also convert to GA if needed."
                : "Review Preop, monitor the patient, preoxygenate, induce anesthesia (volatile or TIVA), secure an appropriate airway, and tell the Surgeon to Prep."),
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
            rateEbl: template.eblRate || 0,
            laryTubeSuccess: difficultAirway ? -1 : 1,
            lmaSuccessFlag: !difficultAirway || randChance(0.6),
            contPip: template.pipBase || 22,
            sat20: baseSat, sat40: 99, sat100: 100
        },
        events: [],
        /**
         * Resets mutable career runtime and surgeon-request state when retrying the same case.
         */
        resetForRetry: function () {
            indStartedAt = -1;
            maintStartedAt = -1;
            closingStartedAt = -1;
            surgDoneAt = -1;
            ctx.incidents = [];
            ctx.activeById = {};
            ctx.checkedBolusKeys = {};
            ctx.inductionDone = false;
            ctx.hadAdvancedAirway = false;
            ctx.arrestSec = 0;
            ctx.hypoxiaSec = 0;
            ctx.shockSec = 0;
            ctx.stableRecoverySec = 0;
            ctx.failReason = "";
            ctx.outcomeRecorded = false;
            ctx.savedStats = null;
            ctx.askedAbx = false;
            ctx.askedPos = false;
            ctx.askedHeparin = false;
            ctx.askedProtamine = false;
            ctx.askedCheckBp = false;
            ctx.askedWake = false;
            ctx.askedSedation = false;
            ctx.askedAbxRedose = false;
            ctx.askedVolumeCheck = false;
            ctx.mapLowSec = 0;
            ctx.minMapSeen = baseAbpM;
            ctx.spo2LowSec = 0;
            ctx.minSpo2Seen = baseSat;
            ctx.tempLowSec = 0;
            ctx.minTempSeen = 36.8;
            ctx.maxPipSeen = template.pipBase || 22;
            ctx.handoffNotes = [];
            ctx.gaConversionTriggered = false;
            ctx.incisionSec = 0;
            ctx.activeSurgSec = 0;
            ctx.closingSec = 0;
            ctx.lastReqEndSec = 0;
            if (Array.isArray(ctx.scheduled)) {
                for (var si = 0; si < ctx.scheduled.length; si++) {
                    ctx.scheduled[si].fired = false;
                    ctx.scheduled[si].skipped = false;
                }
            }
            if (typeof SimState !== "undefined" && SimState && SimState.case) {
                SimState.case.surgeonReq = null;
                SimState.case.surgeonHistory = [];
                SimState.case.surgeonTemperament = ctx.surgeonTemperament;
            }
            ClearOrTabBadge();
        },
        onTick: function (dt) {
            if (ctx.outcomeRecorded || SimState.case.currentState.finalState === 1 || SimState.case.currentState.finalState === -1) return;
            dt = (typeof dt === "number" && isFinite(dt)) ? dt : 1;

            var nxTick = (SimState && SimState.neuraxial) ? SimState.neuraxial : {};
            if (ctx.requireTiva && !nxTick.tivaViolationPenalized) {
                var volAlvTotal = (SimState.gas.alvDes || 0) + (SimState.gas.alvIso || 0) + (SimState.gas.alvSev || 0) + (SimState.gas.alvEnf || 0) + (SimState.gas.alvHal || 0);
                if (volAlvTotal > 0.15) {
                    nxTick.tivaViolationWarned = true;
                    nxTick.tivaViolationPenalized = true;
                    SimState.case.score = Math.max(0, SimState.case.score - 150);
                    SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  [ALERT] Volatile agent delivered on a TIVA-required case (-150 pts).\n";
                    if (typeof PushTimelineEvent === "function") {
                        PushTimelineEvent("event", "Volatile agent used on TIVA-required case", "-150 pts", true);
                    }
                    SimState.case.currentState.whatNextMsg = "Turn off volatile agent immediately and maintain with TIVA.";
                    if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
                }
            }

            if (ctx.gaConversionRequired && !ctx.gaConversionTriggered && nxTick.placed && !nxTick.convertedToGa && maintStartedAt !== -1 && (SimState.case.timeInSec - maintStartedAt) >= Math.max(60, Math.round(ctx.surgDuration * 0.30)) && SimState.case.surgeonModeStr === "operating") {
                ctx.gaConversionTriggered = true;
                nxTick.gaConversionRequired = true;
                nxTick.gaConversionReason = "Patchy/receding neuraxial block";
                nxTick.patchy = true;
                nxTick.blockDensity = Math.min(nxTick.blockDensity || 0, 0.35);
                nxTick.targetBlockLevel = Math.min(nxTick.targetBlockLevel || 0, 6);
                SimState.ui.caseLogStr2 += (typeof MakeTimeStr === "function" ? MakeTimeStr() : "") + "  Patient reports breakthrough discomfort; block becoming patchy.\n";
                if (typeof PushTimelineEvent === "function") {
                    PushTimelineEvent("event", "Neuraxial block inadequate/receding", "Consider GA conversion", true);
                }
            }

            if (!ctx.inductionDone && SimState.monitor.connectedFlag && (SimState.drugs.doa >= 0.7 || (nxTick.placed && (nxTick.blockLevel || 0) >= 8 && (nxTick.blockDensity || 0) >= 0.45))) {
                ctx.inductionDone = true;
                SimState.case.score += 100;
            }
            if (indStartedAt === -1 && (SimState.drugs.doa >= 0.50 || SimState.airway.triedLaryTubeFlag || SimState.airway.triedLmaFlag || SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || (nxTick.placed && (nxTick.blockLevel || 0) >= 6))) {
                indStartedAt = SimState.case.timeInSec;
            }
            if (SimState.case.surgeonModeStr === "operating" && maintStartedAt === -1) {
                maintStartedAt = SimState.case.timeInSec;
            }
            if (SimState.case.surgeonModeStr === "closing" && closingStartedAt === -1) {
                closingStartedAt = SimState.case.timeInSec;
            }
            if (SimState.case.surgeonModeStr === "done" && surgDoneAt === -1) {
                surgDoneAt = SimState.case.timeInSec;
                var hasActiveInc = ctx.incidents.some(function (inc) { return inc.status === "active"; });
                if (!hasActiveInc) {
                    SimState.case.currentState.whatNextMsg = "Surgery is complete. Extubate when ready, or click 'End Case + Debrief' in OR + Setup to finish handoff immediately.";
                    if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
                }
            }

            if (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "crico") {
                ctx.hadAdvancedAirway = true;
            }

            var hasActiveCrisis = ctx.incidents.some(function (inc) { return inc.status === "active"; });

            for (var s = 0; s < ctx.scheduled.length; s++) {
                var item = ctx.scheduled[s];
                if (item.fired || item.skipped) continue;

                var ready = false;
                if (item.phase === "induction") {
                    if (SimState.case.surgeonModeStr === "operating" || SimState.case.surgeonModeStr === "closing" || SimState.case.surgeonModeStr === "done") {
                        item.skipped = true;
                        continue;
                    }
                    if (indStartedAt !== -1 && (SimState.case.timeInSec - indStartedAt) >= (item.delaySec || 0)) {
                        ready = (!item.def.trigger || item.def.trigger(ctx));
                    }
                } else if (item.phase === "maintenance") {
                    if (SimState.case.surgeonModeStr === "closing" || SimState.case.surgeonModeStr === "done") {
                        item.skipped = true;
                        continue;
                    }
                    if (maintStartedAt !== -1 && !hasActiveCrisis) {
                        var maintElapsed = SimState.case.timeInSec - maintStartedAt;
                        var skipMargin = Math.max(45, Math.round(ctx.surgDuration * 0.14));
                        if (maintElapsed > (ctx.surgDuration - skipMargin)) {
                            item.skipped = true;
                            continue;
                        }
                        if (maintElapsed >= (item.delaySec || Math.max(30, Math.round(ctx.surgDuration * 0.08)))) {
                            ready = (!item.def.trigger || item.def.trigger(ctx));
                        }
                    }
                } else if (item.phase === "emergence") {
                    if (!hasActiveCrisis) {
                        var closingElapsed = (closingStartedAt !== -1) ? (SimState.case.timeInSec - closingStartedAt) : 0;
                        var emFallback = Math.max(15, Math.round((ctx.closingDuration || 100) * 0.25));
                        if ((SimState.case.surgeonModeStr === "closing" && closingElapsed >= (item.delaySec || emFallback)) || SimState.case.surgeonModeStr === "done") {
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
            var isArrest = Boolean((hemo && (hemo.peaActive || hemo.pulselessVtach || hemo.dead)) || SimState.case.currentState.rhythm === "Asystole1" || SimState.case.currentState.rhythm === "Vfib2" || SimState.hemo.hr < 11);
            ctx.arrestSec = isArrest ? (ctx.arrestSec + dt) : 0;
            ctx.hypoxiaSec = (SimState.gas.spo2 < 65) ? (ctx.hypoxiaSec + dt) : Math.max(0, ctx.hypoxiaSec - dt);
            ctx.shockSec = (!isArrest && SimState.hemo.abpM < 35) ? (ctx.shockSec + dt) : Math.max(0, ctx.shockSec - dt);

            StepSurgeonRequests(ctx, dt, isArrest);

            var mapNow = Number.isFinite(SimState.hemo.abpM) ? SimState.hemo.abpM : 75;
            var spo2NowTick = Number.isFinite(SimState.gas.spo2) ? SimState.gas.spo2 : 98;
            var tempNowTick = Number.isFinite(SimState.hemo.temperature) ? SimState.hemo.temperature : 36.8;
            var pipNowTick = Number.isFinite(SimState.resp.monPip) ? SimState.resp.monPip : 0;
            var mapFloorTick = (demo.cat === "neonatal") ? 38 : ((demo.cat === "pediatric") ? 46 : 60);
            ctx.minMapSeen = Math.min(ctx.minMapSeen, mapNow);
            if (mapNow < mapFloorTick) ctx.mapLowSec += dt;
            ctx.minSpo2Seen = Math.min(ctx.minSpo2Seen, spo2NowTick);
            if (spo2NowTick < 90) ctx.spo2LowSec += dt;
            ctx.minTempSeen = Math.min(ctx.minTempSeen, tempNowTick);
            if (tempNowTick < 35.8) ctx.tempLowSec += dt;
            ctx.maxPipSeen = Math.max(ctx.maxPipSeen, pipNowTick);

            if (hemo && hemo.dead && SimState.case.currentState.finalState === 0) {
                ctx.failReason = hemo.deathReason || "Irreversible hypoxic-ischemic cardiac arrest";
                SimState.case.currentState.finalState = -1;
                SimState.case.gradeStr = "Fail";
                ctx.outcomeRecorded = true;
                ctx.savedStats = RecordCareerOutcome(false, ctx.incidents, ctx.specialty, ctx.seed);
                return;
            }

            var allResolved = (activeCount === 0);
            var extubated = (SimState.airway.airwayStr === "none" || SimState.airway.airwayStr === "mask");
            var minHr = (demo.cat === "neonatal") ? 85 : ((demo.cat === "pediatric") ? 65 : 45);
            var minMap = (demo.cat === "neonatal") ? 40 : ((demo.cat === "pediatric") ? 48 : 55);
            var pureNeuraxialDone = !nxTick.convertedToGa && !ctx.hadAdvancedAirway && ((ctx.technique === "spinal" || ctx.technique === "epidural") || (nxTick.placed && (nxTick.blockLevel || 0) >= 6));
            var doaPass = pureNeuraxialDone ? (SimState.drugs.doa < 0.45) : (SimState.drugs.doa < 0.35);
            var stableAwake = (SimState.case.surgeonModeStr === "done") && allResolved && extubated &&
                doaPass && SimState.drugs.nmb < 0.22 && SimState.gas.spo2 >= 92 && SimState.hemo.abpM >= minMap && SimState.hemo.hr >= minHr && SimState.resp.alvRr >= 6;

            ctx.stableRecoverySec = stableAwake ? (ctx.stableRecoverySec + dt) : 0;
            if (ctx.stableRecoverySec >= 5) {
                SimState.case.score = Math.min(1000, SimState.case.score + 400);
                var reqPoints = (SimState.case.currentCase && SimState.case.currentCase.possiblePoints) ? (SimState.case.currentCase.possiblePoints * 0.7) : 700;
                var careerPassed = (SimState.case.score >= reqPoints);
                SimState.case.currentState.finalState = 1;
                SimState.case.gradeStr = careerPassed ? "Pass" : "Fail";
                ctx.outcomeRecorded = true;
                ctx.savedStats = RecordCareerOutcome(careerPassed, ctx.incidents, ctx.specialty, ctx.seed);
            }
        },
        debrief: function (isPreview) {
            return BuildCareerDebrief(ctx, isPreview);
        }
    };
}

/**
 * Logs active Career Mode case state and preview debrief to the console.
 * Includes engine-triggered complications alongside scheduled incidents.
 */
function CareerDebug() {
    if (!SimState.case.currentCase || !SimState.case.currentCase.ctx) {
        console.warn("No active Career Mode case loaded.");
        return;
    }
    var ctx = SimState.case.currentCase.ctx;
    var engineComps = (typeof SimState !== "undefined" && SimState && SimState.case && Array.isArray(SimState.case.triggeredComplications))
        ? SimState.case.triggeredComplications.slice()
        : [];
    console.log("=== CAREER CASE STATE ===", {
        seed: ctx.seed,
        difficulty: ctx.difficulty,
        specialty: ctx.specialty,
        template: ctx.template ? ctx.template.id : null,
        surgeonTemperament: ctx.surgeonTemperament,
        surgeonReq: SimState && SimState.case ? SimState.case.surgeonReq : null,
        timeSec: typeof SimState.case.timeInSec !== "undefined" ? SimState.case.timeInSec : null,
        finalState: SimState.case.currentState.finalState,
        surgeon: typeof SimState.case.surgeonModeStr !== "undefined" ? SimState.case.surgeonModeStr : null,
        airway: typeof SimState.airway.airwayStr !== "undefined" ? SimState.airway.airwayStr : null,
        doa: typeof SimState.drugs.doa !== "undefined" ? +SimState.drugs.doa.toFixed(2) : null,
        nmb: typeof SimState.drugs.nmb !== "undefined" ? +SimState.drugs.nmb.toFixed(2) : null,
        allergies: ctx.allergies,
        mhSusceptible: ctx.mhSusceptible,
        technique: ctx.technique,
        requireTiva: ctx.requireTiva,
        gaConversionRequired: ctx.gaConversionRequired,
        neuraxial: (SimState && SimState.neuraxial) ? SimState.neuraxial : null,
        fullStomach: ctx.fullStomach,
        difficultAirway: ctx.difficultAirway,
        triggeredComplications: engineComps,
        whatNextMsg: SimState.case.currentState.whatNextMsg
    });
    console.log(BuildCareerDebrief(ctx, true));
}

/**
 * Finalizes an active Career Mode case immediately on user request after closure, evaluating handoff state into the debrief.
 * @return {boolean} True when the case was finalized and debrief triggered.
 */
function CompleteCareerCaseNow() {
    if (!SimState || !SimState.case || !SimState.case.currentCase) return false;
    var cc = SimState.case.currentCase;
    var ctx = cc.ctx;
    if (!ctx) {
        if (typeof ShowDebriefOverlay === "function") ShowDebriefOverlay();
        return true;
    }
    if (SimState.case.currentState && SimState.case.currentState.finalState !== 0) {
        if (typeof ShowDebriefOverlay === "function") ShowDebriefOverlay();
        return true;
    }
    var notes = [];
    var penalty = 0;
    var activeInc = ctx.incidents.filter(function (inc) { return inc.status === "active"; });
    if (activeInc.length > 0) {
        penalty += 200 * activeInc.length;
        notes.push("Unresolved crisis at handoff (" + activeInc.length + ")");
    }
    if ((SimState.drugs.nmb || 0) >= 0.25) {
        penalty += 120;
        notes.push("Incomplete NMB reversal (NMB " + Number(SimState.drugs.nmb).toFixed(2) + ")");
    }
    if ((SimState.drugs.doa || 0) >= 0.50) {
        penalty += 60;
        notes.push("Deep anesthesia at handoff (DoA " + Number(SimState.drugs.doa).toFixed(2) + ")");
    }
    if ((SimState.hemo.temperature || 36.8) < 35.8) {
        penalty += 40;
        notes.push("Hypothermia at handoff (" + Number(SimState.hemo.temperature).toFixed(1) + " C)");
    }
    var minMapFloor = (ctx.demo && ctx.demo.cat === "neonatal") ? 38 : ((ctx.demo && ctx.demo.cat === "pediatric") ? 46 : 60);
    if ((SimState.hemo.abpM || 0) < minMapFloor) {
        penalty += 80;
        notes.push("Hypotension at handoff (MAP " + Math.round(SimState.hemo.abpM || 0) + " mmHg)");
    }
    if ((SimState.gas.spo2 || 0) < 92) {
        penalty += 100;
        notes.push("Hypoxemia at handoff (SpO2 " + Math.round(SimState.gas.spo2 || 0) + "%)");
    }
    if (notes.length === 0) {
        notes.push("Clean handoff: warm, stable, reversed, and oxygenated.");
    }
    ctx.handoffNotes = notes;
    var bonus = Math.max(0, 400 - penalty);
    SimState.case.score = Math.max(0, Math.min(cc.possiblePoints || 1000, SimState.case.score + bonus));
    var reqPoints = (cc.possiblePoints || 1000) * 0.7;
    var passed = (activeInc.length === 0 && SimState.case.score >= reqPoints);
    SimState.case.currentState.finalState = passed ? 1 : -1;
    SimState.case.gradeStr = passed ? "Pass" : "Fail";
    if (!passed && activeInc.length > 0 && !ctx.failReason) {
        ctx.failReason = "Unresolved crisis at handoff: " + activeInc[0].def.name;
    }
    ctx.outcomeRecorded = true;
    ctx.savedStats = RecordCareerOutcome(passed, ctx.incidents, ctx.specialty, ctx.seed);
    if (typeof FinalizeCaseOutcome === "function") {
        FinalizeCaseOutcome();
    } else if (typeof ShowDebriefOverlay === "function") {
        ShowDebriefOverlay();
    }
    return true;
}

RegisterCase({
    title: "Career Mode (Random Patient and Case)",
    generate: GenerateCareerCase
});