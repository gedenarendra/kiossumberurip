'use strict';

/** Meta response wajib untuk data demonstrasi (kontrak DS → fullstack). */
function syntheticMeta(extra = {}) {
  return {
    data_source: 'synthetic',
    disclaimer:
      'Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip.',
    ...extra,
  };
}

module.exports = { syntheticMeta };
