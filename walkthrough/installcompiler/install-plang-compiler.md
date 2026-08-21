# 安装 pLang 编译器

pLang 扩展需要以下三个工具链组件：

| 组件 | 作用 | 默认查找位置 |
|------|------|-------------|
| `plc` | pLang 编译器（构建/运行） | `/Users/mac/Documents/pLang/cmake-build-debug/plc` |
| `lsp-server` | 语言服务器（IntelliSense） | `/Users/mac/Documents/pLang/cmake-build-debug/lsp-server` |
| `pdb` | 调试器（DAP，基于 LLDB） | `/Users/mac/Documents/pLang-db/cmake-build-debug/pdb` |

扩展会按以下顺序自动探测工具链：

1. `plang_properties.json` 当前配置中的路径
2. 环境变量 `PLANG_PLC` / `PLANG_LSP_SERVER` / `PLANG_PDB`
3. 设置 `plang.compilerPath` / `plang.lspServerPath` / `plang.debuggerPath`
4. 扩展自带的 `bin/` 目录
5. 常见安装位置
6. 系统 `PATH`

## 验证安装

运行命令 **pLang: 输出诊断信息**（命令面板 → `pLang: 输出诊断信息`），在输出面板中可以看到三个组件的探测结果。

如果某个组件未找到，点击 **pLang: 安装/配置编译器** 打开设置页面，或直接配置：

```json
"plang.compilerPath": "/path/to/plc",
"plang.lspServerPath": "/path/to/lsp-server",
"plang.debuggerPath": "/path/to/pdb"
```

> 提示：也可以把 `plc`、`lsp-server`、`pdb` 复制到扩展的 `bin/` 目录，这样扩展完全自包含。
