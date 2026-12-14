/* 作战示意图：标注的悬停显示、点击固定、动态避让
   ------------------------------------------------------------
   - 部队框内的文字（.bf-tag-inside）固定在框里，不参与布局
   - 地名 / 箭头标注：显示时按锚点重新计算位置，互相重叠就往上让，
     并画一条虚线引线指回锚点
*/
(function () {
  'use strict';

  var SVG_SEL = '.bf-svg';
  var NS = 'http://www.w3.org/2000/svg';

  /* 先按文字宽度把方块撑开；实在放不下再缩字号 */
  function widenUnits(svg) {
    var units = svg.querySelectorAll('.bf-unit');
    for (var i = 0; i < units.length; i++) {
      var g = units[i];
      var r = g.querySelector('rect');
      if (!r) continue;
      var w = parseFloat(r.getAttribute('width'));
      var x = parseFloat(r.getAttribute('x'));
      var texts = [g.querySelector('.bf-tag-title'), g.querySelector('.bf-tag-sub')];
      var need = 0;
      for (var t = 0; t < texts.length; t++) {
        if (!texts[t]) continue;
        var tw = 0;
        try { tw = texts[t].getComputedTextLength(); } catch (e) { tw = texts[t].getBBox().width; }
        if (tw > need) need = tw;
      }
      if (!need) continue;

      var target = need + 12;
      if (target > w) {
        var room = 2 * Math.min(x, 1000 - x - w);
        var dw = Math.min(target - w, w * 1.2, Math.max(0, room));
        if (dw > 1) {
          var nx = x - dw / 2;
          var nw = w + dw;
          r.setAttribute('x', nx.toFixed(1));
          r.setAttribute('width', nw.toFixed(1));
          var ring = g.querySelector('.bf-pin-ring');
          if (ring) {
            ring.setAttribute('x', (nx - 5).toFixed(1));
            ring.setAttribute('width', (nw + 10).toFixed(1));
          }
          w = nw;
        }
      }

      // 仍然超出：缩字号，最低 9
      for (var k = 0; k < texts.length; k++) {
        var el = texts[k];
        if (!el) continue;
        var size = parseFloat(getComputedStyle(el).fontSize) || 19;
        var guard = 0;
        while (guard++ < 14) {
          var width = 0;
          try { width = el.getComputedTextLength(); } catch (e) { width = el.getBBox().width; }
          if (width <= w - 8 || size <= 9) break;
          size -= 1;
          el.style.fontSize = size + 'px';
        }
      }
    }
  }

  /* 自动错位：坐标太近的部队方块互相推开，箭头端点跟着所属方块移动 */
  function deoverlap(svg) {
    var W = 1000, H = 560;
    var units = [];
    var groups = svg.querySelectorAll('.bf-unit');
    for (var i = 0; i < groups.length; i++) {
      var r = groups[i].querySelector('rect');
      if (!r) continue;
      units.push({
        g: groups[i],
        x: parseFloat(r.getAttribute('x')),
        y: parseFloat(r.getAttribute('y')),
        w: parseFloat(r.getAttribute('width')),
        h: parseFloat(r.getAttribute('height')),
        dx: 0, dy: 0
      });
    }
    if (units.length < 2) return;

    var GAP_X = 4, GAP_Y = 6;
    for (var iter = 0; iter < 60; iter++) {
      var moved = false;
      for (var a = 0; a < units.length; a++) {
        for (var b = a + 1; b < units.length; b++) {
          var ua = units[a], ub = units[b];
          var ax = ua.x + ua.dx, ay = ua.y + ua.dy;
          var bx = ub.x + ub.dx, by = ub.y + ub.dy;
          var ox = Math.min(ax + ua.w, bx + ub.w) - Math.max(ax, bx);
          var oy = Math.min(ay + ua.h, by + ub.h) - Math.max(ay, by);
          if (ox <= -GAP_X || oy <= -GAP_Y) continue;

          var pushX = (ox + GAP_X) / 2;
          var pushY = (oy + GAP_Y) / 2;
          if (pushX <= pushY) {
            var dirX = (bx + ub.w / 2) >= (ax + ua.w / 2) ? 1 : -1;
            ua.dx -= dirX * pushX;
            ub.dx += dirX * pushX;
          } else {
            var dirY = (by + ub.h / 2) >= (ay + ua.h / 2) ? 1 : -1;
            ua.dy -= dirY * pushY;
            ub.dy += dirY * pushY;
          }
          moved = true;
        }
      }
      for (var k = 0; k < units.length; k++) {
        units[k].dx = Math.max(-units[k].x, Math.min(W - units[k].w - units[k].x, units[k].dx));
        units[k].dy = Math.max(-units[k].y, Math.min(H - units[k].h - units[k].y, units[k].dy));
      }
      if (!moved) break;
    }

    var centers = units.map(function (u) {
      return { cx: u.x + u.w / 2, cy: u.y + u.h / 2, dx: u.dx, dy: u.dy };
    });
    function shift(x, y) {
      var best = null, bestD = 7;
      for (var i2 = 0; i2 < centers.length; i2++) {
        var d = Math.hypot(centers[i2].cx - x, centers[i2].cy - y);
        if (d < bestD) { bestD = d; best = centers[i2]; }
      }
      return best || { dx: 0, dy: 0 };
    }

    for (var u = 0; u < units.length; u++) {
      if (Math.abs(units[u].dx) < 0.5 && Math.abs(units[u].dy) < 0.5) continue;
      units[u].g.setAttribute('transform', 'translate(' + units[u].dx.toFixed(1) + ',' + units[u].dy.toFixed(1) + ')');
    }

    var re = /M([-\d.]+),([-\d.]+) Q([-\d.]+),([-\d.]+) ([-\d.]+),([-\d.]+)/;
    var arrows = svg.querySelectorAll('.bf-arrow-group');
    for (var q = 0; q < arrows.length; q++) {
      var paths = arrows[q].querySelectorAll('path');
      for (var p2 = 0; p2 < paths.length; p2++) {
        var m = re.exec(paths[p2].getAttribute('d') || '');
        if (!m) continue;
        var s1 = shift(parseFloat(m[1]), parseFloat(m[2]));
        var s2 = shift(parseFloat(m[5]), parseFloat(m[6]));
        var d2 = 'M' + (parseFloat(m[1]) + s1.dx).toFixed(1) + ',' + (parseFloat(m[2]) + s1.dy).toFixed(1) +
                 ' Q' + (parseFloat(m[3]) + (s1.dx + s2.dx) / 2).toFixed(1) + ',' + (parseFloat(m[4]) + (s1.dy + s2.dy) / 2).toFixed(1) +
                 ' ' + (parseFloat(m[5]) + s2.dx).toFixed(1) + ',' + (parseFloat(m[6]) + s2.dy).toFixed(1);
        paths[p2].setAttribute('d', d2);
      }
    }
  }

  // 隐藏的 phase 图宽度为 0，此时量出来的 bbox 不可靠；等它真正显示（宽度 > 0）再初始化
  /* 悬停热区按实际渲染比例放大：窄图（表格 240px）里 16 单位的圆只有 4px 大，几乎点不中 */
  function sizeHitAreas(svg) {
    var w = svg.getBoundingClientRect().width;
    if (!w) return;
    var scale = w / 1000;
    var r = Math.max(16, Math.min(70, 14 / scale));
    var hits = svg.querySelectorAll('.bf-node-hit');
    for (var i = 0; i < hits.length; i++) hits[i].setAttribute('r', r.toFixed(1));
  }

  function initSvg(svg) {
    if (!svg || svg.__bfInit) return;
    if (svg.getBoundingClientRect().width < 2) return;
    svg.__bfInit = true;
    try {
      sizeHitAreas(svg);
      widenUnits(svg);
      deoverlap(svg);
      layoutSvg(svg);
    } catch (err) {
      if (window.console) console.error('[battle] layout failed', err);
    }
  }

  var ro = null;
  if (window.ResizeObserver) {
    ro = new ResizeObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) initSvg(entries[i].target);
    });
  }

  function markReady() {
    var list = document.querySelectorAll(SVG_SEL);
    for (var i = 0; i < list.length; i++) {
      list[i].classList.add('bf-tags-ready');
      if (ro) ro.observe(list[i]);
      initSvg(list[i]);
    }
  }

  function rankOf(node) {
    if (node.classList.contains('bf-core')) return 1;
    if (node.classList.contains('bf-rank-1')) return 1;
    if (node.classList.contains('bf-rank-2')) return 2;
    if (node.classList.contains('bf-rank-3')) return 3;
    return 9;
  }

  function isNarrow(svg) {
    return svg && svg.getBoundingClientRect().width > 0 && svg.getBoundingClientRect().width < 480;
  }

  function isVisible(node, svg) {
    if (node.classList.contains('is-pinned')) return true;
    if (svg.classList.contains('bf-tags-always')) return true;
    if (node.classList.contains('is-hover')) return true;
    var rank = rankOf(node);
    if (rank === 1) return true;
    if (rank === 2) return !isNarrow(svg);
    return !!(node.matches && node.matches(':hover'));
  }

  function anchorOf(node) {
    // 地名节点：锚点写成 data 属性，避免 getBBox() 被已移动的标签带着跑
    var ax = parseFloat(node.getAttribute('data-ax'));
    var ay = parseFloat(node.getAttribute('data-ay'));
    if (!isNaN(ax) && !isNaN(ay)) return { x: ax, y: ay };

    if (node.classList.contains('bf-unit')) {
      var r0 = node.querySelector('rect');
      if (r0) {
        return {
          x: parseFloat(r0.getAttribute('x')) + parseFloat(r0.getAttribute('width')) / 2,
          y: parseFloat(r0.getAttribute('y'))
        };
      }
    }

    if (node.classList.contains('bf-arrow-node')) {
      var p = node.querySelector('path.bf-hit') || node.querySelector('path');
      if (p && p.getTotalLength) {
        var pt = p.getPointAtLength(p.getTotalLength() / 2);
        return { x: pt.x, y: pt.y };
      }
    }
    var circle = node.querySelector('.bf-anchor');
    if (circle) {
      return { x: parseFloat(circle.getAttribute('cx')), y: parseFloat(circle.getAttribute('cy')) };
    }
    var b = node.getBBox();
    return { x: b.x + b.width / 2, y: b.y };
  }

  function overlapArea(a, b) {
    var ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    var oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return ox * oy;
  }

  function overlaps(a, b) {
    return !(a.x + a.w < b.x - 2 || b.x + b.w < a.x - 2 ||
             a.y + a.h < b.y - 2 || b.y + b.h < a.y - 2);
  }

  function getLeader(node) {
    var l = node.querySelector('.bf-leader');
    if (!l) {
      l = document.createElementNS(NS, 'line');
      l.setAttribute('class', 'bf-leader');
      var tag = node.querySelector('.bf-tag');
      if (tag && tag.parentNode === node) node.insertBefore(l, tag);
      else node.appendChild(l);
    }
    return l;
  }

  function layoutSvg(svg) {
    if (!svg || !svg.querySelectorAll) return;
    var placed = [];
    var items = [];

    // 部队框先占位，标注要避开
    // 地图上的黑点也占位，标注不要压在点位上
    var dots = svg.querySelectorAll('circle.bf-point');
    for (var d0 = 0; d0 < dots.length; d0++) {
      var cx0 = parseFloat(dots[d0].getAttribute('cx'));
      var cy0 = parseFloat(dots[d0].getAttribute('cy'));
      var r0 = parseFloat(dots[d0].getAttribute('r')) || 6;
      if (!isNaN(cx0)) placed.push({ x: cx0 - r0 - 3, y: cy0 - r0 - 3, w: r0 * 2 + 6, h: r0 * 2 + 6 });
    }

    var blockers = svg.querySelectorAll('.bf-unit');
    for (var b = 0; b < blockers.length; b++) {
      var br = blockers[b].querySelector('rect');
      if (!br) continue;
      var bx = parseFloat(br.getAttribute('x'));
      var by = parseFloat(br.getAttribute('y'));
      var bw = parseFloat(br.getAttribute('width'));
      var bh = parseFloat(br.getAttribute('height'));
      if (!isNaN(bx) && bw > 0) placed.push({ x: bx - 4, y: by - 4, w: bw + 8, h: bh + 8 });
    }

    var nodes = svg.querySelectorAll('.bf-node');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var tag = node.querySelector('.bf-tag');
      if (!tag) continue;
      tag.removeAttribute('transform');
      var leader = getLeader(node);
      if (!isVisible(node, svg)) {
        leader.style.display = 'none';
        continue;
      }
      leader.style.display = '';
      items.push({ node: node, tag: tag, leader: leader, rank: rankOf(node), ay: anchorOf(node).y });
    }

    // 等级高的先排（rank 小的优先），同等级按从上到下
    items.sort(function (p, q) { return p.rank - q.rank || p.ay - q.ay; });

    var ANG_OFFSETS = [0, 32, -32, 64, -64, 96, -96, 128, -128, 160];
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      var a = anchorOf(it.node);
      var bb = it.tag.getBBox();
      var w = bb.width, h = bb.height;
      var gap = 14;
      var best = null, bestArea = Infinity;

      // 每个标注从不同方向向外找位置（黄金角错开），优先近处
      var baseAng = (-90 + k * 137.5) * Math.PI / 180;
      for (var s = 0; s < 7 && bestArea > 0; s++) {
        var step = gap + s * (h + 10);
        for (var d = 0; d < ANG_OFFSETS.length; d++) {
          var ang = baseAng + ANG_OFFSETS[d] * Math.PI / 180;
          var cand = {
            x: a.x + Math.cos(ang) * step - w / 2,
            y: a.y + Math.sin(ang) * step - h / 2,
            w: w, h: h
          };
          if (cand.x < 4 || cand.y < 4 || cand.x + w > 996 || cand.y + h > 556) continue;
          var area = 0;
          for (var q = 0; q < placed.length; q++) area += overlapArea(cand, placed[q]);
          if (area === 0) { best = cand; bestArea = 0; break; }
          if (area < bestArea) { bestArea = area; best = cand; }
        }
      }

      if (!best) {
        best = {
          x: Math.max(4, Math.min(996 - w, a.x - w / 2)),
          y: Math.max(4, Math.min(556 - h, a.y - h - gap)),
          w: w, h: h
        };
      }

      it.tag.setAttribute('transform', 'translate(' + (best.x - bb.x).toFixed(1) + ',' + (best.y - bb.y).toFixed(1) + ')');
      placed.push(best);

      it.leader.setAttribute('x1', a.x.toFixed(1));
      it.leader.setAttribute('y1', a.y.toFixed(1));
      it.leader.setAttribute('x2', (best.x + best.w / 2).toFixed(1));
      it.leader.setAttribute('y2', (best.y + best.h).toFixed(1));
    }
  }
  function layoutAll() {
    var list = document.querySelectorAll(SVG_SEL);
    for (var i = 0; i < list.length; i++) layoutSvg(list[i]);
  }

  /* 光标 → SVG 用户坐标 */
  function toUser(svg, e) {
    var pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    var m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    var p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  /* 找到离光标最近的、带锚点的节点（阈值按屏幕像素折算） */
  /* 取最近的点位；部队的点在里层（半径小），地名在外层，所以重叠时内圈优先选部队 */
  function nearestNode(svg, px, py) {
    var w = svg.getBoundingClientRect().width || 1000;
    var scale = (w / 1000) || 1;
    var best = null, bestR = 1e9, bestD = 1e9;
    var nodes = svg.querySelectorAll('.bf-node[data-ax]');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var ax = parseFloat(n.getAttribute('data-ax'));
      var ay = parseFloat(n.getAttribute('data-ay'));
      if (isNaN(ax) || isNaN(ay)) continue;
      var d = Math.hypot(ax - px, ay - py);
      // 屏幕像素半径换算回用户坐标
      var r = (n.classList.contains('bf-unit') ? 8 : 15) / scale;
      if (d > r) continue;
      if (r < bestR - 0.01 || (Math.abs(r - bestR) <= 0.01 && d < bestD)) {
        best = n; bestR = r; bestD = d;
      }
    }
    return best;
  }

  var hoverNode = null;
  var hoverTimer = null;

  function updateHover(e) {
    var svg = e.target && e.target.closest ? e.target.closest('svg.bf-svg') : null;
    if (!svg) {
      if (hoverNode) {
        hoverNode.classList.remove('is-hover');
        hoverNode = null;
      }
      return;
    }
    var p = toUser(svg, e);
    var n = nearestNode(svg, p.x, p.y);
    if (n === hoverNode) return;
    if (hoverNode) hoverNode.classList.remove('is-hover');
    hoverNode = n;
    if (n) n.classList.add('is-hover');
    layoutSvg(svg);
  }

  document.addEventListener('pointermove', function (e) {
    if (hoverTimer) return;
    hoverTimer = requestAnimationFrame(function () {
      hoverTimer = null;
      updateHover(e);
    });
  });
  function syncFromOverlay(node) {
    var svg = node.ownerSVGElement || node.closest('svg');
    var src = parseInt(svg.getAttribute('data-bf-src'), 10);
    var originals = document.querySelectorAll(SVG_SEL);
    var orig = isNaN(src) ? null : originals[src];
    if (!orig) return;
    var idx = Array.prototype.indexOf.call(svg.querySelectorAll('.bf-node'), node);
    var origNode = orig.querySelectorAll('.bf-node')[idx];
    if (origNode) origNode.classList.toggle('is-pinned');
  }

  document.addEventListener('click', function (e) {
    var node = e.target && e.target.closest ? e.target.closest('.bf-node') : null;
    if (!node) return;
    // 热区重叠时，按「离光标最近」决定固定哪个点
    var clickSvg = node.ownerSVGElement || node.closest('svg');
    if (clickSvg && typeof e.clientX === 'number') {
      var cp = toUser(clickSvg, e);
      var near = nearestNode(clickSvg, cp.x, cp.y);
      if (near) node = near;
    }
    node.classList.toggle('is-pinned');
    if (node.closest('.bf-zoom-overlay')) {
      syncFromOverlay(node);
      layoutSvg(node.closest('svg'));
    } else {
      layoutSvg(node.ownerSVGElement);
    }
  });

  function relayoutFor(e) {
    var node = e.target && e.target.closest ? e.target.closest('.bf-node') : null;
    if (!node) return;
    layoutSvg(node.ownerSVGElement);
  }
  document.addEventListener('mouseover', relayoutFor);
  document.addEventListener('mouseout', relayoutFor);
  document.addEventListener('focusin', relayoutFor);
  document.addEventListener('focusout', relayoutFor);

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layoutAll, 150);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var pinned = document.querySelectorAll(SVG_SEL + ' .bf-node.is-pinned');
    for (var i = 0; i < pinned.length; i++) pinned[i].classList.remove('is-pinned');
    layoutAll();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markReady);
  } else {
    markReady();
  }
})();
