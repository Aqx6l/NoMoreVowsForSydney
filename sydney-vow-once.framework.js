maplebirch.tool.onInit(() => {
  // 使用普通 $options 变量，随游戏存档自动保存，各存档独立。
  V.options ??= {};
  if (V.options.nmvfsDisableSydneyVow === undefined) {
    V.options.nmvfsDisableSydneyVow = true;
  }
  if (V.options.nmvfsDisablePlayerVow === undefined) {
    V.options.nmvfsDisablePlayerVow = false;
  }
});

maplebirch.tool.addTo('Options', 'NNVFS_Options');

// Make the (?) question marks clickable as well as hoverable.
// A capture listener is used because some game click handlers stop bubbling
// before a document-level delegated handler would run.
(() => {
  function bindHelpClicks() {
    const $ = window.jQuery;
    if (!$ || window.__nnvfsHelpBound) return;
    if (typeof $.fn.tooltip !== 'function') return;
    window.__nnvfsHelpBound = true;
    document.addEventListener('click', function (e) {
      const target = e.target;
      if (target && target.closest && target.closest('.tooltip-popup')) return;
      const help = target && target.closest ? target.closest('.nnvfs-help') : null;
      if (help) {
        e.preventDefault();
        e.stopPropagation();
        const $el = $(help);
        const raw = $el.attr('tooltip');
        let message = raw;
        try {
          if (window.Wikifier && typeof window.Wikifier.wikifyEval === 'function') {
            message = $('<div>').append(window.Wikifier.wikifyEval(message)).html();
          }
        } catch (err) {
          // Keep the raw text if evaluation fails.
        }
        $el.tooltip({ message: message, position: 'bottom' });
        $el.attr('tooltip', raw);
        $el.tooltip('show');
        return;
      }
      $('.nnvfs-help').tooltip('hide');
    }, true);
  }

  bindHelpClicks();
  if (!window.__nnvfsHelpBound) {
    let attempts = 0;
    const timer = setInterval(() => {
      bindHelpClicks();
      attempts += 1;
      if (window.__nnvfsHelpBound || attempts >= 50) {
        clearInterval(timer);
      }
    }, 100);
  }
})();
