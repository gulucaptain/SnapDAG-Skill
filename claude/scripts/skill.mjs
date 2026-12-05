// Turns the Claude edition's SKILL.md into this edition's: same workflow, plus the local server.
export function patchSkill(md) {
  const replace = (from, to) => {
    const i = md.indexOf(from);
    if (i < 0) throw Error('Upstream SKILL.md changed, anchor not found: ' + from.slice(0, 80));
    if (md.indexOf(from, i + 1) >= 0) throw Error('Upstream SKILL.md anchor is not unique: ' + from.slice(0, 80));
    md = md.slice(0, i) + to + md.slice(i + from.length);
  };
  replace('{"server": "Parallel Search", "tools": ["web_search"]}', '{"server": "host:snapdag", "tools": ["status", "start_answer", "get_answer", "cancel_answer", "fetch_image"]}, {"server": "Parallel Search", "tools": ["web_search"]}');
  replace('缺了 `mcp` 页面里不能联网搜索。', '缺了 `mcp` 页面里既不能用本机 Claude，也不能联网搜索。');
  replace('点允许即可。', '点允许即可；第一次用本机 Claude 时，还会请他允许页面使用本机服务 snapdag，同样点允许。');
  replace('如果已有页面的能力声明里还没有 `mcp`，', '如果已有页面的能力声明和上面的不一样（例如缺 `mcp`，或 `mcp` 里缺 `host:snapdag`），');
  replace('4. **联网搜索。** 页面里的回答通过用户自己连接的搜索连接器联网', `4. **本机 Claude（这个版本的核心）。** 在 Claude 桌面版里，页面通过本机服务 \`host:snapdag\`，用用户自己电脑上的 Claude Code 回答，自带 Claude 的联网搜索和网页阅读，没有第三方搜索的额度限制。
   - 本机服务由用户自己安装：在 SnapDAG 仓库的 \`claude\` 目录里运行 \`node scripts/install.mjs\`，然后完全退出并重新打开 Claude 桌面版。前提是电脑上装了 Claude Code，并且用户自己在终端里运行过 \`claude\` 完成登录，或设置了自己的 \`ANTHROPIC_API_KEY\`。不要替用户登录，也不要代填任何凭据。
   - 对话里能用 \`snapdag\` 的 \`status\` 工具时，说明本机服务已加载。用户问为什么页面用不了本机 Claude 时调用它，用一句话说明结果。\`start_answer\`、\`get_answer\`、\`cancel_answer\`、\`fetch_image\` 是给页面用的，不要在对话里调用。
   - 页面自动选择回答方式：连得上本机服务就用本机 Claude；在网页版、手机上、别人打开共享的页面、或本机服务没运行时，自动改用页面内的 Claude，由下一步的搜索连接器联网。页面里没有切换按钮；“自定义”里能看到当前回答来自哪里，也能关掉“回答时联网”。
5. **联网搜索（备用）。** 本机 Claude 用不了时，页面内的回答通过用户自己连接的搜索连接器联网`);
  replace('5. 当前环境没有 Artifact 工具', '6. 当前环境没有 Artifact 工具');
  replace('连了搜索连接器时，页面里的追问也能联网', '用本机 Claude、或连了搜索连接器时，页面里的追问也能联网');
  replace('- 页面里联网时，搜索词会发给用户连接的搜索服务', '- 本机 Claude 的用量算在用户自己的 Claude Code 账号上（订阅额度或自己的 API key）；页面关掉 5 分钟后，还没取走的回答会自动停止，不再消耗用量。\n- 页面内的 Claude 联网时，搜索词会发给用户连接的搜索服务');
  // This edition's page has no 联网 / 复制到对话 buttons.
  replace('连好后在页面右上角点“刷新连接”，提问框旁的“联网”按钮会亮起；', '连好后在页面右上角点“刷新连接”即可；');
  replace('用户不想连也可以：页面照常能问，只是不联网；需要联网的追问用“复制到对话”带回对话里问。', '用户不想连也可以：页面照常能问，只是不联网；需要联网的追问可以直接在对话里问，再“写回导图”。');
  replace('；需要读文件、跑代码等更多工具时，在页面里点“复制到对话”，把分支带回对话问。', '；需要读文件、跑代码等更多工具时，在对话里问，再让 Claude 写回导图。');
  replace('用户从页面点“复制到对话”粘贴过来的文字，开头形如：', '用户粘贴过来的分支文字（来自其他版本页面的“复制到对话”），开头形如：');
  replace('可以提醒用户先关掉“联网”按钮。', '可以提醒用户在页面的“自定义”里先关掉“回答时联网”。');
  return md;
}
