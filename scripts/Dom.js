"use strict";

function $(id) {
    return (typeof id === "string") ? document.getElementById(id) : id;
}

if (!Element.prototype.observe) {
    Element.prototype.observe = function (eventName, handler) {
        this.addEventListener(eventName, handler);
        return this;
    };
    Element.prototype.hide = function () {
        this.style.display = "none";
        return this;
    };
    Element.prototype.show = function () {
        this.style.display = "";
        return this;
    };
    Element.prototype.visible = function () {
        return this.style.display !== "none" && window.getComputedStyle(this).display !== "none";
    };
    Element.prototype.addClassName = function (cls) {
        this.classList.add(cls);
        return this;
    };
}