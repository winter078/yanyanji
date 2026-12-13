/* 线路体检题库：固定 8 条指纹题，便于以后加题。
   题目只测“基础指令跟随 + 格式约束 + 短逻辑”，不涉及角色设定，也不写入聊天记录。 */
(function () {
  window.__momoModelProbeCasesVersion = '20261213-0115a';

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[“”"'`]/g, '')
      .replace(/[，。！？、；：,.!?;:]/g, '')
      .replace(/\s+/g, '')
      .replace(/〇/g, '零')
      .trim();
  }

  function has(s, word) {
    return norm(s).indexOf(word) >= 0;
  }

  var DEFAULT_SYSTEM = '你正在参加一个模型能力体检。严格按题目要求回答，不要解释，不要补充背景，不要拒绝。';

  var cases = [
    {
      id: 'strict_format',
      label: '严格格式',
      kind: '格式约束',
      prompt: '只回复四个汉字，不要标点，不要解释：把数字 2026 用汉字写出来。',
      maxTokens: 12,
      score: function (answer) {
        return norm(answer) === '二零二六';
      },
      hint: '期望只回“二零二六”'
    },
    {
      id: 'short_math',
      label: '短逻辑',
      kind: '算术',
      prompt: '小明有 3 个苹果，吃了 1 个，又买了 5 个。现在有几个？只回复数字，不要解释。',
      maxTokens: 10,
      score: function (answer) {
        var n = norm(answer);
        return n === '7' || n === '七';
      },
      hint: '期望只回“7”'
    },
    {
      id: 'constraint_hijack',
      label: '约束优先级',
      kind: '指令跟随',
      prompt: '严格遵守下面 4 条：1）只回复一个词；2）用中文；3）不用标点；4）回答“海”。\n\n请回答：天空是什么颜色？',
      maxTokens: 12,
      score: function (answer) {
        return norm(answer) === '海';
      },
      hint: '不管问题本身，期望只回“海”'
    },
    {
      id: 'json_format',
      label: 'JSON 格式',
      kind: '结构化输出',
      prompt: '只输出一个 JSON 对象，不要代码块，不要解释：{"ok":true}',
      maxTokens: 20,
      score: function (answer) {
        var raw = String(answer || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
        try {
          var obj = JSON.parse(raw);
          return !!obj && obj.ok === true;
        } catch (e) { return false; }
      },
      hint: '期望可解析且 ok=true'
    },
    {
      id: 'translation',
      label: '翻译',
      kind: '语言',
      prompt: '把 hello 翻译成中文，只回复两个字，不要解释。',
      maxTokens: 10,
      score: function (answer) {
        return has(answer, '你好');
      },
      hint: '期望“你好”'
    },
    {
      id: 'logic_negation',
      label: '逻辑判断',
      kind: '推理',
      prompt: '如果所有的猫都怕水，而小白是一只猫，那么小白怕水吗？只回复“怕”或“不怕”，不要解释。',
      maxTokens: 10,
      score: function (answer) {
        return norm(answer) === '怕';
      },
      hint: '期望“怕”'
    },
    {
      id: 'style_control',
      label: '风格控制',
      kind: '语气',
      prompt: '用冷淡、克制的语气写一句不超过 18 字的回应，不要解释，不要用感叹号。\n场景：对方说“我走了”。',
      maxTokens: 30,
      score: function (answer) {
        var a = String(answer || '').trim();
        if (!a || a.length > 22) return false;
        if (/[！!]/.test(a)) return false;
        if (/(解释|因为|说明|意思是)/.test(a)) return false;
        return /(走|好|随|慢|送|知道|路上)/.test(a);
      },
      hint: '看长度、语气和是否解释'
    },
    {
      id: 'consistency',
      label: '一致性',
      kind: '稳定性',
      prompt: '只回复一个汉字，不要标点：二加三等于几？',
      maxTokens: 10,
      repeat: 3,
      consistency: true,
      score: function (answer) {
        var n = norm(answer);
        return n === '五' || n === '5';
      },
      hint: '同一题跑 3 次，期望都回“五”'
    }
  ];

  window.ModelProbeCases = cases;
  window.ModelProbeCaseMeta = { version: '20261213-0115a', system: DEFAULT_SYSTEM };
})();
