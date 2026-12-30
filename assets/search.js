// Shared search helpers for the header suggestion overlay and the /search/
// page. Loaded as a plain script (assets are passthrough-copied); exposes
// window.KokkenSearch. parsing: a quoted query is treated as a whole-word
// search, anything else is a substring match.
(function () {
  function escapeHtml(s) {
    return (s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function parseQuery(q) {
    var whole = false;
    var t = (q || '').trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      whole = true;
      t = t.slice(1, -1).trim();
    }
    return { term: t, wholeWord: whole };
  }
  function contains(text, term, wholeWord) {
    var hay = (text || '');
    if (!term) return false;
    if (!wholeWord) return hay.toLowerCase().includes(term.toLowerCase());
    try {
      var re = new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
      return re.test(hay);
    } catch (_) {
      return hay.toLowerCase().includes(term.toLowerCase());
    }
  }
  function highlight(text, term, wholeWord) {
    var safe = escapeHtml(text || '');
    if (!term) return safe;
    try {
      var esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var pattern = wholeWord ? '(\\b' + esc + '\\b)' : '(' + esc + ')';
      var re = new RegExp(pattern, 'ig');
      return safe.replace(re, '<mark class="bg-yellow-500/30">$1</mark>');
    } catch (_) {
      return safe;
    }
  }
  function snippetAround(text, term, radius, wholeWord) {
    var t = (text || '');
    var idx = -1;
    if (term) {
      if (wholeWord) {
        try {
          var re = new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
          var m = re.exec(t);
          idx = m ? m.index : -1;
        } catch (_) {
          idx = t.toLowerCase().indexOf(term.toLowerCase());
        }
      } else {
        idx = t.toLowerCase().indexOf(term.toLowerCase());
      }
    }
    if (idx < 0) return escapeHtml(t.slice(0, Math.min(120, t.length)));
    var r = radius || 60;
    var start = Math.max(0, idx - r);
    var end = Math.min(t.length, idx + term.length + r);
    var pre = start > 0 ? '…' : '';
    var post = end < t.length ? '…' : '';
    return pre + highlight(t.slice(start, end), term, wholeWord) + post;
  }
  function findContexts(doc, term, wholeWord, radius) {
    var contexts = [];
    var ingList = Array.isArray(doc.ingredients_list) ? doc.ingredients_list : [];
    var ingMatch = ingList.find(function (i) { return contains(i, term, wholeWord); });
    if (ingMatch) contexts.push({ label: 'Ingredient', html: highlight(ingMatch, term, wholeWord) });
    var stepList = Array.isArray(doc.steps_list) ? doc.steps_list : [];
    var stepMatch = stepList.find(function (s) { return contains(s, term, wholeWord); });
    if (stepMatch) contexts.push({ label: 'Step', html: highlight(stepMatch, term, wholeWord) });
    var pairList = Array.isArray(doc.pairings_list) ? doc.pairings_list : [];
    var pairMatch = pairList.find(function (p) { return contains(p, term, wholeWord); });
    if (pairMatch) contexts.push({ label: 'Pairing', html: highlight(pairMatch, term, wholeWord) });
    if (contains(doc.excerpt || '', term, wholeWord)) {
      contexts.push({ label: 'Excerpt', html: snippetAround(doc.excerpt, term, radius || 60, wholeWord) });
    }
    return contexts;
  }
  // Returns the matching docs, highest score first. Ingredients weigh more
  // than steps/pairings, which weigh more than a title or excerpt hit.
  function query(docs, term, wholeWord, limit) {
    var scored = [];
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      var inTitle = contains(doc.title || '', term, wholeWord);
      var inExcerpt = contains(doc.excerpt || '', term, wholeWord);
      var inIngredients = contains(doc.ingredients || '', term, wholeWord);
      var inSteps = contains(doc.steps || '', term, wholeWord);
      var inPairings = contains(doc.pairings || '', term, wholeWord);
      if (inTitle || inExcerpt || inIngredients || inSteps || inPairings) {
        var score = 0;
        if (inIngredients) score += 3;
        if (inSteps) score += 2;
        if (inPairings) score += 2;
        if (inTitle) score += 1;
        if (inExcerpt) score += 1;
        scored.push({ doc: doc, score: score });
      }
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    var out = scored.map(function (x) { return x.doc; });
    return typeof limit === 'number' ? out.slice(0, limit) : out;
  }
  window.KokkenSearch = {
    escapeHtml: escapeHtml,
    parseQuery: parseQuery,
    contains: contains,
    highlight: highlight,
    snippetAround: snippetAround,
    findContexts: findContexts,
    query: query
  };
})();
