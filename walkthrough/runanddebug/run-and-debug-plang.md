# 运行与调试 pLang 程序

打开一个 `.plang` 文件后，编辑器右上角会出现 **运行** 和 **生成并调试** 按钮。

## 构建

- **pLang: 生成活动文件** — 用 `plc` 编译当前文件（输出到同目录同名可执行文件）
- 构建错误会解析到「问题」面板，双击可跳转到对应行

## 运行

- **pLang: 运行活动文件** — 编译后在集成终端中运行
- 也可以在命令面板执行 `pLang: 运行活动文件`

## 调试

- **pLang: 生成并调试活动文件** — 编译后启动 LLDB 调试会话
- 支持：断点、单步（步入/步过/步出）、变量查看、监视、求值、调用栈
- 程序输出显示在「调试控制台」

## 自定义调试配置

在 `.vscode/launch.json` 中创建配置：

```json
{
    "type": "plang",
    "request": "launch",
    "name": "pLang 启动",
    "program": "${workspaceFolder}/a.out",
    "args": [],
    "cwd": "${workspaceFolder}"
}
```

- **pLang: 添加调试配置** — 自动添加
- 也可以直接按 `F5` 并选择「pLang 启动」

> 提示：调试需要程序包含调试信息，建议编译时使用 `-O0`（可在 `plang_properties.json` 中设置 `optimizationLevel`）。
