// Planner: pure planning helpers (Operations Research) for the "Planner (beta)" area. See plan.md.
//
// Rules for this file:
//   * Pure functions only: no DOM, no Supabase, no network, no globals other than `Planner`.
//     Everything here runs in the browser on the user's own data, so nothing leaves the device.
//   * Deterministic: anything random takes a seeded RNG (createRng), so results can be tested.
//   * Loaded with <script src="./planner.js"> before the main page script. If it fails to load,
//     the page keeps working and the Planner area simply stays hidden.
(function (root) {
    'use strict';

    const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

    // ---------------------------------------------------------------- months ('YYYY-MM')

    function isMonth(value) {
        return typeof value === 'string' && MONTH_RE.test(value);
    }

    /** 'YYYY-MM' -> months since year 0 (so differences are month counts). */
    function monthIndex(month) {
        if (!isMonth(month)) throw new Error('Invalid month: ' + month);
        const [y, m] = month.split('-').map(Number);
        return y * 12 + (m - 1);
    }

    function monthFromIndex(index) {
        if (!Number.isInteger(index) || index < 0) throw new Error('Invalid month index: ' + index);
        return Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0');
    }

    /** Number of months from `from` to `to` (negative when `to` is earlier). */
    function monthsBetween(from, to) {
        return monthIndex(to) - monthIndex(from);
    }

    function addMonths(month, n) {
        return monthFromIndex(monthIndex(month) + n);
    }

    /** Local calendar month of a Date as 'YYYY-MM'. */
    function monthOf(date) {
        return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
    }

    // ---------------------------------------------------------------- random numbers

    /** Seeded pseudo-random generator (mulberry32): returns a function giving floats in [0, 1). */
    function createRng(seed) {
        let a = (Number(seed) >>> 0) || 0x9e3779b9;
        return function () {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // ---------------------------------------------------------------- feature flags

    /**
     * Combines the default flags with a `?beta=flagA,flagB` override from the page URL.
     * Only known flag names are accepted; anything else is ignored. The override lasts for that page
     * load only, so the owner can try a feature in production before it is switched on for everyone.
     */
    function resolveFeatures(defaults, search) {
        const features = Object.assign({}, defaults);
        let beta = null;
        try {
            beta = new URLSearchParams(String(search || '')).get('beta');
        } catch (e) {
            beta = null;
        }
        if (!beta) return features;
        beta.slice(0, 500).split(',').forEach(function (raw) {
            const name = raw.trim();
            if (Object.prototype.hasOwnProperty.call(defaults, name)) features[name] = true;
        });
        return features;
    }

    /** True when at least one of the given flags is on. */
    function anyEnabled(features, names) {
        return names.some(function (name) { return features[name] === true; });
    }

    root.Planner = Object.freeze({
        version: 1,
        isMonth: isMonth,
        monthIndex: monthIndex,
        monthFromIndex: monthFromIndex,
        monthsBetween: monthsBetween,
        addMonths: addMonths,
        monthOf: monthOf,
        createRng: createRng,
        resolveFeatures: resolveFeatures,
        anyEnabled: anyEnabled
    });
})(typeof window !== 'undefined' ? window : globalThis);
