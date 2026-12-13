/* 作战示意图：标注的悬停显示与点击固定
   - 悬停：CSS 负责（.bf-node:hover .bf-tag）
   - 点击锚点：切换固定状态（可同时固定多个）
   - 再次点击 / Esc：取消
*/
(function () {
  'use strict';

  var SVG_SEL = '.bf-svg';

  function markReady() {
    var list = document.querySelectorAll(SVG_SEL);
    for (var i = 0; i < list.length; i++) {
      list[i].classList.add('bf-tags-ready');
    }
  }

  function clearPins() {
    var pinned = document.querySelectorAll('.bf-svg .bf-node.is-pinned');
    for (var i = 0; i < pinned.length; i++) {
      pinned[i].classList.remove('is-pinned');
    }
  }

  document.addEventListener('click', function (e) {
    var node = e.target && e.target.closest ? e.target.closest('.bf-node') : null;
    if (!node) return;

    var overlay = node.closest('.bf-zoom-overlay');
    if (!overlay) {
      node.classList.toggle('is-pinned');
      return;
    }

    // 放大浮层里的副本：点选时同步到原图里同一位置的节点
    var svg = node.closest('svg');
    var src = parseInt(svg.getAttribute('data-bf-src'), 10);
    var originals = document.querySelectorAll('.bf-svg');
    var orig = isNaN(src) ? null : originals[src];
    var origNode = null;
    if (orig) {
      var idx = Array.prototype.indexOf.call(svg.querySelectorAll('.bf-node'), node);
      origNode = orig.querySelectorAll('.bf-node')[idx] || null;
    }
    node.classList.toggle('is-pinned');
    if (origNode) origNode.classList.toggle('is-pinned');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') clearPins();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markReady);
  } else {
    markReady();
  }
})();
