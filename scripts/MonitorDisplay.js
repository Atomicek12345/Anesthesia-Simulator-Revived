"use strict";


// 1. SIMSTATE MONITOR CACHE + LEGACY BRIDGE


function EnsureMonitorDisplayState() {
    if (typeof SimState === "undefined" || !SimState || !SimState.monitor) return null;
    var m = SimState.monitor;
    if (m.nextSpo2Time === undefined)  m.nextSpo2Time = 0;
    if (m.nextAgmTime === undefined)   m.nextAgmTime = 0;
    if (m.nextSpiroTime === undefined) m.nextSpiroTime = 0;
    if (m.nextStTime === undefined)    m.nextStTime = 0;
    if (m.nextTempTime === undefined)  m.nextTempTime = 0;
    if (m.lastDisplayMode === undefined) m.lastDisplayMode = "";
    if (m.lastConnected === undefined)   m.lastConnected = null;
    return m;
}

(function bindMonitorCacheGlobals() {
    var aliases = [
        ["MonNextSpo2Time",  "nextSpo2Time",    0],
        ["MonNextAgmTime",   "nextAgmTime",     0],
        ["MonNextSpiroTime", "nextSpiroTime",   0],
        ["MonNextStTime",    "nextStTime",      0],
        ["MonNextTempTime",  "nextTempTime",    0],
        ["MonLastDisplayMode", "lastDisplayMode", ""],
        ["MonLastConnected", "lastConnected",   null]
    ];

    for (var i = 0; i < aliases.length; i++) {
        (function (globalName, prop, fallback) {
            Object.defineProperty(window, globalName, {
                enumerable: true,
                configurable: true,
                get: function () {
                    var m = EnsureMonitorDisplayState();
                    return m ? m[prop] : fallback;
                },
                set: function (val) {
                    var m = EnsureMonitorDisplayState();
                    if (m) m[prop] = val;
                }
            });
        })(aliases[i][0], aliases[i][1], aliases[i][2]);
    }
})();


// 2. STATIC WAVEFORM LUT INITIALIZATION


function InitializeHemoWaveforms() {
    ZapHt = [];
    for (var z = 0; z < 96; z++) {
        ZapHt.push(z < 71 ? Math.round(29 * Math.exp(-z / 26)) : 0);
    }

    CprHt = [];
    for (var c = 0; c < 62; c++) {
        if (c < 31) {
            CprHt.push(Math.round(50 * Math.sin(Math.PI * (c / 31))));
        } else {
            CprHt.push(Math.round(-35 * Math.sin(Math.PI * ((c - 31) / 30))));
        }
    }

    CoHt = [];
    for (var i = 0; i < 360; i++) {
        if (i < 58 || i > 250) {
            CoHt.push(0);
        } else {
            var tau = (i - 58) / 56;
            CoHt.push(-25 * tau * tau * Math.exp(2 * (1 - tau)));
        }
    }
}

function MakeTimeStr() {
    var sec = Math.max(0, Math.floor(CaseTimeInSec || 0));
    var hh = Math.floor(sec / 3600);
    var mm = Math.floor((sec % 3600) / 60);
    var ss = sec % 60;
    return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}


// 3. NUMERIC MONITOR + HEADER REFRESH


function IsBreathDataValid() {
    return !(UserConnectedFlag && SimState && SimState.resp && SimState.resp.agmExpiredValid === false);
}

