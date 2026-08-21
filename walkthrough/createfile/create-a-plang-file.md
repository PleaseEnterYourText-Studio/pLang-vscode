# 创建第一个 pLang 文件

pLang 源文件以 `.plang` 结尾。新建一个文件：

1. 在资源管理器中选择一个文件夹
2. 执行命令 **pLang: 新建 pLang 文件**（命令面板 → `pLang: 新建 pLang 文件`），或手动创建 `main.plang`

一个最小的程序：

```plang
package main;

import std.io;

func main() : int {
    io.println("Hello, pLang!");
    return 0;
}
```

## 体验 IntelliSense

打开 `.plang` 文件后，扩展会自动启动语言服务器，为你提供：

- **悬停**：鼠标悬停查看符号类型
- **跳转定义**：`F12`
- **查找引用**：`Shift+F12`
- **重命名符号**：`F2`
- **代码补全**：输入 `.` 触发成员补全
- **大纲**：编辑器左侧符号列表
- **错误诊断**：编译错误实时显示在「问题」面板
- **语义着色**：关键字、类型、函数、变量等自动着色

## 语言配置

在 `.vscode/plang_properties.json` 中可以配置工具链路径、包含路径等（对应 C/C++ 的 `c_cpp_properties.json`）：

- **pLang: 编辑配置 (UI)** — 可视化编辑
- **pLang: 编辑配置 (JSON)** — 直接编辑 JSON
- **pLang: 选择配置** — 切换当前激活配置
