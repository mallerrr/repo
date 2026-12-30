# iOStool Beta for iOS

Add one of these addresses in your package manager. The sources have no web pages. Refresh your sources and search for **iOStool Beta** in the **World of Goo** section.

- **Cydia** · Open **Sources → Edit → Add** and enter `https://mallerrr.github.io/repo/cydia/`. Older versions have Sources under Manage. Choose Rootful for arm64 or Legacy Rootful for armv7.
- **Sileo** · Open **Sources → +** and enter `https://mallerrr.github.io/repo/`. The main source contains all four builds.

| Package | iOS | Device and jailbreak |
| --- | --- | --- |
| iOStool Beta (Rootless) | 15+ | arm64 · rootless |
| iOStool Beta (Rootful) | 8+ | arm64 · rootful |
| iOStool Beta (Legacy Rootful) | 5–10 | armv7 · 32-bit rootful |
| iOStool Beta (Legacy Rootless) | 11–14 | arm64 · rootlessJB with `/var/Apps` |

Install one variant at a time. Each has its own package ID, but all install the same iOS app. Back up your add-ins and saves before trying the beta. If you already have iOStool installed, upgrade the same variant. Package managers can hide builds with incompatible architectures. The original single-build URLs remain available for existing users.

## Updating the packages

Upload the new `.deb` files to the top level of the default branch. Keep the `iOStoolBeta_VERSION_VARIANT.deb` naming scheme and increase the package version for updates. The filename suffix selects a build in `variants.py`. Review the iOS requirements there if a new release changes compatibility. GitHub Actions updates the package metadata, rebuilds the indexes and publishes the APT sources. The app payload and its license files stay intact.

iOStool is an independent iOS adaptation based on GooTool by David C. A. Croft. The packages include the original license and third-party notices.