function RefreshAgmDisplay() {
    $("tableAgm").show();
    var faultGasOff = (typeof HasCircuitFault === "function") && (HasCircuitFault("sampleLineOccluded") || HasCircuitFault("waterTrapFull"));
    var expValid = IsBreathDataValid() && !faultGasOff;
    $("txtEtCO2").innerHTML = expValid ? PrpEtCO2.toFixed(0) : "--";
    var fiCo2Val = (typeof SimState !== "undefined" && SimState && SimState.gas && typeof SimState.gas.fiCo2 === "number") ? SimState.gas.fiCo2 : 0;
    $("txtEtCO2").title = expValid ? ("EtCO2 " + PrpEtCO2.toFixed(0) + " / FiCO2 " + fiCo2Val.toFixed(0) + " mmHg") : "";
    $("txtI-O2").innerHTML = (UserConnectedFlag && !faultGasOff && typeof PrpFiO2 === "number") ? PrpFiO2.toFixed(0) : "--";
    $("txtI-Vap").innerHTML = (UserConnectedFlag && !faultGasOff && typeof PrpFiAgt === "number") ? PrpFiAgt.toFixed(1) : "--";
    $("txtE-O2").innerHTML = expValid ? PrpFeO2.toFixed(0) : "--";
    $("txtE-Vap").innerHTML = expValid ? PrpFeAgt.toFixed(1) : "--";

    var tmpMacAgent = PrpAlvDes / 8.0 + PrpAlvIso / 1.1 + PrpAlvSev / 2.0 +
                      (PrpAlvEnf || 0) / 1.68 + (PrpAlvHal || 0) / 0.75;
    $("txtMac").innerHTML = expValid ? PrpMac.toFixed(2) : "--";
    $("txtMac").title = expValid ? ("Agent only: " + tmpMacAgent.toFixed(2)) : "";

    var macColor = "#FFFFFF";
    if (expValid) {
        if (PrpAlvSev > 0.05 || (UserVaporizerStr == "Sevoflurane" && UserVaporizerAmount > 0)) { macColor = "#FFE600"; }
        else if (PrpAlvDes > 0.1 || (UserVaporizerStr == "Desflurane" && UserVaporizerAmount > 0)) { macColor = "#38BDF8"; }
        else if (PrpAlvIso > 0.05 || (UserVaporizerStr == "Isoflurane" && UserVaporizerAmount > 0)) { macColor = "#C084FC"; }
        else if (PrpAlvEnf > 0.05 || (UserVaporizerStr == "Enflurane" && UserVaporizerAmount > 0)) { macColor = "#FB923C"; }
        else if (PrpAlvHal > 0.05 || (UserVaporizerStr == "Halothane" && UserVaporizerAmount > 0)) { macColor = "#F87171"; }
        else if (PrpAlvN2O > 5) { macColor = "#60A5FA"; }
    }
    $("txtMac").style.color = macColor;
}

function RefreshSpiroDisplay() {
    var expValid = IsBreathDataValid();
    $("lblPip").show();
    $("lblPeep").show();
    $("txtPip").innerHTML = expValid ? PrpMonPip.toFixed(0) : "--";
    $("txtPeep").innerHTML = expValid ? PrpMonPeep.toFixed(0) : "--";
    $("lblTv").show();
    $("lblRr").show();
    $("txtTv").innerHTML = expValid ? PrpMonTv.toFixed(0) : "--";
    $("txtRr").innerHTML = expValid ? PrpMonRr.toFixed(0) : "--";
}

function SyncExamModeVisibility() {
    var scoreEl = $("txtScore");
    var menuExam = $("menuExamMode");
    var examOn = Boolean(SimState && SimState.ui && SimState.ui.examMode);
    if (scoreEl) {
        scoreEl.style.display = (examOn && UserCaseRunning) ? "inline-block" : "none";
        if (CurrentCase) {
            scoreEl.textContent = "Score: " + Score + " / " + CurrentCase.possiblePoints;
        }
    }
    if (menuExam) {
        menuExam.textContent = examOn ? "Exam Mode: On" : "Exam Mode: Off";
    }
}

