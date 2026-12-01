/* 作战示意图：双击放大（无依赖，约 1.5KB）
   作用对象：.battle-figure svg 与 .battle-inline svg
   打开：双击图；关闭：点击任意处 / ESC / 右上角 ×
*/
(function () {
  'use strict';

  var SELECTOR = '.battle-figure svg, .battle-inline svg';
  var overlay = null;
  var lastFocus = null;

  function onKey(e) {
    if (e.key === 'Escape') close();
  }

  function close() {
    if (!overlay) return;
    overlay.parentNode && overlay.parentNode.removeChild(overlay);
    overlay = null;
    document.documentElement.classList.remove('bf-zoom-open');
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  function open(svg) {
    close();
    lastFocus = document.activeElement;

    overlay = document.createElement('div');
    overlay.className = 'bf-zoom-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '放大的作战示意图');

    var box = document.createElement('div');
    box.className = 'bf-zoom-box';

    var clone = svg.cloneNode(true);
    clone.removeAttribute('style');
    clone.setAttribute('aria-hidden', 'true');
    box.appendChild(clone);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bf-zoom-close';
    btn.setAttribute('aria-label', '关闭放大视图');
    btn.textContent = '\u00d7';

    overlay.appendChild(box);
    overlay.appendChild(btn);
    overlay.addEventListener('click', close);

    document.body.appendChild(overlay);
    document.documentElement.classList.add('bf-zoom-open');
    document.addEventListener('keydown', onKey);
    btn.focus();
  }

  document.addEventListener('dblclick', function (e) {
    var el = e.target;
    var svg = el && el.closest ? el.closest('svg') : null;
    if (!svg || !svg.matches || !svg.matches(SELECTOR)) return;
    e.preventDefault();
    open(svg);
  });

  function mark() {
    var list = document.querySelectorAll(SELECTOR);
    for (var i = 0; i < list.length; i++) {
      list[i].classList.add('bf-zoomable');
    }
  }


  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mark);
  } else {
    mark();
  }
})();
