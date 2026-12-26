# World of Goo Mods for iOS

[Choose a build and add the source](https://mallerrr.github.io/repo/) in Sileo or Cydia. Use **one** source for your device. All builds use the same package identifier, `local.gootool.legacy`.

| Jailbreak | Device | Source |
| --- | --- | --- |
| Rootless, iOS 15+ | arm64 | https://mallerrr.github.io/repo/rootless/ |
| Rootful, iOS 8+ | arm64 | https://mallerrr.github.io/repo/rootful/ |
| Rootful, iOS 5–10 | armv7 | https://mallerrr.github.io/repo/armv7/ |
| Legacy rootlessJB, iOS 11–14 | arm64 with /var/Apps | https://mallerrr.github.io/repo/legacy-rootless/ |

The main URL also works as a combined source for 64-bit rootless and rootful devices. Use the dedicated sources above to avoid duplicate entries in older package managers.

## Updating the packages

Upload the new `.deb` files to the top level of the default branch. Keep the `WorldOfGooMods_VERSION_VARIANT.deb` naming scheme and increase the package version for updates. The build script uses the final filename segment to separate builds that share a Debian architecture. GitHub Actions rebuilds the indexes and publishes the site on each push to the default branch.

World of Goo Mods is an independent iOS adaptation based on GooTool by David C. A. Croft. The packages include the original license and third-party notices.
