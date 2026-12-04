/* 设置目录模板：首页只做分类入口，编辑放在分类子页 */
(function () {
  "use strict";

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  window.buildSettingsDirectoryHome = function (opts) {
    var home = el("div", "settings-directory-home");

    var head = el("div", "settings-index-head");
    head.appendChild(el("span", "settings-index-label", opts.label || "设置分类"));
    head.appendChild(el("span", "settings-index-total", opts.total || ""));

    var search = el("div", "settings-search settings-index-search");
    search.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>' +
      '<input type="text" autocomplete="off" placeholder="' + (opts.placeholder || "搜类目或设置项") + '" />';

    var card = el("div", "settings-directory-card");
    var empty = el("div", "settings-empty", "没有找到相关设置");
    var rows = [];

    (opts.groups || []).forEach(function (group) {
      var row = el("button", "settings-directory-row");
      row.type = "button";
      row.setAttribute("data-search", [group.title, group.search || ""].concat(group.items || []).join(" "));

      var copy = el("span", "settings-directory-copy");
      var nameLine = el("span", "settings-directory-name-line");
      nameLine.appendChild(el("span", "settings-directory-name", group.title));
      nameLine.appendChild(el("span", "settings-directory-count", (group.items || []).length + " 项"));
      copy.appendChild(nameLine);

      var itemLine = el("span", "settings-directory-items");
      (group.items || []).forEach(function (item, index) {
        if (index) itemLine.appendChild(el("span", "settings-directory-sep", "·"));
        itemLine.appendChild(el("span", "settings-directory-item", item));
      });
      copy.appendChild(itemLine);

      row.appendChild(copy);
      row.appendChild(el("span", "settings-directory-chevron", "›"));
      row.addEventListener("click", function () {
        if (typeof group.onClick === "function") group.onClick();
      });
      card.appendChild(row);
      rows.push(row);
    });

    home.appendChild(head);
    home.appendChild(search);
    home.appendChild(card);
    home.appendChild(empty);

    var input = search.querySelector("input");
    function applyFilter() {
      var q = (input.value || "").trim().toLowerCase();
      var visible = 0;
      rows.forEach(function (row) {
        var hit = !q || (row.getAttribute("data-search") || "").toLowerCase().indexOf(q) >= 0;
        row.style.display = hit ? "" : "none";
        if (hit) visible++;
      });
      empty.style.display = visible ? "none" : "block";
    }
    if (input) input.addEventListener("input", applyFilter);

    return { home: home, rows: rows, input: input };
  };

  // 设置首页直接列出具体设置项：分组标题 + 一行一个设置，不再套分类页
  window.buildSettingsFlatDirectory = function (opts) {
    var home = el("div", "settings-directory-home");

    var head = el("div", "settings-index-head");
    head.appendChild(el("span", "settings-index-label", opts.label || "设置"));
    head.appendChild(el("span", "settings-index-total", opts.total || ""));

    var search = el("div", "settings-search settings-index-search");
    search.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>' +
      '<input type="text" autocomplete="off" placeholder="' + (opts.placeholder || "搜具体设置") + '" />';

    var rows = [];
    var sectionBlocks = [];

    (opts.sections || []).forEach(function (section) {
      var block = el("div", "settings-flat-section");
      block.appendChild(el("div", "settings-flat-title", section.title));

      var card = el("div", "settings-directory-card");
      var sectionRows = [];
      (section.items || []).forEach(function (item) {
        var row = el("button", "settings-directory-row settings-flat-row");
        row.type = "button";
        row.setAttribute("data-search", [item.title, item.subtitle || "", item.search || ""].join(" "));

        var copy = el("span", "settings-directory-copy");
        copy.appendChild(el("span", "settings-directory-name", item.title));
        if (item.subtitle) copy.appendChild(el("span", "settings-directory-sub", item.subtitle));

        row.appendChild(copy);
        row.appendChild(el("span", "settings-directory-chevron", "›"));
        row.addEventListener("click", function () {
          if (typeof item.onClick === "function") item.onClick();
        });
        card.appendChild(row);
        rows.push(row);
        sectionRows.push(row);
      });
      block.appendChild(card);
      home.appendChild(block);
      sectionBlocks.push({ block: block, rows: sectionRows });
    });

    var empty = el("div", "settings-empty", "没有找到相关设置");
    home.appendChild(empty);

    var input = search.querySelector("input");
    function applyFilter() {
      var q = (input.value || "").trim().toLowerCase();
      var visible = 0;
      rows.forEach(function (row) {
        var hit = !q || (row.getAttribute("data-search") || "").toLowerCase().indexOf(q) >= 0;
        row.style.display = hit ? "" : "none";
        if (hit) visible++;
      });
      sectionBlocks.forEach(function (block) {
        var hasVisible = block.rows.some(function (row) { return row.style.display !== "none"; });
        block.block.style.display = hasVisible ? "" : "none";
      });
      empty.style.display = visible ? "none" : "block";
    }
    if (input) input.addEventListener("input", applyFilter);

    // 标题和搜索固定在最上面
    home.insertBefore(search, home.firstChild);
    home.insertBefore(head, home.firstChild);

    return { home: home, rows: rows, input: input };
  };
})();
