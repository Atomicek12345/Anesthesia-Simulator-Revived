"use strict";

function makeDrug(cfg) {
    return {
        nameStr: cfg.name,
        category: cfg.cat || "General",
        actionStr: cfg.action || "",
        useStr: cfg.use || "",
        doseStr: cfg.dose || "",
        complicationStr: cfg.risk || "",
        bolusDoses: cfg.bDoses || [],
        bolusE100: cfg.bE100 || 0,
        bolusUnit: cfg.bUnit || "none",
        infusionDoses: cfg.iDoses || [],
        infusionE100: cfg.iE100 || 0,
        infusionUnit: cfg.iUnit || "none",
        effect: cfg.effect || "none",
        effectMagnitude: cfg.mag || 0,
        effectSec: cfg.sec || 900,
        overdose: cfg.od || 10,
        route: cfg.route || "iv",
        adminBolusAmount: 0,
        adminBolusFlag: false,
        adminBolusLevel: 0,
        adminBolusTime: 0,
        adminInfusionFlag: false,
        adminInfusionRate: 0,
        pkC1: 0,
        pkC2: 0,
        pkC3: 0,
        pkCe: 0,
        effectSiteLevel: 0
    };
}

var DrugInfo = {
    Drugs: [
        makeDrug({ name: "Select desired drug:", bDoses: [0], bE100: 1, iDoses: [0], iE100: 1 }),

        makeDrug({
            name: "Adenosine", cat: "Antiarrhythmic",
            action: "Purine nucleoside; transiently blocks SA/AV nodal conduction.",
            use: "Termination of AV-nodal reentrant SVT.",
            dose: "6 mg rapid IV push, may repeat 12 mg.",
            risk: "Transient asystole (3-10s), flushing, chest tightness, bronchospasm.",
            bDoses: [0, 3, 6, 9, 12, 18, 24], bE100: 0.06, bUnit: "mg",
            effect: "hr", mag: -10, sec: 60, od: 0.6
        }),
        makeDrug({
            name: "Albuterol", cat: "Bronchodilator",
            action: "Selective beta-2 bronchodilator; shifts K+ intracellularly.",
            use: "Acute bronchospasm, hyperkalemia adjunct.",
            dose: "4-10 puffs via ETT/circuit.",
            risk: "Tachycardia, tremor, mild hypokalemia.",
            bDoses: [0, 1, 2, 3, 4, 6, 8, 10], bE100: 0.1, bUnit: "puff",
            effect: "hr", mag: 8, sec: 300, od: 0.4
        }),
        makeDrug({
            name: "Amiodarone", cat: "Antiarrhythmic",
            action: "Class III antiarrhythmic (blocks K+, Na+, Ca2+, and beta receptors).",
            use: "Shock-refractory VF/pVT, unstable VTach, atrial arrhythmias.",
            dose: "300 mg IV push in arrest (150 mg repeat); 150 mg over 10 min for perfusing VT.",
            risk: "Hypotension, bradycardia, QT prolongation.",
            bDoses: [0, 50, 75, 100, 150, 200, 300], bE100: 1, bUnit: "mg",
            iDoses: [0, 0.5, 1, 2, 5, 10, 15], iE100: 10, iUnit: "mg/min",
            effect: "none", mag: 0, sec: 900, od: 12
        }),
        makeDrug({
            name: "Atropine", cat: "Antimuscarinic",
            action: "Competitive muscarinic acetylcholine antagonist.",
            use: "Symptomatic bradycardia, muscarinic blockade.",
            dose: "0.5-1.0 mg IV (peds 0.02 mg/kg).",
            risk: "Tachycardia, myocardial ischemia, anticholinergic delirium.",
            bDoses: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0], bE100: 0.01, bUnit: "mg",
            effect: "hr", mag: 12, sec: 600, od: 0.2
        }),
        makeDrug({
            name: "Calcium", cat: "Electrolyte",
            action: "Stabilizes cardiac membrane potential; positive inotrope & vasoconstrictor.",
            use: "Hyperkalemia ECG changes, hypocalcemia, CCB toxicity, massive transfusion.",
            dose: "500-1000 mg Calcium Chloride (or 1-2 g Gluconate) slow IV.",
            risk: "Bradycardia on rapid push, tissue necrosis if extravasated.",
            bDoses: [0, 100, 200, 300, 500, 750, 1000], bE100: 5, bUnit: "mg",
            effect: "bp", mag: 10, sec: 600, od: 40
        }),
        makeDrug({
            name: "Cefazolin", cat: "Antimicrobial",
            action: "First-generation cephalosporin antibiotic.",
            use: "Routine surgical prophylaxis.",
            dose: "1-2 g IV prior to incision.",
            risk: "Anaphylaxis / hypersensitivity.",
            bDoses: [0, 0.5, 1, 1.5, 2], bE100: 1, bUnit: "gm",
            effect: "none", mag: 0, sec: 1800, od: 10
        }),
        makeDrug({
            name: "Cisatracurium", cat: "NMB",
            action: "Non-depolarizing NMB cleared by Hofmann elimination (organ-independent).",
            use: "Muscle relaxation in renal/hepatic dysfunction.",
            dose: "0.15-0.2 mg/kg intubation; 1-3 mcg/kg/min infusion.",
            risk: "Prolonged paralysis if unmonitored; minimal histamine release.",
            bDoses: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20], bE100: 0.1, bUnit: "mg",
            iDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5], iE100: 6, iUnit: "mcg/kg/min",
            effect: "nmb", mag: 1, sec: 1800, od: 2
        }),
        makeDrug({
            name: "Dantrolene", cat: "Antidote",
            action: "RyR1 calcium-release blocker in skeletal muscle sarcoplasmic reticulum.",
            use: "Malignant hyperthermia (MH) crisis.",
            dose: "2.5 mg/kg rapid IV push, repeat up to 10+ mg/kg until symptoms resolve.",
            risk: "Muscle weakness, phlebitis.",
            bDoses: [0, 20, 40, 60, 80, 100, 140, 180, 200, 250, 300], bE100: 1, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 20
        }),
        makeDrug({
            name: "Dexamethasone", cat: "Corticosteroid",
            action: "Long-acting glucocorticoid; anti-inflammatory & antiemetic.",
            use: "PONV prophylaxis, airway edema, allergic adjunct.",
            dose: "4-10 mg IV.",
            risk: "Mild transient hyperglycemia.",
            bDoses: [0, 2, 4, 6, 8, 10], bE100: 1, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 2
        }),
        makeDrug({
            name: "Dexmedetomidine", cat: "Sedative",
            action: "Selective central alpha-2 adrenergic agonist (preserves respiratory drive).",
            use: "Awake/sedated intubation, opioid-sparing anesthesia, emergence delirium.",
            dose: "0.5-1 mcg/kg load; 0.2-1.4 mcg/kg/hr infusion.",
            risk: "Bradycardia, hypotension.",
            bDoses: [0, 5, 10, 15, 20, 30, 40, 50, 60], bE100: 1, bUnit: "mcg",
            iDoses: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1.0, 1.2, 1.4], iE100: 0.7, iUnit: "mcg/kg/hr",
            effect: "mic", mag: 0.45, sec: 900, od: 5
        }),
        makeDrug({
            name: "Dextrose50", cat: "Metabolic",
            action: "Hypertonic 50% glucose solution.",
            use: "Hypoglycemia, hyperkalemia with insulin.",
            dose: "25-50 mL (12.5-25 g) IV.",
            risk: "Hyperglycemia, hyperosmolarity.",
            bDoses: [0, 10, 15, 20, 25, 35, 50], bE100: 1, bUnit: "ml",
            effect: "none", mag: 0, sec: 900, od: 100
        }),
        makeDrug({
            name: "Diltiazem", cat: "Antihypertensive",
            action: "Non-dihydropyridine calcium channel blocker (slows AV/SA node).",
            use: "Rate control in AFib/AFlutter or SVT.",
            dose: "0.25 mg/kg IV over 2 min; 5-15 mg/hr infusion.",
            risk: "Hypotension, AV block, negative inotropy.",
            bDoses: [0, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25], bE100: 0.25, bUnit: "mg",
            iDoses: [0, 2.5, 5, 7.5, 10, 12.5, 15], iE100: 10, iUnit: "mg/hr",
            effect: "hr", mag: -10, sec: 900, od: 2
        }),
        makeDrug({
            name: "Diphenhydramine", cat: "Antihistamine",
            action: "H1-histamine receptor antagonist with anticholinergic/sedative effects.",
            use: "Anaphylaxis / allergic reaction adjunct.",
            dose: "25-50 mg IV.",
            risk: "Sedation, mild hypotension if pushed rapidly.",
            bDoses: [0, 12.5, 25, 37.5, 50], bE100: 1, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 5
        }),
        makeDrug({
            name: "Dobutamine", cat: "Vasoactive",
            action: "Predominantly beta-1 adrenergic inotrope.",
            use: "Low cardiac output / cardiogenic shock.",
            dose: "2.5-15 mcg/kg/min infusion.",
            risk: "Tachycardia, arrhythmias, mild peripheral vasodilation.",
            iDoses: [0, 1, 2, 2.5, 5, 7.5, 10, 12.5, 15], iE100: 10, iUnit: "mcg/kg/min",
            effect: "bp", mag: 8, sec: 300, od: 1
        }),
        makeDrug({
            name: "Ephedrine", cat: "Vasoactive",
            action: "Direct & indirect alpha/beta adrenergic agonist.",
            use: "Post-induction hypotension with normal/low HR.",
            dose: "5-10 mg IV boluses.",
            risk: "Tachycardia, hypertension, tachyphylaxis.",
            bDoses: [0, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25], bE100: 0.08, bUnit: "mg",
            effect: "bp", mag: 10, sec: 400, od: 1
        }),
        makeDrug({
            name: "Epinephrine", cat: "Vasoactive",
            action: "Potent alpha-1, beta-1, and beta-2 adrenergic agonist.",
            use: "Anaphylaxis, cardiac arrest, severe shock, refractory bronchospasm.",
            dose: "Anaphylaxis: 10-100 mcg IV; Arrest: 1000 mcg IV; Infusion: 0.01-0.3 mcg/kg/min.",
            risk: "Severe hypertension, tachyarrhythmias, VTach/VFib, myocardial ischemia.",
            bDoses: [0, 10, 20, 30, 40, 50, 75, 100, 200, 500, 1000], bE100: 0.3, bUnit: "mcg",
            iDoses: [0, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.25, 0.3], iE100: 0.1, iUnit: "mcg/kg/min",
            effect: "bp", mag: 12, sec: 300, od: 3
        }),
        makeDrug({
            name: "Esmolol", cat: "Antihypertensive",
            action: "Ultra-short-acting selective beta-1 blocker (RBC esterase metabolized).",
            use: "Acute tachycardia, hypertension, blunting intubation surge.",
            dose: "10-50 mg IV bolus (0.5 mg/kg); 50-300 mcg/kg/min infusion.",
            risk: "Severe bradycardia, AV block, negative inotropy, arrest at massive doses.",
            bDoses: [0, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200], bE100: 0.5, bUnit: "mg",
            iDoses: [0, 25, 50, 75, 100, 125, 150, 200, 250, 300], iE100: 100, iUnit: "mcg/kg/min",
            effect: "hr", mag: -8, sec: 300, od: 15
        }),
        makeDrug({
            name: "Etomidate", cat: "Hypnotic",
            action: "GABA-A hypnotic with minimal cardiovascular depression.",
            use: "Hemodynamically unstable induction.",
            dose: "0.2-0.3 mg/kg IV.",
            risk: "Myoclonus, injection pain, transient adrenal suppression.",
            bDoses: [0, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28], bE100: 0.2, bUnit: "mg",
            effect: "mic", mag: 1, sec: 300, od: 1
        }),
        makeDrug({
            name: "Fentanyl", cat: "Opioid",
            action: "Potent lipophilic mu-opioid analgesic.",
            use: "Induction/intubation blunting, intraoperative analgesia.",
            dose: "1-5 mcg/kg IV (25-250 mcg).",
            risk: "Respiratory depression/apnea, bradycardia, chest wall rigidity.",
            bDoses: [0, 25, 50, 75, 100, 125, 150, 175, 200, 250], bE100: 3, bUnit: "mcg",
            iDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5], iE100: 5, iUnit: "mcg/min",
            effect: "mic", mag: 0.85, sec: 900, od: 100
        }),
        makeDrug({
            name: "Flumazenil", cat: "Reversal",
            action: "Competitive benzodiazepine receptor antagonist.",
            use: "Reversal of midazolam oversedation.",
            dose: "0.2 mg IV q1min up to 1.0 mg.",
            risk: "Resedation, seizures in chronic benzo users.",
            bDoses: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0], bE100: 0.004, bUnit: "mg",
            effect: "mic", mag: -0.2, sec: 900, od: 1
        }),
        makeDrug({
            name: "Furosemide", cat: "Diuretic",
            action: "Loop diuretic (inhibits NKCC2 in ascending loop of Henle).",
            use: "Fluid overload, pulmonary edema, forced diuresis.",
            dose: "10-40 mg IV.",
            risk: "Hypovolemia, hypokalemia.",
            bDoses: [0, 5, 10, 15, 20, 30, 40, 60, 80], bE100: 1, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 5
        }),
        makeDrug({
            name: "Glycopyrrolate", cat: "Antimuscarinic",
            action: "Quaternary ammonium antimuscarinic (does not cross BBB).",
            use: "Bradycardia, antisialagogue, paired with Neostigmine.",
            dose: "0.2-0.4 mg IV (0.2 mg per 1 mg Neostigmine).",
            risk: "Tachycardia, dry mouth.",
            bDoses: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], bE100: 0.005, bUnit: "mg",
            effect: "hr", mag: 8, sec: 900, od: 0.1
        }),
        makeDrug({
            name: "Heparin", cat: "Anticoagulant",
            action: "Potentiates antithrombin III to inhibit thrombin and Factor Xa.",
            use: "Systemic anticoagulation (vascular/cardiac procedures).",
            dose: "5000-10000 units IV (300-400 U/kg for CPB).",
            risk: "Increased surgical hemorrhage (reverse with Protamine).",
            bDoses: [0, 1000, 2500, 5000, 7500, 10000, 15000, 20000], bE100: 70, bUnit: "units",
            effect: "none", mag: 0, sec: 1800, od: 500
        }),
        makeDrug({
            name: "Hydrocortisone", cat: "Corticosteroid",
            action: "Glucocorticoid & mineralocorticoid; restores catecholamine sensitivity.",
            use: "Anaphylaxis adjunct, adrenal crisis, refractory vasoplegic shock.",
            dose: "100 mg IV.",
            risk: "Hyperglycemia.",
            bDoses: [0, 25, 50, 75, 100, 150, 200], bE100: 1.5, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 10
        }),
        makeDrug({
            name: "Hydromorphone", cat: "Opioid",
            action: "Potent mu-opioid analgesic.",
            use: "Intraoperative & postoperative analgesia.",
            dose: "0.2-1.0 mg IV boluses.",
            risk: "Delayed respiratory depression, hypotension.",
            bDoses: [0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0], bE100: 0.015, bUnit: "mg",
            effect: "mic", mag: 0.75, sec: 1800, od: 0.2
        }),
        makeDrug({
            name: "Insulin", cat: "Metabolic",
            action: "Drives cellular glucose uptake and intracellular K+ shift.",
            use: "Hyperglycemia, hyperkalemia (with D50).",
            dose: "5-10 units IV bolus; 1-10 units/hr infusion.",
            risk: "Hypoglycemia, hypokalemia.",
            bDoses: [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20], bE100: 1, bUnit: "units",
            iDoses: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10], iE100: 60, iUnit: "units/hr",
            effect: "none", mag: 0, sec: 1800, od: 1
        }),
        makeDrug({
            name: "Ketamine", cat: "Hypnotic",
            action: "NMDA antagonist; dissociative anesthesia, sympathomimetic, bronchodilator.",
            use: "Asthmatic/shock induction, analgesia.",
            dose: "0.5-2.0 mg/kg IV induction; 5-20 mcg/kg/min infusion.",
            risk: "Hypertension, tachycardia, emergence delirium.",
            bDoses: [0, 10, 20, 30, 40, 50, 75, 100, 125, 150], bE100: 1.5, bUnit: "mg",
            iDoses: [0, 2.5, 5, 7.5, 10, 15, 20, 30, 40, 50], iE100: 50, iUnit: "mcg/kg/min",
            effect: "mic", mag: 1, sec: 450, od: 10
        }),
        makeDrug({
            name: "Labetalol", cat: "Antihypertensive",
            action: "Combined alpha-1 and nonselective beta blocker (~1:7 IV ratio).",
            use: "Intraoperative hypertension with tachycardia.",
            dose: "5-20 mg IV boluses.",
            risk: "Bradycardia, hypotension, bronchospasm.",
            bDoses: [0, 2.5, 5, 10, 15, 20, 25, 30, 40], bE100: 0.2, bUnit: "mg",
            iDoses: [0, 50, 100, 200, 300, 500, 1000, 1500, 2000], iE100: 200, iUnit: "mcg/min",
            effect: "bp", mag: -10, sec: 900, od: 3
        }),
        makeDrug({
            name: "Lidocaine", cat: "Antiarrhythmic",
            action: "Class Ib Na+ channel blocker; blunts airway/sympathetic reflexes.",
            use: "Ventricular ectopy, blunting laryngoscopy, pain on propofol injection.",
            dose: "1-1.5 mg/kg IV bolus.",
            risk: "LAST (seizures, malignant arrhythmias/arrest) at high doses (>4-5 mg/kg).",
            bDoses: [0, 20, 30, 40, 50, 60, 70, 80, 100, 120, 150], bE100: 1, bUnit: "mg",
            iDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 4], iE100: 4, iUnit: "mg/min",
            effect: "none", mag: 0, sec: 900, od: 6
        }),
        makeDrug({
            name: "LipidEmulsion", cat: "Antidote",
            action: "20% intravenous lipid emulsion; scavenges lipophilic local anesthetics and supports myocardial fatty-acid metabolism.",
            use: "Local anesthetic systemic toxicity (LAST) with CNS or cardiac collapse.",
            dose: "1.5 mL/kg IV bolus (max ~100 mL), then 0.25 mL/kg/min infusion.",
            risk: "Pancreatitis, interference with lab assays, mild transient volume load.",
            bDoses: [0, 10, 25, 50, 75, 100, 150, 200], bE100: 1.5, bUnit: "mL",
            iDoses: [0, 0.1, 0.25, 0.5], iE100: 0.25, iUnit: "mL/kg/min",
            effect: "none", mag: 0, sec: 1200, od: 12
        }),
        makeDrug({
            name: "Magnesium", cat: "Electrolyte",
            action: "Physiologic Ca2+ antagonist; membrane stabilizer, bronchodilator, potentiates NMB.",
            use: "Torsades de pointes, refractory arrhythmias, eclampsia, severe asthma.",
            dose: "1-2 g IV (up to 4 g in eclampsia).",
            risk: "Hypotension, NMB potentiation.",
            bDoses: [0, 0.5, 1, 1.5, 2, 3, 4], bE100: 0.01, bUnit: "gm",
            effect: "bp", mag: -4, sec: 600, od: 0.2
        }),
        makeDrug({
            name: "Mannitol", cat: "Diuretic",
            action: "Osmotic diuretic.",
            use: "Elevated ICP, renal diuresis.",
            dose: "12.5-25 g IV (0.25-1 g/kg).",
            risk: "Transient volume overload followed by hypovolemia.",
            bDoses: [0, 5, 10, 12.5, 15, 20, 25, 35, 50], bE100: 1, bUnit: "gm",
            effect: "none", mag: 0, sec: 900, od: 4
        }),
        makeDrug({
            name: "MethyleneBlue", cat: "Antidote",
            action: "Guanylate cyclase inhibitor; restores nitric-oxide-mediated vascular smooth muscle tone.",
            use: "Refractory intraoperative vasoplegia unresponsive to catecholamines and vasopressin.",
            dose: "1-2 mg/kg IV over 10-20 min.",
            risk: "Transient SpO2 artifact, serotonin syndrome with SSRIs, methemoglobinemia at high doses.",
            bDoses: [0, 10, 25, 50, 75, 100, 125, 150], bE100: 1.5, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 7
        }),
        makeDrug({
            name: "Metoprolol", cat: "Antihypertensive",
            action: "Beta-1 selective blocker.",
            use: "Perioperative tachycardia / hypertension / ischemia.",
            dose: "1-5 mg IV increments.",
            risk: "Bradycardia, hypotension, AV block.",
            bDoses: [0, 1, 2, 2.5, 3, 4, 5, 7.5, 10], bE100: 0.05, bUnit: "mg",
            effect: "hr", mag: -8, sec: 900, od: 0.5
        }),
        makeDrug({
            name: "Midazolam", cat: "Sedative",
            action: "Short-acting water-soluble benzodiazepine (GABA-A).",
            use: "Anxiolysis, amnesia, sedation adjunct.",
            dose: "1-2 mg IV (0.02-0.05 mg/kg).",
            risk: "Respiratory depression (synergistic with opioids).",
            bDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5], bE100: 0.05, bUnit: "mg",
            effect: "mic", mag: 0.45, sec: 900, od: 1
        }),
        makeDrug({
            name: "Milrinone", cat: "Vasoactive",
            action: "PDE-3 inhibitor (inodilator: increases CO, lowers SVR & PVR).",
            use: "Low cardiac output / RV failure / pulmonary hypertension.",
            dose: "0.25-0.75 mcg/kg/min infusion.",
            risk: "Hypotension, ventricular arrhythmias.",
            bDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 4], bE100: 1, bUnit: "mg",
            iDoses: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75], iE100: 0.5, iUnit: "mcg/kg/min",
            effect: "none", mag: 0, sec: 900, od: 0.5
        }),
        makeDrug({
            name: "Morphine", cat: "Opioid",
            action: "Longer-acting mu-opioid analgesic.",
            use: "Postoperative analgesia.",
            dose: "2-10 mg IV.",
            risk: "Histamine release, hypotension, delayed respiratory depression.",
            bDoses: [0, 1, 2, 3, 4, 5, 6, 8, 10], bE100: 0.1, bUnit: "mg",
            effect: "mic", mag: 0.7, sec: 3600, od: 1
        }),
        makeDrug({
            name: "Naloxone", cat: "Reversal",
            action: "Pure competitive mu-opioid antagonist.",
            use: "Reversal of opioid-induced apnea/oversedation.",
            dose: "0.04-0.08 mg IV titrated q2min (0.4 mg for full arrest).",
            risk: "Acute pain, sympathetic surge, pulmonary edema.",
            bDoses: [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.2, 0.4], bE100: 0.004, bUnit: "mg",
            effect: "mic", mag: -0.2, sec: 900, od: 0.04
        }),
        makeDrug({
            name: "Neostigmine", cat: "Reversal",
            action: "Acetylcholinesterase inhibitor.",
            use: "Reversal of non-depolarizing NMB (pair with Glycopyrrolate/Atropine).",
            dose: "0.04-0.07 mg/kg IV (2.5-5 mg max).",
            risk: "Muscarinic bradycardia, bronchospasm, secretions.",
            bDoses: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5], bE100: 0.05, bUnit: "mg",
            effect: "nmb", mag: -0.5, sec: 1800, od: 0.5
        }),
        makeDrug({
            name: "Nicardipine", cat: "Antihypertensive",
            action: "Dihydropyridine calcium channel blocker (pure arterial vasodilator).",
            use: "Titratable hypertension control.",
            dose: "2.5-15 mg/hr IV infusion.",
            risk: "Hypotension, mild reflex tachycardia.",
            iDoses: [0, 2.5, 5, 7.5, 10, 12.5, 15], iE100: 10, iUnit: "mg/hr",
            effect: "bp", mag: -12, sec: 900, od: 1
        }),
        makeDrug({
            name: "Nitroglycerin", cat: "Vasodilator",
            action: "Nitric oxide donor; venodilator, PVR reducer & coronary vasodilator.",
            use: "Myocardial ischemia, preload reduction, hypertensive crisis.",
            dose: "20-100 mcg bolus; 0.25-4 mcg/kg/min infusion.",
            risk: "Hypotension, reflex tachycardia.",
            bDoses: [0, 20, 30, 40, 50, 60, 80, 100, 150, 200], bE100: 4, bUnit: "mcg",
            iDoses: [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4], iE100: 1, iUnit: "mcg/kg/min",
            effect: "bp", mag: -6, sec: 300, od: 40
        }),
        makeDrug({
            name: "Norepinephrine", cat: "Vasoactive",
            action: "Potent alpha-1 vasoconstrictor with modest beta-1 inotropy.",
            use: "Distributive/septic/vasoplegic shock.",
            dose: "Push-dose: 4-16 mcg IV; Infusion: 0.02-0.5 mcg/kg/min.",
            risk: "Severe hypertension, ischemia, reflex bradycardia, ectopy.",
            bDoses: [0, 2, 4, 6, 8, 10, 12, 14, 16, 20], bE100: 0.2, bUnit: "mcg",
            iDoses: [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5], iE100: 0.1, iUnit: "mcg/kg/min",
            effect: "bp", mag: 14, sec: 300, od: 2
        }),
        makeDrug({
            name: "Ondansetron", cat: "Antiemetic",
            action: "5-HT3 serotonin receptor antagonist.",
            use: "PONV prophylaxis/treatment.",
            dose: "4 mg IV.",
            risk: "Mild QT prolongation.",
            bDoses: [0, 2, 4, 8], bE100: 1, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 0.24
        }),
        makeDrug({
            name: "Phenylephrine", cat: "Vasoactive",
            action: "Pure alpha-1 adrenergic vasoconstrictor.",
            use: "Hypotension with normal/high HR.",
            dose: "50-200 mcg IV bolus; 0.2-3 mcg/kg/min infusion.",
            risk: "Reflex bradycardia, increased afterload, reduced CO.",
            bDoses: [0, 20, 40, 50, 60, 80, 100, 120, 150, 200], bE100: 2, bUnit: "mcg",
            iDoses: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3], iE100: 1, iUnit: "mcg/kg/min",
            effect: "bp", mag: 12, sec: 400, od: 20
        }),
        makeDrug({
            name: "Propofol", cat: "Hypnotic",
            action: "GABA-A agonist hypnotic with rapid redistribution.",
            use: "Induction and TIVA maintenance.",
            dose: "1.5-2.5 mg/kg induction; 50-200 mcg/kg/min infusion.",
            risk: "Apnea, significant vasodilation/hypotension.",
            bDoses: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200], bE100: 2, bUnit: "mg",
            iDoses: [0, 25, 50, 75, 100, 125, 150, 175, 200], iE100: 100, iUnit: "mcg/kg/min",
            effect: "mic", mag: 1, sec: 900, od: 8
        }),
        makeDrug({
            name: "Protamine", cat: "Reversal",
            action: "Polycationic peptide that neutralizes unfractionated Heparin (~1 mg/100 U).",
            use: "Reversal of Heparin anticoagulation.",
            dose: "25-100 mg slow IV.",
            risk: "Histamine hypotension, acute pulmonary hypertension (PAP spike).",
            bDoses: [0, 10, 20, 25, 30, 40, 50, 75, 100], bE100: 0.7, bUnit: "mg",
            effect: "bp", mag: -8, sec: 600, od: 10
        }),
        makeDrug({
            name: "Remifentanil", cat: "Opioid",
            action: "Ultra-short-acting mu-opioid hydrolyzed by blood/tissue esterases.",
            use: "Titratable analgesia with rapid offset.",
            dose: "0.5-1.5 mcg/kg bolus; 0.05-1.0 mcg/kg/min infusion.",
            risk: "Rapid apnea, bradycardia, chest wall rigidity.",
            bDoses: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 150], bE100: 1.5, bUnit: "mcg",
            iDoses: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0], iE100: 0.4, iUnit: "mcg/kg/min",
            effect: "mic", mag: 1, sec: 1800, od: 10
        }),
        makeDrug({
            name: "Rocuronium", cat: "NMB",
            action: "Intermediate-acting aminosteroid non-depolarizing NMB.",
            use: "Routine & rapid-sequence intubation, surgical paralysis.",
            dose: "0.6-1.2 mg/kg IV.",
            risk: "Prolonged blockade, anaphylaxis.",
            bDoses: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], bE100: 0.8, bUnit: "mg",
            effect: "nmb", mag: 1, sec: 900, od: 5
        }),
        makeDrug({
            name: "SodiumBicarb", cat: "Metabolic",
            action: "Buffers H+ via HCO3- + H+ <-> CO2 + H2O.",
            use: "Severe metabolic acidosis, hyperkalemia, TCA/LAST toxicity.",
            dose: "50-100 mEq IV.",
            risk: "Transient EtCO2 rise, hypernatremia, hypokalemia.",
            bDoses: [0, 10, 20, 30, 40, 50, 75, 100], bE100: 1, bUnit: "meq",
            effect: "none", mag: 0, sec: 900, od: 20
        }),
        makeDrug({
            name: "Succinylcholine", cat: "NMB",
            action: "Depolarizing NMB (ultra-rapid onset/offset via plasma cholinesterase).",
            use: "Rapid-sequence intubation, laryngospasm.",
            dose: "1.0-1.5 mg/kg IV.",
            risk: "Transient K+ rise (~0.5 mEq/L), bradycardia, MH trigger.",
            bDoses: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 150], bE100: 1, bUnit: "mg",
            effect: "nmb", mag: 1, sec: 200, od: 10
        }),
        makeDrug({
            name: "Sufentanil", cat: "Opioid",
            action: "High-potency lipophilic mu-opioid analgesic (5-10x Fentanyl).",
            use: "Balanced anesthesia, blunting major surgical stimulation.",
            dose: "5-30 mcg bolus; 0.1-0.5 mcg/kg/hr infusion.",
            risk: "Profound respiratory depression, bradycardia, chest wall rigidity.",
            bDoses: [0, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30], bE100: 0.3, bUnit: "mcg",
            iDoses: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5], iE100: 0.5, iUnit: "mcg/kg/hr",
            effect: "mic", mag: 1, sec: 900, od: 50
        }),
        makeDrug({
            name: "Sugammadex", cat: "Reversal",
            action: "Selective relaxant binding agent; encapsulates Rocuronium/Vecuronium.",
            use: "Rapid, complete reversal of steroidal NMB without antimuscarinics.",
            dose: "2 mg/kg (moderate), 4 mg/kg (deep), 16 mg/kg (rescue).",
            risk: "Rare hypersensitivity, transient bradycardia.",
            bDoses: [0, 50, 100, 150, 200, 250, 300, 400, 600, 800, 1000], bE100: 2.5, bUnit: "mg",
            effect: "nmb", mag: -1, sec: 1200, od: 30
        }),
        makeDrug({
            name: "TranexamicAcid", cat: "Hemostatic",
            action: "Antifibrinolytic (competitively inhibits plasminogen activation).",
            use: "Acute surgical hemorrhage, trauma, orthopedic/OB bleeding.",
            dose: "1000 mg IV.",
            risk: "Thrombosis, seizures at excessive doses.",
            bDoses: [0, 250, 500, 750, 1000, 1500, 2000], bE100: 15, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 100
        }),
        makeDrug({
            name: "Vasopressin", cat: "Vasoactive",
            action: "V1-receptor peripheral vasoconstrictor (effective in acidemia).",
            use: "Catecholamine-refractory vasodilatory shock, cardiac arrest.",
            dose: "1-2 units bolus (40 units arrest); 0.01-0.04 units/min infusion.",
            risk: "Severe vasoconstriction, coronary/mesenteric ischemia.",
            bDoses: [0, 1, 2, 3, 5, 10, 20, 40], bE100: 0.06, bUnit: "units",
            iDoses: [0, 0.01, 0.02, 0.03, 0.04], iE100: 0.03, iUnit: "units/min",
            effect: "bp", mag: 10, sec: 300, od: 1
        }),
        makeDrug({
            name: "Vecuronium", cat: "NMB",
            action: "Intermediate-acting aminosteroid non-depolarizing NMB.",
            use: "Endotracheal intubation and surgical relaxation.",
            dose: "0.1 mg/kg IV.",
            risk: "Prolonged blockade in hepatic/renal impairment.",
            bDoses: [0, 1, 2, 4, 6, 8, 10, 12], bE100: 0.1, bUnit: "mg",
            effect: "nmb", mag: 1, sec: 1800, od: 0.5
        }),
        makeDrug({
            name: "Epidural Bupivacaine", cat: "Epidural", route: "epidural",
            action: "Amide local anesthetic (0.25% bolus, 0.125% infusion) for epidural blockade.",
            use: "Surgical epidural anesthesia, thoracic/lumbar analgesia, OB labor.",
            dose: "3-15 mL bolus; 2-14 mL/hr infusion. Perform test dose first.",
            risk: "Hypotension, high/total spinal if intrathecal, LAST if intravascular.",
            bDoses: [0, 3, 5, 8, 10, 15], bE100: 0.25, bUnit: "mL",
            iDoses: [0, 2, 4, 6, 8, 10, 12, 14], iE100: 10, iUnit: "mL/hr",
            effect: "none", mag: 0, sec: 1800, od: 10
        }),
        makeDrug({
            name: "Epidural Chloroprocaine", cat: "Epidural", route: "epidural",
            action: "Ultra-rapid ester local anesthetic (3%) for surgical epidural top-up.",
            use: "Rapid conversion of labor epidural for urgent Cesarean or top-up.",
            dose: "5-20 mL bolus (3%). Perform test dose first.",
            risk: "Hypotension, high spinal if intrathecal, transient back pain.",
            bDoses: [0, 5, 10, 15, 20], bE100: 0.30, bUnit: "mL",
            effect: "none", mag: 0, sec: 900, od: 15
        }),
        makeDrug({
            name: "Epidural Fentanyl", cat: "Epidural", route: "epidural",
            action: "Lipophilic mu-opioid analgesic for synergistic epidural analgesia.",
            use: "Augments local anesthetic block density and reduces dose required.",
            dose: "25-100 mcg bolus; 10-50 mcg/hr infusion.",
            risk: "Pruritus, sedation, mild respiratory depression.",
            bDoses: [0, 25, 50, 75, 100], bE100: 1.5, bUnit: "mcg",
            iDoses: [0, 10, 20, 30, 40, 50], iE100: 30, iUnit: "mcg/hr",
            effect: "none", mag: 0, sec: 1200, od: 100
        }),
        makeDrug({
            name: "Epidural Hydromorphone", cat: "Epidural", route: "epidural",
            action: "Intermediate hydrophilicity mu-opioid for prolonged epidural analgesia.",
            use: "Postoperative thoracic or abdominal epidural analgesia.",
            dose: "0.4-1.5 mg epidural bolus.",
            risk: "Delayed respiratory depression, pruritus, urinary retention.",
            bDoses: [0, 0.4, 0.6, 0.8, 1.0, 1.5], bE100: 0.02, bUnit: "mg",
            effect: "none", mag: 0, sec: 2400, od: 2
        }),
        makeDrug({
            name: "Epidural Lidocaine", cat: "Epidural", route: "epidural",
            action: "Intermediate-onset amide local anesthetic (2%) for epidural anesthesia.",
            use: "Surgical epidural block or rapid intraoperative top-up.",
            dose: "3-20 mL bolus; 2-10 mL/hr infusion. Perform test dose first.",
            risk: "Hypotension, high spinal if intrathecal, LAST if intravascular.",
            bDoses: [0, 3, 5, 10, 15, 20], bE100: 0.25, bUnit: "mL",
            iDoses: [0, 2, 4, 6, 8, 10], iE100: 8, iUnit: "mL/hr",
            effect: "none", mag: 0, sec: 1500, od: 12
        }),
        makeDrug({
            name: "Epidural Morphine", cat: "Epidural", route: "epidural",
            action: "Hydrophilic mu-opioid for extended rostral postoperative analgesia.",
            use: "Thoracic, abdominal, or Cesarean postoperative pain control.",
            dose: "1-4 mg epidural bolus.",
            risk: "Delayed respiratory depression (up to 24 hr), pruritus, nausea.",
            bDoses: [0, 1, 2, 3, 4], bE100: 0.05, bUnit: "mg",
            effect: "none", mag: 0, sec: 3600, od: 5
        }),
        makeDrug({
            name: "Epidural Ropivacaine", cat: "Epidural", route: "epidural",
            action: "Amide local anesthetic (0.5% bolus, 0.2% infusion) with lower cardiotoxicity.",
            use: "Surgical epidural anesthesia and motor-sparing postoperative infusion.",
            dose: "3-15 mL bolus; 2-14 mL/hr infusion. Perform test dose first.",
            risk: "Hypotension, high spinal if intrathecal, LAST if intravascular.",
            bDoses: [0, 3, 5, 8, 10, 15], bE100: 0.25, bUnit: "mL",
            iDoses: [0, 2, 4, 6, 8, 10, 12, 14], iE100: 10, iUnit: "mL/hr",
            effect: "none", mag: 0, sec: 1800, od: 10
        }),
        makeDrug({
            name: "Epidural Test Dose", cat: "Epidural", route: "epidural",
            action: "3 mL Lidocaine 1.5% (45 mg) + Epinephrine 1:200k (15 mcg) safety test.",
            use: "Screen epidural catheter for intravascular or intrathecal misplacement.",
            dose: "3 mL slow epidural injection after negative aspiration.",
            risk: "Transient HR/BP surge if intravascular; rapid dense block if intrathecal.",
            bDoses: [0, 3], bE100: 0.05, bUnit: "mL",
            effect: "none", mag: 0, sec: 600, od: 5
        }),
        makeDrug({
            name: "Spinal Bupivacaine", cat: "Spinal", route: "spinal",
            action: "Long-acting amide local anesthetic for single-shot subarachnoid block.",
            use: "Cesarean section, hip/lower-extremity arthroplasty, lower abdominal cases.",
            dose: "5-20 mg intrathecal (0.5% or 0.75%).",
            risk: "Sympathectomy hypotension, bradycardia, high/total spinal.",
            bDoses: [0, 5, 7.5, 10, 12.5, 15, 17.5, 20], bE100: 0.18, bUnit: "mg",
            effect: "none", mag: 0, sec: 1800, od: 25
        }),
        makeDrug({
            name: "Spinal Chloroprocaine", cat: "Spinal", route: "spinal",
            action: "Ultra-short ester local anesthetic for brief ambulatory spinal blocks.",
            use: "Short lower-extremity or outpatient procedures.",
            dose: "20-60 mg intrathecal (1% preservative-free).",
            risk: "Hypotension, rapid block recession if surgery runs long.",
            bDoses: [0, 20, 30, 40, 50, 60], bE100: 0.65, bUnit: "mg",
            effect: "none", mag: 0, sec: 900, od: 75
        }),
        makeDrug({
            name: "Spinal Fentanyl", cat: "Spinal", route: "spinal",
            action: "Lipophilic intrathecal mu-opioid adjunct to deepen visceral analgesia.",
            use: "Added to spinal local anesthetic for C-section or orthopedic surgery.",
            dose: "10-25 mcg intrathecal.",
            risk: "Pruritus, mild sedation, rare respiratory depression.",
            bDoses: [0, 10, 15, 20, 25], bE100: 0.3, bUnit: "mcg",
            effect: "none", mag: 0, sec: 1200, od: 50
        }),
        makeDrug({
            name: "Spinal Lidocaine", cat: "Spinal", route: "spinal",
            action: "Short-acting amide local anesthetic for rapid intrathecal blockade.",
            use: "Brief lower-extremity or perineal procedures.",
            dose: "20-100 mg intrathecal (1.5-5%).",
            risk: "Transient neurologic symptoms (TNS), hypotension, short duration.",
            bDoses: [0, 20, 40, 50, 60, 75, 100], bE100: 1.0, bUnit: "mg",
            effect: "none", mag: 0, sec: 1000, od: 120
        }),
        makeDrug({
            name: "Spinal Mepivacaine", cat: "Spinal", route: "spinal",
            action: "Short-intermediate amide local anesthetic for reliable ambulatory spinal.",
            use: "Total joint fast-track and outpatient lower-extremity surgery.",
            dose: "20-60 mg intrathecal (1.5%).",
            risk: "Hypotension, mild TNS risk, block recession on longer cases.",
            bDoses: [0, 20, 30, 40, 50, 60], bE100: 0.70, bUnit: "mg",
            effect: "none", mag: 0, sec: 1200, od: 80
        }),
        makeDrug({
            name: "Spinal Morphine", cat: "Spinal", route: "spinal",
            action: "Hydrophilic intrathecal mu-opioid for durable postoperative analgesia.",
            use: "Cesarean section and major lower-extremity/abdominal surgery.",
            dose: "50-300 mcg intrathecal (preservative-free).",
            risk: "Delayed respiratory depression, pruritus, nausea, urinary retention.",
            bDoses: [0, 50, 100, 150, 200, 250, 300], bE100: 3, bUnit: "mcg",
            effect: "none", mag: 0, sec: 3600, od: 400
        }),
        makeDrug({
            name: "Spinal Prilocaine", cat: "Spinal", route: "spinal",
            action: "Short-intermediate amide local anesthetic with low TNS incidence.",
            use: "Short-to-moderate ambulatory lower-extremity procedures.",
            dose: "20-60 mg intrathecal (2% hyperbaric).",
            risk: "Hypotension, methemoglobinemia only at massive systemic doses.",
            bDoses: [0, 20, 30, 40, 50, 60], bE100: 0.65, bUnit: "mg",
            effect: "none", mag: 0, sec: 1100, od: 80
        }),
        makeDrug({
            name: "Spinal Ropivacaine", cat: "Spinal", route: "spinal",
            action: "Intermediate-long amide local anesthetic with modest motor sparing.",
            use: "Lower-extremity orthopedic and lower abdominal surgery.",
            dose: "7.5-25 mg intrathecal (0.5-0.75%).",
            risk: "Hypotension, bradycardia, high spinal at elevated doses.",
            bDoses: [0, 7.5, 10, 12.5, 15, 20, 25], bE100: 0.25, bUnit: "mg",
            effect: "none", mag: 0, sec: 1500, od: 30
        }),
        makeDrug({
            name: "Spinal Tetracaine", cat: "Spinal", route: "spinal",
            action: "Long-acting ester local anesthetic for prolonged intrathecal block.",
            use: "Lengthy lower-extremity, hip, or lower abdominal procedures.",
            dose: "5-20 mg intrathecal (0.5-1%).",
            risk: "Profound sympathectomy hypotension, bradycardia, high spinal.",
            bDoses: [0, 5, 7.5, 10, 12.5, 15, 20], bE100: 0.18, bUnit: "mg",
            effect: "none", mag: 0, sec: 2200, od: 25
        })
    ],
    IndexByName: {},
    find: function (nameStr) {
        var idx = this.IndexByName[nameStr];
        return (idx !== undefined) ? this.Drugs[idx] : null;
    }
};