function UpdateNumberDisplay() {
    if (!CurrentCase || !CurrentState) return;
    var monState = EnsureMonitorDisplayState();

    var forceAll = (
        CaseTimeInSec === 0 ||
        CaseTimeInSec < MonNextSpo2Time - 5 ||
        (monState && (monState.lastNumberTime === undefined || CaseTimeInSec < monState.lastNumberTime))
    );
    if (monState) { monState.lastNumberTime = CaseTimeInSec; }

    if (forceAll) {
        MonNextSpo2Time = 0;
        MonNextAgmTime = 0;
        MonNextSpiroTime = 0;
        MonNextStTime = 0;
        MonNextTempTime = 0;
        MonLastConnected = null;
    }

    var isPaused = (typeof IsSimPaused === "function" && IsSimPaused());
    if (typeof UpdateTimeBtnDisplay === "function") {
        UpdateTimeBtnDisplay(MakeTimeStr(), isPaused);
    }
    SyncExamModeVisibility();

    var pauseEl = $("pBreathPauseMsg");
    if (pauseEl) {
        if (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0) {
            pauseEl.textContent = "Ventilation & fresh-gas flow paused (" + Math.ceil(UserVentPausedSec) + "s remaining).";
        } else if (pauseEl.getClientRects().length > 0 && typeof ShowBreathingScreen === "function") {
            ShowBreathingScreen();
        }
    }

    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var arr = (typeof DynamicArrhythmia !== "undefined" && DynamicArrhythmia) ? DynamicArrhythmia : null;
    var curRhythm = CurrentState.rhythm || "Sinus1";
    var isPea = Boolean(hemo && hemo.peaActive && !hemo.dead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && curRhythm === "Vtach3" && !hemo.dead);
    var isDead = Boolean(hemo && hemo.dead);
    var isPauseWindow = Boolean(!isDead && ((arr && arr.pauseActive) || (hemo && hemo.adenosinePauseSec > 0 && hemo.adenosinePauseSec < 4.5)) && curRhythm !== "Asystole1" && curRhythm !== "Vfib2");

    var faultEcgOff = (typeof HasCircuitFault === "function") && HasCircuitFault("ecgLeadsOff");
    var faultSpo2Off = (typeof HasCircuitFault === "function") && HasCircuitFault("spo2SensorOff");
    var faultTempOff = (typeof HasCircuitFault === "function") && HasCircuitFault("tempProbeUnplugged");
    var faultGasOff = (typeof HasCircuitFault === "function") && (HasCircuitFault("sampleLineOccluded") || HasCircuitFault("waterTrapFull"));

    if (faultEcgOff) {
        $("txtHr").innerHTML = "---";
        $("txtII").innerHTML = "II --";
        $("txtV5").innerHTML = "V5 --";
    } else {
        if (isDead || curRhythm === "Asystole1" || curRhythm === "Vfib2") {
            $("txtHr").innerHTML = "0";
        } else if (isPauseWindow) {
            $("txtHr").innerHTML = "---";
        } else if (forceAll || PddHr < 15) {
            $("txtHr").innerHTML = PddHr.toFixed(0);
        }
        if (forceAll || CaseTimeInSec >= MonNextStTime) {
            $("txtII").innerHTML = "II " + CurrentState.stSegII.toFixed(1);
            $("txtV5").innerHTML = "V5 " + CurrentState.stSegV5.toFixed(1);
            MonNextStTime = CaseTimeInSec + 5;
        }
    }
    $("btnPlaySound").hide();

    if (UserMonitorDisplayStr == "nbp") {
        if (UserNbpInterval === 0 || UserNbpModeStr != "waiting") {
            $("txtMin").innerHTML = "";
        } else if (NbpTimer < 2) {
            NbpTimer = Math.round(UserNbpInterval * 60);
            UserNbpModeStr = "inflating";
            $("txtMin").innerHTML = "";
            NbpM = 0;
        } else {
            NbpTimer -= 1;
            var nbpMin = Math.floor(NbpTimer / 60);
            var nbpSec = Math.floor(NbpTimer % 60);
            $("txtMin").innerHTML = nbpMin + ":" + (nbpSec < 10 ? "0" : "") + nbpSec;
        }

        if (UserNbpModeStr == "inflating") {
            if (NbpM > 0) { NbpM = 0; }
            NbpM -= 16;
            $("txtM").innerHTML = "Cuff  " + (-NbpM);
            if (-NbpM > Math.max(100, PddAbpS + 20)) { UserNbpModeStr = "deflating"; }
        } else if (UserNbpModeStr == "deflating") {
            NbpM += 8;
            if (-NbpM < Math.max(24, PddAbpD - 20)) {
                UserNbpModeStr = "waiting";
                NbpS = Math.round(PddAbpS + (8 * Math.random() - 4));
                NbpD = Math.round(PddAbpD + (4 * Math.random() - 2));
                NbpD = Math.max(0, Math.min(NbpD, NbpS));
                NbpM = Math.max(0, Math.round((NbpS + 2 * NbpD) / 3));
                if (isDead || ((isPea || isPulselessVt) && !UserDoingCprFlag) || NbpS < 28 || (NbpS - NbpD) < 5) {
                    $("txtS-D").innerHTML = "====";
                    $("txtM").innerHTML = "";
                } else {
                    $("txtS-D").innerHTML = NbpS.toFixed(0) + " / " + NbpD.toFixed(0);
                    $("txtM").innerHTML = NbpM.toFixed(0);
                    if (typeof RecordBpPoint === "function") { RecordBpPoint(NbpS, NbpD); }
                }
            } else {
                $("txtM").innerHTML = "Cuff  " + (-NbpM);
            }
        }
        $("txtS-D").show();
        $("txtM").show();
        $("txtMin").show();
    } else if (UserMonitorDisplayStr == "abp") {
        var abpAl = (typeof SimState !== "undefined" && SimState) ? SimState.alarms : null;
        var abpConfirmed = Boolean(abpAl && abpAl.abpNoPulseConfirmed);
        var abpRawNoPulse = Boolean(
            !UserDoingCprFlag && (
                isPea ||
                isPulselessVt ||
                curRhythm === "Asystole1" ||
                curRhythm === "Vfib2" ||
                PddAbpM < 25 ||
                (PddAbpS - PddAbpD) < 5
            )
        );
        if (isDead || (abpRawNoPulse && abpConfirmed)) {
            $("txtS-D").innerHTML = "---/---";
            $("txtM").innerHTML = "---";
        }
    }

    if (faultSpo2Off) {
        $("txtSpo2Sat").innerHTML = "---";
        $("txtSpo2Hr").innerHTML = "Rate ---";
        $("txtSpo2signal").innerHTML = "";
    } else if (forceAll || CaseTimeInSec >= MonNextSpo2Time) {
        var rhythm = CurrentState.rhythm || "Sinus1";
        var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || PddHr < 11);
        var spAl = (typeof SimState !== "undefined" && SimState) ? SimState.alarms : null;
        var spo2Confirmed = Boolean(spAl && spAl.spo2NoPerfConfirmed);
        var spo2Empty = (!$("txtSpo2Sat") || $("txtSpo2Sat").textContent.trim() === "");
        if (isDead) {
            $("txtSpo2Sat").innerHTML = "---";
            $("txtSpo2Hr").innerHTML = "Rate ---";
            $("txtSpo2signal").innerHTML = "";
        } else if (isArrest && UserDoingCprFlag) {
            $("txtSpo2Sat").innerHTML = PrpSpO2.toFixed(0);
            $("txtSpo2Hr").innerHTML = "Rate 100";
            $("txtSpo2signal").innerHTML = "*";
        } else if (CurrentState.spSignal > 0 && !isArrest) {
            $("txtSpo2Sat").innerHTML = PrpSpO2.toFixed(0);
            $("txtSpo2Hr").innerHTML = "Rate " + PddSpRate.toFixed(0);
            $("txtSpo2signal").innerHTML = "*".repeat(Math.max(1, Math.min(3, CurrentState.spSignal)));
        } else if (spo2Confirmed || spo2Empty) {
            $("txtSpo2Sat").innerHTML = "---";
            $("txtSpo2Hr").innerHTML = "Rate ---";
            $("txtSpo2signal").innerHTML = "";
        }
        MonNextSpo2Time = CaseTimeInSec + 2 + Math.floor(Math.random() * 2);
    }

    var connChanged = (UserConnectedFlag !== MonLastConnected);
    var isBreathing = (UserConnectedFlag && PrpMonRr > 0 && PrpMonTv > 0);
    var curExpValid = IsBreathDataValid();
    var expValidChanged = (monState && (monState.lastExpValid !== curExpValid || monState.lastFaultGasOff !== faultGasOff));
    if (monState) {
        monState.lastExpValid = curExpValid;
        monState.lastFaultGasOff = faultGasOff;
    }

    if (forceAll || connChanged || expValidChanged || (!isBreathing && CaseTimeInSec >= MonNextAgmTime)) {
        RefreshAgmDisplay();
        MonNextAgmTime = CaseTimeInSec + 4;
    }
    if (forceAll || connChanged || expValidChanged || (!isBreathing && CaseTimeInSec >= MonNextSpiroTime)) {
        RefreshSpiroDisplay();
        MonNextSpiroTime = CaseTimeInSec + 3;
    }
    MonLastConnected = UserConnectedFlag;

    var lastShownTemp = parseFloat($("txtTemperature").innerHTML);
    if (faultTempOff) {
        $("txtTemperature").show();
        $("txtTemperature").innerHTML = "--.-";
    } else if (forceAll || CaseTimeInSec >= MonNextTempTime || isNaN(lastShownTemp) || Math.abs(PrpTemperature - lastShownTemp) >= 0.2) {
        $("txtTemperature").show();
        $("txtTemperature").innerHTML = PrpTemperature.toFixed(1);
        MonNextTempTime = CaseTimeInSec + 12;
    }
    if (typeof RefreshCeCpStrip === "function" && SimState && SimState.ui && SimState.ui.activeTab === "drugs" && SimState.drugs && SimState.drugs.ceStripOpen) {
        RefreshCeCpStrip();
    }
}


