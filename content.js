// ==UserScript==
// @name         GitHub Release Picker (Release 智能下载助手)
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  修正 Mac 环境下对 Windows 复合后缀包的误判，优化平台锁定逻辑。
// @author       Gemini
// @match        https://github.com/*/*/releases*
// @require      https://cdn.jsdelivr.net/npm/platform@1.3.6/platform.min.js
// @grant        none
// ==/UserScript==

(function () {
  "use strict";


  // ====================== 【开发者调试区】 ======================
  // DEBUG_OS:   null, "win", "mac", "linux", "ubuntu", "android"
  // DEBUG_ARCH: null, "x64", "arm64"
  const DEBUG_OS = null;
  const DEBUG_ARCH = null;
  const SHOW_LOG = false;
  // =============================================================

  // logger("OS Family: {" + platform.os.family + "}, Version: {" + platform.os.version + "}" + ", Arch: {" + platform.os.architecture + "}"); // 使用引入的外部库

  const lang = navigator.language.startsWith("zh") ? "zh" : "en";
  const i18n = {
    zh: {
      tag: "【文件识别】",
      platform: "目标平台",
      arch: "目标架构",
      type: "文件类型",
      note: "备注",
      advice: "适配建议",
      source: "源代码 (Source Code)",
      devOnly: "开发人员使用",
      checksum: "校验/签名文件",
      checkNote: "用于验证完整性",
      perfect: "⭐ 推荐",
      compat: "✅ 兼容",
      unknown: "❓ 未知",
      perfectAdv: "完美匹配当前系统",
      compatAdv: "可兼容运行 (仿真/转换)",
      unknownAdv: "架构不明，请手动确认",
      noneAdv: "架构或系统不匹配",
      binary: "二进制程序",
      installer: "安装包/程序",
      archive: "压缩包",
      winApp: "Windows 程序",
      macApp: "macOS 安装包",
      linuxApp: "Linux 安装包",
    },
    en: {
      tag: "[Asset Identity]",
      platform: "Platform",
      arch: "Arch",
      type: "Type",
      note: "Note",
      advice: "Advice",
      source: "Source Code",
      devOnly: "For developers",
      checksum: "Checksum/Signature",
      checkNote: "For integrity check",
      perfect: "⭐ Best",
      compat: "✅ Compat",
      unknown: "❓ Unknown",
      perfectAdv: "Perfect match for your system",
      compatAdv: "Compatible (Emulation/Translation)",
      unknownAdv: "Arch unclear, check manually",
      noneAdv: "OS/Arch mismatch",
      binary: "Binary",
      installer: "Installer",
      archive: "Archive",
      winApp: "Windows App",
      macApp: "macOS Package",
      linuxApp: "Linux Package",
    },
  }[lang];

  const logger = (msg, data = "") => {
    if (SHOW_LOG) console.log(`[GH-Picker] ${msg}`, data);
  };


  const injectStyle = () => {
    const style = document.createElement("style");
    style.textContent = `
            .gh-helper-container {
                display: inline-flex;
                align-items: center;
                margin-left: 8px;
                vertical-align: middle;
                flex-shrink: 0;
            }
            .gh-helper-badge {
                padding: 1px 6px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: bold;
                color: white;
                white-space: nowrap;
                line-height: 1.2;
                box-shadow: 0 1px 2px rgba(0,0,0,0.1);
                user-select: none;
                cursor: help;
            }
        `;
    document.head.appendChild(style);
  };

  async function getSystemConfig() {
    // 用 platform.js 获得的操作系统和架构
    /**
     * The family of the OS.
     *
     * Common values include:
     * "Windows", "Windows Server 2008 R2 / 7", "Windows Server 2008 / Vista",
     * "Windows XP", "OS X", "Linux", "Ubuntu", "Debian", "Fedora", "Red Hat",
     * "SuSE", "Android", "iOS" and "Windows Phone"
     */
    let pjs_os = platform.os.family;
    let pjs_os_ver = platform.os.version;
    let pjs_arch = platform.os.architecture;

    let pjs_os_type = pjs_os.toLowerCase().includes("win")
      ? "win"
      : pjs_os.toLowerCase().includes("mac") || pjs_os.toLowerCase().includes("os x")
        ? "mac"
        : pjs_os.toLowerCase().includes("linux") || pjs_os.toLowerCase().includes("ubuntu") || pjs_os.toLowerCase().includes("debian") || pjs_os.toLowerCase().includes("fedora") || pjs_os.toLowerCase().includes("red hat") || pjs_os.toLowerCase().includes("suSE")
          ? "linux"
          : psj_os.toLowerCase().includes("android")
            ? "android"
            : pjs_os.toLowerCase().includes("ios")
              ? "ios"
              : "unknown";

    logger(`Detected OS by platform.js: OS: ${pjs_os} ${pjs_os_ver}, Arch: ${pjs_arch}, Type: ${pjs_os_type}`);

    // 从浏览器 User-Agent 中提取系统配置
    const ua = navigator.userAgent.toLowerCase();

    logger(`User Agent: ${ua}`);

    let config = {
      os: "",
      family: "",
      allowedExts: [],
      primaryArch: null,
      compatArch: null,
    };
    const osType = DEBUG_OS || ua.includes("win")
      ? "win"
      : ua.includes("mac")
        ? "mac"
        : ua.includes("linux") || ua.includes("ubuntu") || ua.includes("debian") || ua.includes("fedora") || ua.includes("red hat") || ua.includes("suSE")
          ? "linux"
          : ua.includes("android")
            ? "android"
            : ua.includes("ios")
              ? "ios"
              : "unknown";

    let isArm = DEBUG_ARCH === "arm64";
    if (DEBUG_ARCH === null) {
      isArm = ua.includes("arm64") || ua.includes("aarch64");
      // 出于隐私保护和兼容性考虑，浏览器（尤其是 Chrome）的 navigator.userAgent 和 navigator.platform 经常会“撒谎”，依然返回 Intel 或 MacIntel。
      // 使用现代的 getHighEntropyValues, 目前最准确的方法是调用 navigator.userAgentData.getHighEntropyValues 来直接询问操作系统架构。
      if (osType === "mac") {// 现代浏览器方案：直接询问架构
        if (!isArm && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
            try {
                const hints = await navigator.userAgentData.getHighEntropyValues(['architecture']);
                if (hints.architecture === 'arm') {
                    logger('[GitHub Helper] 检测到 ARM 架构 (via HighEntropy)');
                    isArm = true;
                }
            } catch (e) { /* fallback */ }
        }
        if (!isArm) {
          try {
            const gl = document.createElement("canvas").getContext("webgl");
            const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
            const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "";
            if (renderer.includes("Apple")) {
              logger('[GitHub Helper] 检测到 ARM 架构 (via WebGL)');
              isArm = true;
            }
          } catch (e) {}
        }
      }
    }

    if (osType === "mac") {
      config.family = "macOS";
      config.allowedExts = [".dmg", ".pkg", ".zip", ".tar.gz", ""];
      config.primaryArch = isArm
        ? /arm64|aarch64|m1|m2|m3|apple|universal/i
        : /x64|x86_64|intel|darwin|universal/i;
      // macOS 逻辑：ARM64 硬件通过 Rosetta 2 完美支持 x64，故设为兼容
      config.compatArch = isArm ? /x64|x86_64|intel|darwin/i : null;
    } else if (osType === "win") {
      config.family = "Windows";
      // 这里将 .zip 也加入 Windows 的允许后缀，因为很多 Windows 绿色版是 .zip
      config.allowedExts = [".exe", ".msi", ".zip", ".7z", ".pif", ""];
      config.primaryArch = !isArm
        ? /x64|x86_64|win64|amd64/i
        : /arm64|aarch64|woa/i;
      config.compatArch = !isArm
        ? /x86|win32|i386|i686/i
        : /x64|x86_64|win64|amd64/i;
    } else if (osType === "linux") {
      config.family = "Linux";
      config.allowedExts = [".deb", ".rpm", ".appimage", ".tar.gz", ""];
      config.primaryArch = isArm ? /arm64|aarch64/i : /amd64|x86_64|linux/i;
    } else {
      // Android, iOS 等暂不处理
      // config.family = "Universal";
      // config.allowedExts = [".apk", ".ipa", ".zip", ".tar.gz", ""];
      // config.primaryArch = isArm ? /arm64|aarch64/i : /amd64|x86_64|linux/i;
    }

    logger(`Determined system config: Family: ${config.family}, Primary Arch: ${config.primaryArch}, Compat Arch: ${config.compatArch}`);

    return config;
  }

  function getAssetSpecs(fileName, linkHref) {
    const lowerName = fileName.toLowerCase();
    const lowerHref = linkHref.toLowerCase();

    // 先排除明显的非二进制文件：源代码包、校验文件等
    if (lowerHref.includes("/archive/") || lowerName.includes("source code")) {
      return { type: i18n.source, isUtility: true, family: "Universal" };
    }
    if (/\.sig$|\.asc$|\.sha\d*$|\.md5$|\.blockmap$/.test(lowerName)) {
      return {
        type: i18n.checksum,
        note: i18n.checkNote,
        isUtility: true,
        family: "Universal",
      };
    }

    let family = "Universal",
      os = i18n.unknown,
      arch = i18n.unknown,
      archFound = false;

    // 优先判断：Windows 文件后缀名。特殊的 nsis.zip 和 .protable.zip 或 _portable.zip 一般也是 Windows 专属。
    // 还要支持 .msi.zip
    if (
      /\.exe$|\.msi$|\.msi(\.\w+)?$|\.nsis(\.\w+)?$|[\._]portable\.zip$/i.test(lowerName) ||
      /win|windows|msvc|mingw|setup/i.test(lowerName)
    ) {
      os = "Windows";
      family = "Windows";
    }
    // 其次：macOS 文件后缀名。特殊的 .app.xxx 文件一般也是 macOS 专属。
    else if (
      /\.dmg$|\.pkg$|\.app(\.\w+){1,2}$/i.test(lowerName) ||
      /mac|darwin|apple/i.test(lowerName)
    ) {
      family = "macOS";
      os = "macOS";
    }
    // linux 文件后缀名。
    else if (
      /\.deb$|\.rpm$|\.appimage/i.test(lowerName) ||
      /linux|gnu/i.test(lowerName)
    ) {
      os = "Linux";
      family = "Linux";
    }

    // 再次：文件名中的架构关键字。注意，文件名中未必有明确的架构信息，但通常会有暗示（例如 arm64、x86_64 等）。
    if (/arm64|aarch64|m1|m2|m3|apple/i.test(lowerName)) {
      arch = "ARM64";
      archFound = true;
    } else if (/x86_64|x64|amd64|intel/i.test(lowerName)) {
      arch = "x64";
      archFound = true;
    } else if (/universal/i.test(lowerName)) {
      arch = "Universal";
      archFound = true;
    }

    return {
      os,
      family,
      arch,
      archFound,
      type: family === "Universal" ? i18n.archive : family + " App",
      isUtility: false,
    };
  }

  async function start() {
    // injectStyle();
    const myEnv = await getSystemConfig();
    logger("Current Env Info", myEnv);

    const process = () => {
      if (!window.location.pathname.includes("/releases")) return;
      const links = document.querySelectorAll(
        'a[href*="/releases/download/"]:not(.checked-by-picker)',
      );
      links.forEach((link) => {
        const fileName = link.textContent.trim();
	      logger("Link: ", fileName);
        link.classList.add("checked-by-picker");
        const specs = getAssetSpecs(fileName, link.href);
	      logger("Specs: ", specs)

        // 工具类文件仅展示画像，不计算适配
        if (specs.isUtility) {
          link.title = `${i18n.tag}\n• ${i18n.type}: ${specs.type}\n• ${i18n.note}: ${specs.note}`;
          return;
        }

        // --- [修复点] 严格判定系统家族 ---
        let status = "none";
        const isOsStrictMatch = specs.family === myEnv.family;
        const isUniversal = specs.family === "Universal";

        if (isOsStrictMatch || isUniversal) {
          const isPrimary =
            myEnv.primaryArch && myEnv.primaryArch.test(fileName.toLowerCase());
          const isCompat =
            myEnv.compatArch && myEnv.compatArch.test(fileName.toLowerCase());

          if (isPrimary || fileName.toLowerCase().includes("universal")) {
            status = "perfect";
          } else if (isCompat) {
            status = "compat";
          } else if (!specs.archFound) {
            // 只有当文件名没写架构，且系统家族严格匹配时，才在 Mac 上推荐
            status =
              isOsStrictMatch && myEnv.family === "macOS"
                ? "perfect"
                : isUniversal
                  ? "unknown"
                  : "compat";
          }
        }

        logger(`Asset: ${fileName}`, { specs, status });

        let portraitLines = [`${i18n.tag}`];
        if (specs.os)
          portraitLines.push(`• ${i18n.platform}: ${specs.os}`);
        if (specs.arch)
          portraitLines.push(`• ${i18n.arch}: ${specs.arch}`);
        portraitLines.push(`• ${i18n.type}: ${specs.type}`);

        const portraitDesc = portraitLines.join("\n");
        link.title = portraitDesc;
        if (status !== "none") {
          const badge = document.createElement("span");
          badge.style = `margin-left:8px;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:bold;color:white;background:${status === "perfect" ? "#0969da" : status === "compat" ? "#9a6700" : "#6e7781"}`;
          badge.innerText = i18n[status];
          link.parentNode.insertBefore(badge, link.nextSibling);
        }
      });
    };
    const observer = new MutationObserver(process);
    observer.observe(document.body, { childList: true, subtree: true });
    process();
  }

  start().catch((e) => logger("Fatal Error", e));
})();
