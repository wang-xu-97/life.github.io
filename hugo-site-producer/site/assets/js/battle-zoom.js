/* 作战示意图：双击放大（无依赖，约 2KB）
   作用对象：.battle-figure svg 与 .battle-inline svg
   打开：双击图；关闭：点击任意处 / ESC / 右上角 ×

   滚动处理：
   - 打开时记录当前滚动位置（window / documentElement / body 三者兼容）
   - 不修改 html/body 的 overflow，避免某些浏览器把滚动位置重置到顶部
   - 关闭时按记录的位置还原
*/
(function () {
  'use strict';

  var SELECTOR = '.battle-figure svg, .battle-inline svg';
  var overlay = null;
  var lastFocus = null;
  var savedY = 0;

  function getScroll() {
    return window.scrollY || window.pageYOffset ||
      document.documentElement.scrollTop || document.body.scrollTop || 0;
  }

  function setScroll(y) {
    window.scrollTo(0, y);
    document.documentElement.scrollTop = y;
    document.body.scrollTop = y;
  }

  function focusQuiet(el) {
    if (!el || !el.focus) return;
    try {
      el.focus({ preventScroll: true });
    } catch (e) {
      el.focus();
    }
  }

  function blockScroll(e) {
    e.preventDefault();
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      close();
      return;
    }
    if (e.key === ' ' || e.key === 'PageDown' || e.key === 'PageUp' ||
        e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
        e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
    }
  }

  function close() {
    if (!overlay) return;
    overlay.parentNode && overlay.parentNode.removeChild(overlay);
    overlay = null;
    document.documentElement.classList.remove('bf-zoom-open');
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('wheel', blockScroll);
    window.removeEventListener('touchmove', blockScroll);

    var y = savedY;
    focusQuiet(lastFocus);
    lastFocus = null;

    if (y > 0) {
      setScroll(y);
      window.requestAnimationFrame(function () {
        if (Math.abs(getScroll() - y) > 1) setScroll(y);
      });
    }
  }

  function open(svg) {
    close();
    savedY = getScroll();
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
    // 记录对应原图里的第几个 SVG：放大图里点选时可同步原图的固定状态
    clone.setAttribute('data-bf-src', Array.prototype.indexOf.call(document.querySelectorAll('.bf-svg'), svg));
    box.appendChild(clone);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bf-zoom-close';
    btn.setAttribute('aria-label', '关闭放大视图');
    btn.textContent = '\u00d7';
    btn.addEventListener('click', close);

    overlay.appendChild(box);
    overlay.appendChild(btn);
    // 点击图或背景不关闭，只有右上角的 ×（以及 Esc）能退出

    document.body.appendChild(overlay);
    document.documentElement.classList.add('bf-zoom-open');
    document.addEventListener('keydown', onKey);
    window.addEventListener('wheel', blockScroll, { passive: false });
    window.addEventListener('touchmove', blockScroll, { passive: false });
    focusQuiet(btn);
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
