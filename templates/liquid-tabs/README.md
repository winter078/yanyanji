# Liquid Tabs

一个不依赖任何库的液态胶囊 Tab。把 `liquid-tabs.js` + `liquid-tabs.css` 复制到项目里，
按下面的结构放好按钮和胶囊即可。`demo.html` 是可直接打开的效果页。

## 它做了什么

- 拖拽时胶囊按速度和位移拉伸，松手用弹簧回到目标 Tab。
- 轨道两端不再硬 `clamp`：手指继续往外拖时，多出的距离按 `edgeResist` 打折，
  最多只让胶囊视觉越界 `edgeMax` 像素，形成橡皮筋的“拉不动”手感。
- 可选内容跟手：拖动时下方内容最多平移 `contentFollow` 像素。
- 可选内容淡出：拖动时内容最多降低 `contentFade` 透明度，松手恢复。
- 拖动中目标 Tab 文字高亮；点按或轻扫都能切换。
- 自带浅色/暗色两组变量，暗色选中态是深色字压在白色玻璃胶囊上，不会白字白底。

## 快速接入

```html
<div class="liquid-tabs" id="my-tabs">
  <div class="liquid-tabs-pill" aria-hidden="true"></div>
  <button type="button" class="liquid-tab is-active">首页</button>
  <button type="button" class="liquid-tab">资料库</button>
  <button type="button" class="liquid-tab">搜索</button>
  <button type="button" class="liquid-tab">我的</button>
</div>
```

```html
<link rel="stylesheet" href="./liquid-tabs.css">
<script src="./liquid-tabs.js"></script>
<script>
  const tabs = new LiquidTabs('#my-tabs', {
    initial: 0,
    maxStretch: 1.48,
    edgeMax: 8,
    content: '#my-content',   // 可选
    contentFollow: 3,
    contentFade: 0.035,
    onChange(index, meta) {
      // meta.source: 'drag' | 'tap' | 'api'
      // 在这里切页面、更新标题
    }
  });
</script>
```

如果页面原来有自己的 `onclick` / `switchTab()`，把 `bindClicks` 设为 `false`，
在原来的处理函数里调用 `tabs.setActive(index, { animate: true })` 即可，避免重复切换。

## 参数

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `initial` | `0` | 初始选中项 |
| `maxStretch` | `1.45` | 胶囊最大横向拉伸倍数 |
| `stretchSpeed` | `22` | 速度越大越容易拉长；越小越“黏” |
| `displaceFactor` | `0.30` | 位移对拉伸的贡献 |
| `edgeMax` | `8` | 轨道两端最多视觉越界多少像素 |
| `edgeResist` | `0.34` | 越界距离打折比例；越小越拉不动 |
| `content` | `null` | 跟手/淡出的内容元素或选择器 |
| `contentFollow` | `3` | 内容最大平移像素；`0` 关闭 |
| `contentFade` | `0.035` | 内容最大透明度降幅；`0` 关闭 |
| `springStiffness` | `205` | 回位弹簧刚度 |
| `springDamping` | `19` | 回位阻尼；越大越不弹 |
| `tapSlop` | `6` | 超过多少像素才算拖拽，而不是点按 |
| `bindClicks` | `true` | 是否由本模板接管按钮点击 |
| `onChange` | `null` | `(index, { source })` 切换回调 |
| `onActiveTap` | `null` | 点击当前选中 Tab 时触发，适合“再点一下当前 tab”类操作 |

## 接入现有页面时注意

1. **按钮等宽**：模板按第一个按钮的宽度初始化胶囊；底部四等分、资料库三等分都适用。
   如果按钮宽度差异很大，需要先统一宽度或改造宽度同步逻辑。
2. **根节点只放 Tab**：内容放在根节点外面，用 `content` 指向。不要把内容包进
   `.liquid-tabs`，否则 `overflow: hidden` 会裁掉跟手位移。
3. **触摸滚动**：根节点已设 `touch-action: pan-y`，纵向滚动仍归页面；横向拖拽归模板。
4. **内容元素**：`content` 元素最好只做 `transform/opacity`，不要再叠自己的位移动画；
   松手后模板会把它复位。
5. **初始化时机**：DOM 必须已经渲染且有宽度；在 `DOMContentLoaded` 之后调用。
   页面尺寸变化时调 `tabs.refresh()`，或重新 `new` 一次。

## 迁移到音乐 / 记忆宫殿

- 音乐底部四 Tab、资料库三 Tab 都可以把现有 `mzTab` 的拖拽段替换成这个模板；
  原来「全部歌曲」那套 `switchMusicTab` 保留，放到 `onChange` 里。
- 记忆宫殿「角色 / 群聊」当前是 `maxStretch ≈ 1.52` 的液态胶囊 + 硬边界；
  换成模板时传 `maxStretch: 1.52`、`edgeMax: 8`、`contentFollow: 2`，
  并把 `keepInsideTrack()` 的硬 clamp 去掉即可。
- 若暂时不想改现有页面，模板可独立运行，不会污染全局（只挂 `window.LiquidTabs`）。

## 已验证

`demo.html` 在 Edge / Chromium 下已验证：

- 从「首页」拖到「资料库」：`is-under` 正确、松手落到资料库；
- 从资料库继续往左拖出轨道：胶囊最多越界约 8px，松手回弹；
- 拖动过程中内容 `translate3d(±3px)`、透明度 `0.965`，松手恢复 `1`；
- 无 `pageerror`。

> 版本：2026-12-04 初版。先作为独立模板，不改线上音乐/记忆宫殿。
