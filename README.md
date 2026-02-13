# 🚀 GitHub Release Picker

**Confused by the long list of assets in a GitHub Release?** GitHub Release Picker is a smart browser utility that scans filenames, identifies their target platform and architecture, and answers the question: **"Which fits me?"**

---

### ✨ Key Features

- **🎯 Smart Matching**: Automatically detects architectures like `x64`, `ARM64`, `Apple Silicon`, and `Universal`.
- **🛡️ Hybrid Logic**: Smartly handles complex filenames (e.g., `.msi.zip`, `.nsis.zip`) to prevent cross-platform download errors.
- **🌐 i18n Ready**: Automatically switches between English and Chinese based on your browser settings.

---

### 📊 Badge Status

The picker categorizes assets into three intuitive levels:

| Badge | Meaning | Advice |
| :--- | :--- | :--- |
| **⭐ Best** | **Perfect Match** | Native performance. Built specifically for your current OS and CPU. |
| **✅ Compat** | **Compatible** | Runs via emulation (e.g., Rosetta 2 on Mac or x64 emulation on Win11 ARM). |
| **❓ Unknown** | **Arch Unclear** | Generic archives with no architecture tags. Please check manually. |

---

### 📥 Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) or any script manager.
2. Install this script from [Greasy Fork](https://greasyfork.org/).
3. Open any GitHub **Releases** page and let the Picker do the work.