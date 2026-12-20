"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../tools/svgpath.js");
const { cleanSvg } = require("../tools/clean-outlines.js");

const abs = (d) => P.stringify(P.toAbsolute(P.parse(d)));
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);

describe("svgpath", () => {
  test("relative commands become absolute", () => {
    assert.equal(abs("m10,20l5-5h3v-2z"), "M10 20L15 15L18 15L18 13Z");
  });

  test("extra pairs after a move are line-tos", () => {
    assert.equal(abs("M0 0 10 0 10 10z"), "M0 0L10 0L10 10Z");
    assert.equal(abs("m5 5 1 1"), "M5 5L6 6");
  });

  test("numbers written without separators (Illustrator style)", () => {
    assert.equal(abs("M1.5.5l-.25-1e1"), "M1.5 0.5L1.25 -9.5");
  });

  test("smooth curves mirror the previous control point", () => {
    assert.equal(abs("M0 0C0 10 10 10 10 0S20-10 20 0"), "M0 0C0 10 10 10 10 0C10 -10 20 -10 20 0");
    assert.equal(abs("M0 0Q5 10 10 0T20 0"), "M0 0Q5 10 10 0Q15 -10 20 0");
  });

  test("after Z, relative commands start from the subpath start", () => {
    assert.equal(abs("M10 10l5 0l0 5zl1 1"), "M10 10L15 10L15 15ZL11 11");
  });

  test("arc flags can be packed together", () => {
    assert.deepEqual(P.parse("a5 5 0 011 1".replace(/^/, "M0 0"))[1].a, [5, 5, 0, 0, 1, 1, 1]);
  });

  test("bad path data is reported, not ignored", () => {
    assert.throws(() => P.parse("10 10"), /start with a command/);
    assert.throws(() => P.parse("M10"), /multiple of 2/);
    assert.throws(() => P.parse("M1 1 x"), /Unexpected/);
  });

  test("bounding box includes curve bulges, not just end points", () => {
    const b = P.bbox(P.toAbsolute(P.parse("M0 0C0 40 100 40 100 0Z")));
    near(b.x, 0, "x"); near(b.w, 100, "w"); near(b.h, 30, "h"); // a cubic with these handles peaks at 0.75 x 40
  });

  test("transform scales then moves", () => {
    const t = P.transform(P.toAbsolute(P.parse("M10 10L20 30")), 2, 5, -5);
    assert.equal(P.stringify(t), "M25 15L45 55");
  });

  test("polygon points become a closed path", () => {
    assert.equal(P.stringify(P.fromPoints("1,2 3,4 5,6", true)), "M1 2L3 4L5 6Z");
  });
});

const svg = (body, extra = "") => `<?xml version="1.0"?><!-- Generator: Adobe Illustrator --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" style="enable-background:new 0 0 400 400;"${extra}>${body}</svg>`;
const SQUARE = 'M100 100L300 100L300 300L100 300Z';

describe("cleanSvg", () => {
  test("output is one bare path in a 400 x 400 box", () => {
    const r = cleanSvg(svg(`<g id="Layer_1"></g><g id="Layer_4"><g><path d="${SQUARE}"/></g></g>`));
    assert.equal(r.svg, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><path d="${SQUARE}"/></svg>\n`);
    assert.equal(r.notes.kept, 1);
  });

  test("white shapes, rects, lines and hidden layers are dropped", () => {
    const r = cleanSvg(svg(
      `<path d="${SQUARE}"/>` +
      `<path style="fill:#FFFFFF;" d="M150 150L160 150L160 160Z"/>` +
      `<polygon fill="white" points="1,1 2,2 3,1"/>` +
      `<rect x="300" y="370" width="1.5" height="6.7"/>` +
      `<line x1="0" y1="0" x2="10" y2="10"/>` +
      `<g style="display:none;"><g style="display:inline;"><path d="M0 0L5 5L0 5Z"/></g></g>`));
    assert.deepEqual({ ...r.notes, usedHidden: undefined }, { hidden: 1, white: 2, rect: 1, line: 1, other: 0, kept: 1, usedHidden: undefined });
    assert.ok(r.svg.includes(`d="${SQUARE}"`));
  });

  test("styles from a <style> block count (hidden class, white class)", () => {
    const r = cleanSvg(svg(
      `<defs><style>.st0 { fill: #fff; } .st1 { display: none; }</style></defs>` +
      `<g class="st1"><path d="M0 0L9 9L0 9Z"/></g>` +
      `<g><path class="st0" d="M0 0V400H400V0Z"/><path d="${SQUARE}"/></g>`));
    assert.equal(r.notes.hidden, 1);
    assert.equal(r.notes.white, 1);
    assert.ok(r.svg.includes(`d="${SQUARE}"`));
  });

  test("a white fill on a group is inherited by its shapes", () => {
    const r = cleanSvg(svg(`<g fill="#ffffff"><path d="M0 0L9 9L0 9Z"/></g><path d="${SQUARE}"/>`));
    assert.equal(r.notes.white, 1);
  });

  test("several dark shapes are merged into one path", () => {
    const r = cleanSvg(svg(`<path d="M100 100h10v10z"/><polygon points="200,200 210,200 210,210"/>`));
    assert.equal(r.notes.kept, 2);
    assert.equal((r.svg.match(/<path/g) || []).length, 1);
    assert.ok(r.svg.includes('d="M100 100L110 100L110 110ZM200 200L210 200L210 210Z"'));
  });

  test("if nothing is visible, a hidden layer is used and flagged", () => {
    const r = cleanSvg(svg(`<g style="display:none;"><g style="display:inline;"><path d="${SQUARE}"/></g></g>`));
    assert.equal(r.notes.usedHidden, true);
    assert.ok(r.svg.includes(`d="${SQUARE}"`));
  });

  test("files it can't tidy say why", () => {
    assert.throws(() => cleanSvg(svg(`<path fill="#fff" d="${SQUARE}"/>`)), /No hull shape/);
    assert.throws(() => cleanSvg(svg(`<path d="${SQUARE}"/>`).replace("0 0 400 400", "0 0 500 500")), /viewBox/);
    assert.throws(() => cleanSvg(svg(`<g transform="scale(2)"><path d="${SQUARE}"/></g>`)), /transform/);
    assert.throws(() => cleanSvg(svg(`<g><path d="${SQUARE}"/>`)), /does not match <g>/);
    assert.throws(() => cleanSvg(`<svg viewBox="0 0 400 400"><path d="${SQUARE}"/>`), /never closed/);
  });

  test("--fit scales the ship to fill the box with the margin, centred", () => {
    const r = cleanSvg(svg(`<path d="M50 100L150 100L150 150L50 150Z"/>`), { fit: true, margin: 20 });
    // 100 x 50 shape -> 360 x 180, centred in 400 x 400
    near(r.box.x, 20, "left"); near(r.box.w, 360, "width");
    near(r.box.y, 110, "top"); near(r.box.h, 180, "height");
  });
});
