// 对应 cpptools 的 src/common.ts：扩展工具函数
'use strict';

const fs = require('fs');
const path = require('path');
const vscode = require('vscode');

let extensionContext = null;
let cachedPackageJson = null;

function setExtensionContext(context) {
    extensionContext = context;
}

function getExtensionPath() {
    if (extensionContext) {
        return extensionContext.extensionPath;
    }
    return path.dirname(path.dirname(__dirname));
}

function getPackageJson() {
    if (!cachedPackageJson) {
        cachedPackageJson = JSON.parse(readFileText(path.join(getExtensionPath(), 'package.json')));
    }
    return cachedPackageJson;
}

// 扩展内文件路径
function getExtensionFilePath(relativePath) {
    return path.join(extensionPath, relativePath);
}

function readFileText(filePath) {
    try {
        return fs.readFileSync(filePath, 'utf8');
    } catch (e) {
        return '';
    }
}

function checkFileExists(filePath) {
    try {
        fs.accessSync(filePath);
        return true;
    } catch (e) {
        return false;
    }
}

// 使二进制可执行（对应 cpptools 的 allowExecution）
function allowExecution(filePath) {
    return new Promise((resolve) => {
        fs.chmod(filePath, 0o755, () => resolve());
    });
}

// PLang 源文件判定（对应 isCppOrCFile）
function isPlangFile(filePath) {
    return path.extname(filePath).toLowerCase() === '.plang';
}

module.exports = {
    setExtensionContext,
    getExtensionFilePath,
    getExtensionPath,
    readFileText,
    checkFileExists,
    allowExecution,
    isPlangFile,
    getPackageJson
};
