# Cypress end-to-end tests

The suite drives the Modules screen of the administration (`/jahia/administration/manageModules`)
against a running Jahia.

## Running the suite

Against a local Jahia on `http://localhost:8080` (`root` / `root1234`), with node 20.19 or later:

```bash
yarn install
yarn e2e:ci        # headless
yarn e2e:debug     # the interactive runner
```

`JAHIA_URL` and `SUPER_USER_PASSWORD` point the run at another instance. In CI, the pull-request
workflow builds the module, installs it with `provisioning-manifest-build.yml`, and runs the suite in
the container that `Dockerfile` describes.
`nightly.yml` runs the suite every night with the latest module SNAPSHOT from Nexus
(`provisioning-manifest-snapshot.yml`) on Jahia 8.2.2, 8.2.3 and 8.2.4-SNAPSHOT, and
`manual-run.yml` runs it on demand on the Jahia versions and the manifest you choose.

## Fixture modules

The specs upload the jars and the JavaScript module packages under
`cypress/fixtures/assets/moduleManagement/`:

- `qa-module-with-dependency` 3.1.0-SNAPSHOT, which depends on `dummy1` version 2, and `dummy1` in
  versions 1.0.0 and 2.0.0.
- `versioningtestmodule` in versions 1.0.0-SNAPSHOT and 2.0.0-SNAPSHOT. Version 2.0.0 changes the
  type of a property from `string` to `long`, which the definition check refuses as a major change.
  Its group is `org.jahia.test`: the jar is not signed, and Jahia refuses an unsigned module of the
  `org.jahia.modules` group.
- `labelstestmodule` 1.0.0, a jar that holds only a manifest. Its name, version, group, type, vendor
  and description hold some of `&`, `<`, `>`, double quotes and an accent, which the screen shows as
  written.
- `labelsdependentmodule` 1.0.0, a manifest-only jar that depends on `labelstestmodule`. Its name
  holds the same characters.
- `statetextmodule` 1.0.0, a jar that holds a manifest and a `META-INF/rules.drl` that does not
  compile. The compile error repeats a line of the rules that holds `&`, `<`, `>` and double quotes.
  The spec lists the module on `systemsite` in the live workspace, so the screen shows the state of
  the version with that error in place of its actions. The spec removes that entry of `systemsite`
  itself after it runs, because `removeFixtureModules.groovy` does not.
- `tgz-upload-test` in versions 1.0.0 and 1.1.0, a JavaScript module package (`.tgz`: a
  `package.json` and an empty `dist/server/index.js`). It installs only while
  `javascript-modules-engine` is started, which both provisioning manifests install.
- `tgz-broken-1.0.0.tgz`, which holds the text `not a gzip archive` and is not a gzip archive on
  purpose.
- `sitepagemodule` 1.0.0, a jar in the `org.jahia.test` group that defines the page type
  `qaspm:modulePage` and the content type `qaspm:greeting`, with a view that shows its `text`. Its
  `META-INF/import.xml` holds the page `home/module-page`, which Jahia copies into a site that enables
  the module. Disabling the module with its contents deletes that page.

`cypress/fixtures/groovy/removeFixtureModules.groovy` uninstalls every version of these modules
before and after each spec, including what a failed run left behind.

The Modules screen checks "Start the module after upload" in development mode only, so a spec sets
that box itself and runs the same way in both operating modes.

## Sites, users and tags

A spec that opens a page in the Page Builder creates its site on `qa-templatesSet`, which both
provisioning manifests install. `templates-system` blocks the edit mode of its sites.

The specs written before 2026-12 act as root. A newer spec acts as the least privileged role that
can do what it tests, and runs its fixtures as root.
The Modules screen needs `administrationAccess` and `adminTemplates`, which only the server role
`server-administrator` grants together: `web-designer` holds `adminTemplates` only. That role does not
open jContent, so a spec that opens a page there also grants the site role `reviewer`.

A test may carry tags from the shared set of Jahia test tags, through `context.tag()`. They carry no
TestRail case, and `jahia-reporter` reads them from the JSON report of mochawesome.