(function indexDrugs() {
    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        DrugInfo.IndexByName[DrugInfo.Drugs[i].nameStr] = i;
    }
})();


// ISO 26825:2020 User-Applied Syringe Label Color & Text Contrast Standard

var ISO_DRUG_STYLES = {
    // 1. Induction Agents - ISO Yellow (#FCE300) + Black Text
    "Propofol":        { color: "#FCE300", border: "#9A8700", text: "#0B0F14", stripe: false, label: "Induction" },
    "Etomidate":       { color: "#FCE300", border: "#9A8700", text: "#0B0F14", stripe: false, label: "Induction" },
    "Ketamine":        { color: "#FCE300", border: "#9A8700", text: "#0B0F14", stripe: false, label: "Induction" },

    // 2. Benzodiazepines - ISO Orange (#FF7900) + Black Text; Antagonist - Orange/White Diagonal Stripes
    "Midazolam":       { color: "#FF7900", border: "#A84E00", text: "#0B0F14", stripe: false, label: "Benzodiazepine" },
    "Flumazenil":      { color: "#FF7900", border: "#A84E00", text: "#0B0F14", stripe: true,  label: "Benzo Antagonist" },

    // 3. Opioids - ISO Blue (#62B5E5) + Black Text; Antagonist - Blue/White Diagonal Stripes
    "Fentanyl":        { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Opioid" },
    "Remifentanil":    { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Opioid" },
    "Sufentanil":      { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Opioid" },
    "Morphine":        { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Opioid" },
    "Hydromorphone":   { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Opioid" },
    "Naloxone":        { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: true,  label: "Opioid Antagonist" },

    // 4. Neuromuscular Blockers - ISO Fluorescent Red (#F04E37) + Black Text;
    //    Succinylcholine - Black top bar; Reversals - Red/White Diagonal Stripes
    "Rocuronium":      { color: "#F04E37", border: "#992616", text: "#0B0F14", stripe: false, label: "NMB" },
    "Vecuronium":      { color: "#F04E37", border: "#992616", text: "#0B0F14", stripe: false, label: "NMB" },
    "Cisatracurium":   { color: "#F04E37", border: "#992616", text: "#0B0F14", stripe: false, label: "NMB" },
    "Succinylcholine": { color: "#F04E37", border: "#0B0F14", text: "#0B0F14", stripe: false, safetyBlack: true, label: "Depolarizing NMB" },
    "Neostigmine":     { color: "#F04E37", border: "#992616", text: "#0B0F14", stripe: true,  label: "NMB Reversal" },
    "Sugammadex":      { color: "#F04E37", border: "#992616", text: "#0B0F14", stripe: true,  label: "NMB Reversal" },

    // 5. Vasopressors - ISO Violet (#B980D0) + Black Text; Epinephrine - Black top bar
    "Epinephrine":     { color: "#B980D0", border: "#0B0F14", text: "#0B0F14", stripe: false, safetyBlack: true, label: "Vasopressor" },
    "Norepinephrine":  { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: false, label: "Vasopressor" },
    "Phenylephrine":   { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: false, label: "Vasopressor" },
    "Ephedrine":       { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: false, label: "Vasopressor" },
    "Dobutamine":      { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: false, label: "Inotrope" },
    "Vasopressin":     { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: false, label: "Vasopressor" },

    // 6. Hypotensives / Vasodilators / Beta & Ca Blockers - Violet/White Diagonal Stripes + Black Text
    "Esmolol":         { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Beta Blocker" },
    "Metoprolol":      { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Beta Blocker" },
    "Labetalol":       { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Alpha/Beta Blocker" },
    "Diltiazem":       { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "CCB" },
    "Nicardipine":     { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Vasodilator" },
    "Nitroglycerin":   { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Vasodilator" },
    "Milrinone":       { color: "#B980D0", border: "#6B3880", text: "#0B0F14", stripe: true,  label: "Inodilator" },

    // 7. Anticholinergics - ISO Green (#6ECEB2) + Black Text
    "Atropine":        { color: "#6ECEB2", border: "#2B7A63", text: "#0B0F14", stripe: false, label: "Anticholinergic" },
    "Glycopyrrolate":  { color: "#6ECEB2", border: "#2B7A63", text: "#0B0F14", stripe: false, label: "Anticholinergic" },

    // 8. Local Anesthetics - ISO Grey (#B2B4B2) + Black Text
    "Lidocaine":               { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Local Anesthetic" },
    "Spinal Bupivacaine":      { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Lidocaine":        { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Ropivacaine":      { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Chloroprocaine":   { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Tetracaine":       { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Prilocaine":       { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Mepivacaine":      { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Spinal Local" },
    "Spinal Morphine":         { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Spinal Opioid" },
    "Spinal Fentanyl":         { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Spinal Opioid" },
    "Epidural Test Dose":      { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Epidural Test" },
    "Epidural Bupivacaine":    { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Epidural Local" },
    "Epidural Ropivacaine":    { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Epidural Local" },
    "Epidural Lidocaine":      { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Epidural Local" },
    "Epidural Chloroprocaine": { color: "#B2B4B2", border: "#5E6266", text: "#0B0F14", stripe: false, label: "Epidural Local" },
    "Epidural Fentanyl":       { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Epidural Opioid" },
    "Epidural Morphine":       { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Epidural Opioid" },
    "Epidural Hydromorphone":  { color: "#62B5E5", border: "#256D99", text: "#0B0F14", stripe: false, label: "Epidural Opioid" },

    // 9. Antiemetics - ISO Salmon (#F4A27E) + Black Text
    "Ondansetron":     { color: "#F4A27E", border: "#A35432", text: "#0B0F14", stripe: false, label: "Antiemetic" },

    // 10. Anticoagulant Reversal - Diagonal Stripes + Black Text
    "Protamine":       { color: "#64748B", border: "#334155", text: "#0B0F14", stripe: true,  label: "Heparin Reversal" },

    // 11. Miscellaneous Agents - ISO White (#F1F5F9) + Black Text & Dark Outline
    "Adenosine":       { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Antiarrhythmic" },
    "Amiodarone":      { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Antiarrhythmic" },
    "Heparin":         { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Anticoagulant" },
    "TranexamicAcid":  { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Antifibrinolytic" },
    "Albuterol":       { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Bronchodilator" },
    "Dexmedetomidine": { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Alpha-2 Sedative" },
    "Dantrolene":      { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "MH Antidote" },
    "LipidEmulsion":   { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "LAST Antidote" },
    "MethyleneBlue":   { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Vasoplegia Rescue" },
    "Dexamethasone":   { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Corticosteroid" },
    "Hydrocortisone":  { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Corticosteroid" },
    "Diphenhydramine": { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Antihistamine" },
    "Calcium":         { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Electrolyte" },
    "Magnesium":       { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Electrolyte" },
    "SodiumBicarb":    { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Buffer" },
    "Insulin":         { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Metabolic" },
    "Dextrose50":      { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Metabolic" },
    "Furosemide":      { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Diuretic" },
    "Mannitol":        { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Osmotic Diuretic" },
    "Cefazolin":       { color: "#F1F5F9", border: "#334155", text: "#0B0F14", stripe: false, label: "Antibiotic" }
};

function GetDrugIsoStyle(nameStr) {
    return ISO_DRUG_STYLES[nameStr] || {
        color: "#F1F5F9",
        border: "#334155",
        text: "#0B0F14",
        stripe: false,
        label: "Medication"
    };
}

function isoHexToRgba(hex, alpha) {
    var clean = String(hex || "#64748b").replace("#", "");
    if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    var n = parseInt(clean, 16);
    if (!isFinite(n)) return "rgba(100, 116, 139, " + alpha + ")";
    return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + alpha + ")";
}

function BuildIsoStyleInfo(nameStr) {
    var iso = GetDrugIsoStyle(nameStr);
    var bg = iso.color || "#F1F5F9";
    var border = iso.border || "#334155";
    var fg = iso.text || "#0B0F14";
    var tint = isoHexToRgba(bg, 0.10);

    if (iso.safetyBlack) {
        var safetyGrad = "linear-gradient(180deg, #0B0F14 0px, #0B0F14 4px, " + bg + " 4px, " + bg + " 100%)";
        return {
            color: bg,
            stripe: false,
            safetyBlack: true,
            label: iso.label,
            bgColor: bg,
            bgImage: safetyGrad,
            textColor: fg,
            pillBg: null,
            swatchBgColor: bg,
            swatchBgImage: safetyGrad,
            tintBg: tint,
            borderColor: "#0B0F14",
            labelBg: bg,
            labelBorder: "#0B0F14",
            labelText: fg,
            labelDarkChevron: true
        };
    }

    if (iso.stripe) {
        var stripeGrad = "repeating-linear-gradient(-45deg, " + bg + ", " + bg + " 4px, #FFFFFF 4px, #FFFFFF 8px)";
        return {
            color: bg,
            stripe: true,
            safetyBlack: false,
            label: iso.label,
            bgColor: bg,
            bgImage: stripeGrad,
            textColor: fg,
            pillBg: "#FFFFFF",
            swatchBgColor: bg,
            swatchBgImage: stripeGrad,
            tintBg: tint,
            borderColor: border,
            labelBg: "#FFFFFF",
            labelBorder: border,
            labelText: fg,
            labelDarkChevron: true
        };
    }

    return {
        color: bg,
        stripe: false,
        safetyBlack: false,
        label: iso.label,
        bgColor: bg,
        bgImage: "none",
        textColor: fg,
        pillBg: null,
        swatchBgColor: bg,
        swatchBgImage: "none",
        tintBg: tint,
        borderColor: border,
        labelBg: bg,
        labelBorder: border,
        labelText: fg,
        labelDarkChevron: true
    };
}

function ApplyIsoStripeStyle(el, nameStr) {
    if (!el) return;
    var info = BuildIsoStyleInfo(nameStr);
    el.style.backgroundColor = info.bgColor;
    el.style.backgroundImage = info.bgImage;
    el.style.borderLeft = "3px solid " + info.borderColor;
    el.style.color = info.textColor;
}

/**
 * Formats an internal DrugInfo nameStr for spaced display in UI lists and labels.
 * @param {string} nameStr Internal drug identifier.
 * @return {string} Human-readable spaced display name.
 */
function FormatDrugDisplayName(nameStr) {
    if (!nameStr || typeof nameStr !== "string") return "";
    if (nameStr === "Dextrose50") return "Dextrose 50%";
    return nameStr.replace(/([a-z])([A-Z])/g, "$1 $2");
}