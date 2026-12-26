# World of Goo Mods for iOS

Choose one source, refresh it, then open **World of Goo**.

- **Cydia** · Open **Sources → Edit → Add** and enter [https://mallerrr.github.io/repo/cydia/](https://mallerrr.github.io/repo/cydia/). Older versions have Sources under Manage. Choose Rootful for arm64 or Legacy Rootful for armv7.
- **Sileo** · Open **Sources → +** and enter [https://mallerrr.github.io/repo/](https://mallerrr.github.io/repo/). The main source contains all four builds.

| Package | iOS | Device and jailbreak |
| --- | --- | --- |
| World of Goo Mods (Rootless) | 15+ | arm64 · rootless |
| World of Goo Mods (Rootful) | 8+ | arm64 · rootful |
| World of Goo Mods (Legacy Rootful) | 5–10 | armv7 · 32-bit rootful |
| World of Goo Mods (Legacy Rootless) | 11–14 | arm64 · rootlessJB with `/var/Apps` |

Install one variant at a time. Each has its own package ID, but all install the same iOS app. Back up your add-ins before switching builds. Package managers can hide builds with incompatible architectures. The original single-build URLs remain available for existing users.

## Updating the packages

Upload the new `.deb` files to the top level of the default branch. Keep the `WorldOfGooMods_VERSION_VARIANT.deb` naming scheme and increase the package version for updates. The filename suffix selects a build in `variants.py`. Review the iOS requirements there if a new release changes compatibility. GitHub Actions updates the package metadata, rebuilds the indexes and publishes the site. The app payload and its license files stay intact.

World of Goo Mods is an independent iOS adaptation based on GooTool by David C. A. Croft. The packages include the original license and third-party notices.
