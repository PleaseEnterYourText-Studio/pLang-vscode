'use strict';

// 命令 ID —— 与 package.json contributes.commands 保持一致
export const Commands = {
    BuildAndDebugActiveFile: 'plang.buildAndDebugActiveFile',
    BuildActiveFile: 'plang.buildActiveFile',
    RunActiveFile: 'plang.runActiveFile',
    EditConfigurationsUI: 'plang.editConfigurationsUI',
    EditConfigurationsJSON: 'plang.editConfigurationsJSON',
    SelectConfiguration: 'plang.selectConfiguration',
    ResetDatabase: 'plang.resetDatabase',
    LogDiagnostics: 'plang.logDiagnostics',
    AddDebugConfiguration: 'plang.addDebugConfiguration',
    PickNativeProcess: 'plang.pickNativeProcess',
    PickRemoteNativeProcess: 'plang.pickRemoteNativeProcess',
    RenameSymbol: 'plang.renameSymbol',
    ShowReferences: 'plang.showReferences',
    PeekReferences: 'plang.peekReferences',
    OpenReferencesView: 'plang.openReferencesView',
    ClearReferences: 'plang.clearReferences',
    SshAddHost: 'plang.ssh.addHost',
    SshRemoveHost: 'plang.ssh.removeHost',
    SshRefresh: 'plang.ssh.refresh',
    SshRunRemoteBuild: 'plang.ssh.runRemoteBuild',
    SshRunRemoteProgram: 'plang.ssh.runRemoteProgram',
    ShowOutputChannel: 'plang.showOutputChannel',
    InstallCompiler: 'plang.installCompiler',
    CreateNewFile: 'plang.createNewFile',
    OpenDocumentation: 'plang.openDocumentation',
} as const;

// 视图 ID
export const Views = {
    ReferencesView: 'plangReferencesView',
    SshTargetsView: 'plangSshTargetsView',
} as const;

// 上下文键（setContext）
export const ContextKeys = {
    IsSourceFile: 'plang.isSourceFile',
    Debugging: 'plang.debugging',
    HasReferencesResults: 'plang.hasReferencesResults',
    EnableSshTargetsView: 'plang.enableSshTargetsView',
    SshHostSelected: 'plang.ssh.hostSelected',
} as const;

// 设置键（plang.*）
export const Settings = {
    CompilerPath: 'compilerPath',
    DebuggerPath: 'debuggerPath',
    LspServerPath: 'lspServerPath',
    IntelliSenseEngine: 'intelliSenseEngine',
    IncludePath: 'includePath',
    Defines: 'defines',
    IntelliSenseMode: 'intelliSenseMode',
    OptimizationLevel: 'optimizationLevel',
    LoggingLevel: 'loggingLevel',
    FormattingEnabled: 'formattingEnabled',
    SuggestSnippets: 'suggestSnippets',
    EnableSshTargetsView: 'enableSshTargetsView',
    SshHosts: 'sshHosts',
} as const;

// 语言
export const LanguageId = 'plang';
export const DebugType = 'plang';
export const BuildTaskType = 'plang-build';
