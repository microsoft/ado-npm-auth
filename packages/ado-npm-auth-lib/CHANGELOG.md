# Change Log - @microsoft/ado-npm-auth-lib

<!-- This log was last generated on Wed, 16 Dec 2026 00:22:30 GMT and should not be manually modified. -->

<!-- Start content -->

## 0.13.0

Wed, 16 Dec 2026 00:22:30 GMT

### Minor changes

- Support tenant/domain overrides for AzureAuth PAT acquisition and acquire expiring Azure DevOps AAD credentials using an installed helper. (26187677+Bafff@users.noreply.github.com)

### Patches

- Fix CG bugs (dannyvv@microsoft.com)

## 0.12.2

Wed, 02 Dec 2026 22:45:07 GMT

### Patches

- Address security fixes (dannyvv@microsoft.com)
- Bump azureauth to v0.15.3

## 0.12.1

Wed, 02 Dec 2026 22:00:33 GMT

### Patches

- Address security fixes (dannyvv@microsoft.com)
- Bump azureauth to v0.15.2

## 0.12.0

Wed, 02 Dec 2026 20:19:23 GMT

### Minor changes

- Add support for AAD Token generation in the core library (dannyvv@microsoft.com)
- Bump azureauth to v0.15.1

### Patches

- Security: launch azureauth without a shell, validate Azure DevOps organization names, and anchor host checks for dev.azure.com/visualstudio.com feed URLs to prevent command injection and credential misrouting (dannyaguilar@microsoft.com)
- Fix spawning commands on WSL (elcraig@microsoft.com)

## 0.11.1

Wed, 19 Aug 2026 22:16:56 GMT

### Patches

- Bump js-yaml from 4.2.0 to 5.2.2 (198982749+Copilot@users.noreply.github.com)

## 0.11.0

Mon, 22 Jun 2026 18:16:18 GMT

### Minor changes

- Bump dependencies (dannyvv@microsoft.com)
- Bump vite to 6.4.2 and vitest to 4.1.0 (dannyvv@microsoft.com)

## 0.10.1

Tue, 19 May 2026 17:42:33 GMT

### Patches

- Fix registry url validation for yarn v4 (alwaibel@microsoft.com)

## 0.10.0

Wed, 04 Feb 2026 18:33:54 GMT

### Minor changes

- Fix registry extraction form .npmrc. We had false positives for authentication comments like :// (dannyvv@microsoft.com)

## 0.9.1

Mon, 05 Jan 2026 22:27:36 GMT

### Patches

- fix: remove duplicate yargs dependency and clean up package.json (nikolaia@microsoft.com)

## 0.9.0

Wed, 17 Dec 2025 23:18:54 GMT

### Minor changes

- Factor out library from the cli bundle (dannyvv@microsoft.com)

## 0.8.0

Sun, 16 Nov 2025 00:12:40 GMT

### Minor changes

- Fix release pipeline (dannyvv@microsoft.com)

## 0.7.0

Fri, 14 Nov 2025 19:10:12 GMT

### Minor changes

- Use vso.packaging_write permission to support pulling in packages from Azure DevOps upstream feeds (dannyvv@microsoft.com)
- Switch from pnpm to yarn v4 (dannyvv@microsoft.com)
- Version bump (dannyvv@microsoft.com)

### Patches

- ship loose .js files to allow tree shaking, enable eslint support with fixes to increase strictness (jasonmo@microsoft.com)
- fix: add missing output and remove redundant url in organization (matanbobi@gmail.com)

## 0.6.0

Thu, 16 Oct 2025 22:56:01 GMT

### Minor changes

- Add new flag to return a specific exit code when authentication ran (dannyvv@microsoft.com)
- Make file writes only when required (dannyvv@microsoft.com)
- Fix #79: Remove erroneously added `m` for minutes in the timeout configuration. (dannyvv@microsoft.com)
- Add authentication support for Linux (dannyvv@microsoft.com)

### Patches

- Fix exit code check in WSL environments (mantiquillal@gmail.com)
- Update bundled devDependencies (elcraig@microsoft.com)

## 0.3.2

Fri, 27 Dec 2024 22:13:14 GMT

### Patches

- Bump @npmcli/config to 10.0.0 to fix #52 (dannyvv@microsoft.com)
- Add support to pass an override for azureAuthLocation on the commandline (dsfsdf@microsoft.com)
- Allow non azure devops feeds to be present in the configuration. (dannyvv@microsoft.com)

## 0.3.1

Wed, 30 Oct 2024 20:31:48 GMT

### Patches

- Bump azureauth to v0.12.1

## 0.3.0

Tue, 08 Oct 2024 17:07:15 GMT

### Minor changes

- Ensure all types are included in the package (dannyvv@microsoft.com)

## 0.2.0

Mon, 07 Oct 2024 17:28:12 GMT

### Minor changes

- Expose functionality as a library (dannyvv@microsoft.com)
- Bump azureauth to v0.12.0

## 0.1.11

Fri, 13 Sep 2024 19:47:53 GMT

### Patches

- Bump azureauth to v0.11.0

## 0.1.10

Fri, 13 Sep 2024 18:59:07 GMT

### Patches

- Bump azureauth to v0.10.0

## 0.1.9

Fri, 13 Sep 2024 18:42:55 GMT

### Patches

- Bump azureauth to v0.9.0

## 0.1.8

Fri, 13 Sep 2024 18:15:05 GMT

### Patches

- Bump azureauth to v0.8.0

## 0.1.7

Fri, 13 Sep 2024 17:50:14 GMT

### Patches

- Bump azureauth to v0.7.0

## 0.1.6

Thu, 12 Sep 2024 21:56:08 GMT

### Patches

- Bump azureauth to v0.6.0

## 0.1.5

Wed, 11 Sep 2024 20:04:18 GMT

### Patches

- Linting fixes (dannyvv@microsoft.com)
- Bump azureauth to v0.5.1

## 0.1.4

Wed, 11 Sep 2024 16:57:41 GMT

### Patches

- Make ado-npm-auth use bundles to avoid pulling in a bunch of packages for a build tool (dannyvv@microsoft.com)
- Bump azureauth to v0.5.0

## 0.1.3

Mon, 09 Sep 2024 17:27:01 GMT

### Patches

- Initial official release (dannyvv@microsoft.com)
- Bump azureauth to v0.4.7