// 4. CANVAS SCALING, SCROLLING + CUSTOM SELECT WIDGETS


function MakeSharpContext(id) {
    var c = $(id);
    var uiScale = (typeof CurrentUiScale === "number" && CurrentUiScale > 0) ? CurrentUiScale : 1;
    var dpr = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * uiScale));
    var w = c.width;
    var h = c.height;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    var ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    return ctx;
}

function CreateScroller(wrapper) {
    var el = $(wrapper);
    if (el) { el.classList.add("desktopScroll"); }
}
function RefreshScroller() {}

function FitSimulatorToViewport() {
    var el = $("divFullScreen");
    if (!el) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = window.innerHeight || document.documentElement.clientHeight || 580;
    var sx = (vw - 24) / 1024;
    var sy = (vh - 24) / 580;
    CurrentUiScale = Math.max(0.65, Math.min(2.2, Math.min(sx, sy)));
    el.style.transformOrigin = "center center";
    el.style.transform = "scale(" + CurrentUiScale.toFixed(4) + ")";
    if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.SyncSize === "function") {
        MonitorGl.SyncSize();
    }
}

function EnableWheelScrub(selId) {
    var el = $(selId);
    if (!el) return;
    var target = (el.parentElement && el.parentElement.id && el.parentElement.id.indexOf("div") === 0) ? el.parentElement : el;
    target.addEventListener("wheel", function (e) {
        if (el.disabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.deltaY === 0) return;
        var dir = (e.deltaY < 0) ? 1 : -1;
        var nextIdx = el.selectedIndex + dir;
        while (nextIdx >= 0 && nextIdx < el.options.length && el.options[nextIdx].disabled) {
            nextIdx += dir;
        }
        if (nextIdx >= 0 && nextIdx < el.options.length) {
            el.selectedIndex = nextIdx;
            el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (window.scrollY !== 0 || window.scrollX !== 0) {
            window.scrollTo(0, 0);
        }
    }, { passive: false });
}

function InitCustomSelects() {
    var activeSelect = null;
    var activeAnchor = null;
    var popup = null;

    function closePopup() {
        if (popup && popup.parentNode) { popup.parentNode.removeChild(popup); }
        if (activeAnchor && activeAnchor.classList) activeAnchor.classList.remove("open");
        popup = null;
        activeSelect = null;
        activeAnchor = null;
    }

    function openPopup(sel, anchorEl) {
        closePopup();
        if (!sel || !sel.options || sel.options.length === 0) return;
        activeSelect = sel;
        activeAnchor = anchorEl || sel;
        if (anchorEl && anchorEl.classList) anchorEl.classList.add("open");

        popup = document.createElement("div");
        popup.id = "customSelectPopup";

        var showDrugIso = (sel.id === "selDrugList" || sel.classList.contains("qe-drug-sel"));

        for (var i = 0; i < sel.options.length; i++) {
            (function (idx) {
                var isDisabled = !!sel.options[idx].disabled;
                var isPlaceholder = (sel.id === "selDrugList" && (sel.options[idx].value === "0" || idx === 0));
                var hasIso = (showDrugIso && !isPlaceholder && typeof BuildIsoStyleInfo === "function");
                var opt = document.createElement("div");
                opt.className = "csp-opt" + (idx === sel.selectedIndex ? " selected" : "") + (isDisabled ? " disabled" : "") + (hasIso ? " csp-opt-iso" : "");
                if (isDisabled) {
                    opt.style.opacity = "0.45";
                    opt.style.cursor = "default";
                }
                if (hasIso) {
                    var isoInfo = BuildIsoStyleInfo(sel.options[idx].text);
                    var sw = document.createElement("span");
                    sw.className = "csp-iso-swatch";
                    sw.style.backgroundColor = isoInfo.swatchBgColor;
                    sw.style.backgroundImage = isoInfo.swatchBgImage;
                    var txtSpan = document.createElement("span");
                    txtSpan.className = "csp-opt-txt";
                    txtSpan.textContent = sel.options[idx].text;
                    opt.appendChild(sw);
                    opt.appendChild(txtSpan);
                } else {
                    opt.textContent = sel.options[idx].text;
                }
                opt.addEventListener("mouseenter", function () {
                    if (isDisabled) return;
                    var prev = popup.querySelector(".csp-opt.selected");
                    if (prev) prev.classList.remove("selected");
                    opt.classList.add("selected");
                });
                opt.addEventListener("mousedown", function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isDisabled) return;
                    var changed = (sel.selectedIndex !== idx);
                    var targetAnchor = activeAnchor;
                    sel.selectedIndex = idx;
                    if (targetAnchor && targetAnchor.querySelector) {
                        var lbl = targetAnchor.querySelector(".cst-label");
                        if (lbl) lbl.textContent = sel.options[idx].text;
                    }
                    closePopup();
                    if (changed) {
                        sel.dispatchEvent(new Event("change", { bubbles: true }));
                    }
                });
                popup.appendChild(opt);
            })(i);
        }

        var typoSrc = (activeAnchor && activeAnchor.querySelector && activeAnchor.querySelector(".cst-label")) || activeAnchor || sel;
        if (window.getComputedStyle && typoSrc) {
            var cs = window.getComputedStyle(typoSrc);
            if (cs) {
                popup.style.fontSize = cs.fontSize;
                popup.style.fontFamily = cs.fontFamily;
                popup.style.fontWeight = cs.fontWeight;
            }
        }
        popup.style.width = "max-content";
        document.body.appendChild(popup);

        var rect = activeAnchor.getBoundingClientRect();
        var s = CurrentUiScale || 1;
        var baseW = rect.width / s;
        var maxAllowW = Math.max(baseW, (window.innerWidth - 16) / s);
        var popW = (sel.id === "caseList" || sel.id === "selDrugList" || sel.classList.contains("qe-drug-sel"))
            ? Math.max(baseW, Math.ceil(popup.scrollWidth) + 8)
            : baseW;
        popW = Math.min(popW, maxAllowW);
        popup.style.width = popW + "px";

        var spaceBelow = (window.innerHeight - rect.bottom - 8) / s;
        var spaceAbove = (rect.top - 8) / s;
        var maxH = 380;

        if (spaceBelow < 200 && spaceAbove > spaceBelow) {
            popup.style.transformOrigin = "bottom left";
            popup.style.maxHeight = Math.min(maxH, spaceAbove) + "px";
            popup.style.bottom = (window.innerHeight - rect.top + 1) + "px";
            popup.style.top = "auto";
        } else {
            popup.style.transformOrigin = "top left";
            popup.style.maxHeight = Math.min(maxH, Math.max(120, spaceBelow)) + "px";
            popup.style.top = (rect.bottom + 1) + "px";
            popup.style.bottom = "auto";
        }

        popup.style.transform = "scale(" + s.toFixed(4) + ")";
        var left = Math.min(rect.left, window.innerWidth - popW * s - 8);
        popup.style.left = Math.max(8, left) + "px";

        var selEl = popup.querySelector(".csp-opt.selected");
        if (selEl) {
            popup.scrollTop = Math.max(0, selEl.offsetTop - popup.clientHeight / 2 + selEl.offsetHeight / 2);
        }
    }

    document.addEventListener("mousedown", function (e) {
        if (popup && (e.target === popup || popup.contains(e.target))) return;
        var trig = (e.target && e.target.closest) ? e.target.closest(".custom-select-trigger") : null;
        if (trig && e.button === 0 && !trig.disabled) {
            var targetId = trig.getAttribute("data-for");
            var targetSel = targetId ? document.getElementById(targetId) : null;
            if (targetSel && !targetSel.disabled) {
                e.preventDefault();
                if (activeSelect === targetSel) closePopup();
                else openPopup(targetSel, trig);
                return;
            }
        }
        var sel = e.target && e.target.tagName === "SELECT" ? e.target : null;
        if (sel && e.button === 0 && !sel.disabled && !sel.multiple && sel.size <= 1) {
            e.preventDefault();
            if (activeSelect === sel) closePopup();
            else openPopup(sel, sel);
            return;
        }
        closePopup();
    }, true);

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && popup) closePopup();
    });
    window.addEventListener("blur", closePopup);
    window.addEventListener("resize", closePopup);
}


