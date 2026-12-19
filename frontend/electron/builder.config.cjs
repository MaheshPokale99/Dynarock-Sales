const updateUrl = process.env.DYNAROCK_UPDATE_URL;

module.exports = {
    appId: "in.dynarock.sales",
    productName: "Dynarock Sales",
    copyright: "Copyright © Dynarock",
    electronVersion: "45.4.1",
    asar: true,
    directories: { output: "../release" },
    files: ["*.cjs", "!builder.config.cjs", "pages/**/*", "assets/**/*", "package.json"],
    artifactName: "Dynarock-Sales-Setup-${version}-${arch}.${ext}",
    publish: updateUrl ? [{ provider: "generic", url: updateUrl }] : null,
    win: { target: ["nsis"], icon: "assets/app.ico" },
    nsis: {
        oneClick: false,
        perMachine: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: "Dynarock Sales",
        uninstallDisplayName: "Dynarock Sales ${version}",
        installerIcon: "assets/app.ico",
        uninstallerIcon: "assets/app.ico",
        deleteAppDataOnUninstall: false,
        runAfterFinish: true,
    },
};
