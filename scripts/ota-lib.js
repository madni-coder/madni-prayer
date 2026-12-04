// Shared OTA helpers. Self-check: `node scripts/ota-lib.js`
const path = require("node:path");

// Top-level folders of out/ that never go into an OTA bundle. They are large,
// rarely change, and stay inside the store binary — the hot-update plugin
// serves any file missing from the bundle from the binary instead.
const OTA_EXCLUDED_DIRS = new Set(["quran-pdfs", "pdfjs", "exam", "admin", "login"]);

/** Should `rel` (path relative to out/) be part of the OTA bundle? */
function otaFileFilter(rel) {
    if (rel === "") return true;
    if (OTA_EXCLUDED_DIRS.has(rel.split(path.sep)[0])) return false;
    return !rel.toLowerCase().endsWith(".pdf");
}

const parse = (v) => String(v).split("-")[0].split(".").map((n) => parseInt(n, 10) || 0);

/** Compare plain x.y.z versions: -1 / 0 / 1. */
function semverCmp(a, b) {
    const [x, y] = [parse(a), parse(b)];
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1;
    return 0;
}

const bumpPatch = (v) => {
    const [a, b, c] = parse(v);
    return `${a || 0}.${b || 0}.${(c || 0) + 1}`;
};

module.exports = { otaFileFilter, semverCmp, bumpPatch };

if (require.main === module) {
    const assert = require("node:assert");
    assert.equal(semverCmp("9.1.10", "9.1.9"), 1);
    assert.equal(semverCmp("9.1.0", "9.1.0"), 0);
    assert.equal(semverCmp("9.0.9", "9.1.0"), -1);
    assert.equal(semverCmp("10.0.0", "9.9.9"), 1);
    assert.equal(bumpPatch("9.1.0"), "9.1.1");
    assert.equal(bumpPatch("9.1.9"), "9.1.10");
    assert.equal(otaFileFilter(""), true);
    assert.equal(otaFileFilter("index.html"), true);
    assert.equal(otaFileFilter(path.join("_next", "static", "a.js")), true);
    assert.equal(otaFileFilter(path.join("quran-pdfs", "para-1.pdf")), false);
    assert.equal(otaFileFilter("pdfjs"), false);
    assert.equal(otaFileFilter(path.join("admin", "index.html")), false);
    assert.equal(otaFileFilter("girls.PDF"), false);
    assert.equal(otaFileFilter(path.join("exam", "e1.jpeg")), false);
    console.log("ota-lib: all checks passed");
}