// 5. BOOTSTRAP + WORKSTATION EVENT WIRING


function CloseOverflowMenu() {
    var m = $("divOverflowMenu");
    if (m) m.style.display = "none";
}

/**
 * Initializes the workstation DOM, canvases, machine controls, and WebGL monitor overlay.
 */
function BootAnesthSim() {
    $("divErrorScreen").hide();
    $("divFullScreen").show();
    InitializeHemoWaveforms();
    FitSimulatorToViewport();

    HemoContext = MakeSharpContext("canvasHemo");
    HemoContext.lineWidth = 1.25;
    HemoContext.lineCap = "round";
    HemoContext.lineJoin = "round";

    RespContext = MakeSharpContext("canvasResp");
    RespContext.strokeStyle = "#7CE8FF";
    RespContext.lineWidth = 1.25;
    RespContext.lineCap = "round";
    RespContext.lineJoin = "round";

    // Header actions
    $("btnTime").observe("click", ClickBtnTime);
    $("btnCaseHelp").observe("click", function () {
        if (typeof ToggleOverlay === "function") ToggleOverlay("help");
    });
    $("btnResuscitate").observe("click", function () {
        if (typeof ToggleOverlay === "function") ToggleOverlay("resus");
    });

    // Overflow Menu
    var btnOverflow = $("btnOverflowMenu");
    var overflowMenu = $("divOverflowMenu");
    if (btnOverflow && overflowMenu) {
        btnOverflow.observe("click", function (e) {
            if (e) e.stopPropagation();
            var isOpen = (overflowMenu.style.display === "none");
            if (isOpen) {
                var po = $("divPauseOverlay");
                var pausedNow = Boolean(po && po.style.display !== "none");
                if ($("menuNewCase")) $("menuNewCase").disabled = pausedNow;
                if ($("menuCareerLogbook")) $("menuCareerLogbook").disabled = pausedNow;
                if ($("menuDebriefCase")) $("menuDebriefCase").disabled = pausedNow;
            }
            overflowMenu.style.display = isOpen ? "flex" : "none";
        });
        document.addEventListener("click", function (e) {
            if (overflowMenu.style.display !== "none" && !overflowMenu.contains(e.target) && e.target !== btnOverflow) {
                overflowMenu.style.display = "none";
            }
        });
    }

    if ($("menuNewCase")) {
        $("menuNewCase").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (UserCaseRunning && (!CurrentState || CurrentState.finalState === 0)) {
                if (typeof OpenOverlay === "function") OpenOverlay("newcase");
            } else {
                ClickBtnStartNewCase();
            }
        });
    }
    if ($("menuExamMode")) {
        $("menuExamMode").observe("click", function () {
            CloseOverflowMenu();
            if (SimState && SimState.ui) {
                SimState.ui.examMode = !SimState.ui.examMode;
                SyncExamModeVisibility();
            }
        });
    }
    if ($("menuSpo2Tone")) {
        $("menuSpo2Tone").observe("click", function () {
            CloseOverflowMenu();
            PlaySound();
        });
    }
    if ($("menuCareerLogbook")) {
        $("menuCareerLogbook").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (typeof OpenOverlay === "function") OpenOverlay("logbook");
        });
    }
    if ($("menuDebriefCase")) {
        $("menuDebriefCase").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (UserCaseRunning && typeof ShowDebriefOverlay === "function") {
                ShowDebriefOverlay();
            }
        });
    }

    // 4 Workflow Tabs
    [["tabAirway", "airway"], ["tabDrugs", "drugs"], ["tabChart", "chart"], ["tabOr", "or"]].forEach(function (pair) {
        var btn = $(pair[0]);
        if (btn) {
            btn.observe("click", function () {
                if (btn.disabled) return;
                if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab(pair[1]);
            });
        }
    });

    // Quick Dock View Log + Bag button
    if ($("btnDockViewLog")) {
        $("btnDockViewLog").observe("click", function () {
            if (!UserCaseRunning) return;
            if (typeof CloseOverlay === "function") CloseOverlay();
            if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab("chart", "log");
        });
    }
    if ($("btnQuickBag")) {
        $("btnQuickBag").observe("click", function () {
            if (!UserCaseRunning || UserBreathModeStr !== "bagControl") return;
            UserManualBreathPending = true;
            CaseLogStr2 += "Manual bag breath delivered.\n";
            if (typeof RecordEvent === "function") RecordEvent("Bag Breath", "vent");
        });
    }
    if ($("btnEditQuickMeds")) {
        $("btnEditQuickMeds").observe("click", function () {
            if (typeof ToggleQuickEditPopover === "function") ToggleQuickEditPopover();
        });
    }

    // Monitor + Gas Controls
    $("btnGo").observe("click", GoNbp);
    $("selNbpInterval").observe("change", SetNbpInterval);
    UserNbpInterval = parseFloat($("selNbpInterval").value) || 0;
    NbpTimer = Math.round(UserNbpInterval * 60);

    $("btnPlaySound").observe("click", PlaySound);
    if ($("btnHeaderTone")) { $("btnHeaderTone").observe("click", PlaySound); }
    if ($("btnAudioPause")) { $("btnAudioPause").observe("click", AcknowledgeAlarms); }
    SyncToneUiLabels();

    InitA500GasMixer();

    CreateDropListVapAmount($("divVaporizer"));
    $("selVapAmount").observe("change", SetVapAmount);
    $("selVaporizer").observe("change", ChangeVaporizer);
    ChangeVaporizer();

    EnableWheelScrub("selSetO2");
    EnableWheelScrub("selTotalFgf");
    EnableWheelScrub("selVapAmount");
    InitCustomSelects();

    $("btnPlaySound").hide();
    ["pointerdown", "pointerup", "click", "keydown"].forEach(function (evtName) {
        document.addEventListener(evtName, function () {
            if (typeof IsSimPaused === "function" && IsSimPaused()) return;
            if (typeof EnsureAudioCtx === "function" && (!SynthAudioCtx || SynthAudioCtx.state === "suspended")) {
                EnsureAudioCtx();
            }
        }, true);
    });

    $("btnGo").hide();
    $("selNbpInterval").hide();
    $("btnGo").className = "clsButtonEnabled";

    FitSimulatorToViewport();
    if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.Init === "function") {
        MonitorGl.Init();
    }
    if (typeof SyncAnesthesiaMachineUI === "function") {
        SyncAnesthesiaMachineUI();
    }
    ShowNewCaseScreen();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", BootAnesthSim);
} else {
    BootAnesthSim();
}

window.addEventListener("load", FitSimulatorToViewport);
window.addEventListener("resize", FitSimulatorToViewport);
